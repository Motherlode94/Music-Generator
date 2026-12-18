// Walks through the page in a real browser, served with the policy of _headers.
// The Anthropic API is replaced by a stand-in that answers inside the test: no key is needed and nothing leaves the machine.
// What this does NOT prove: that the real API accepts the request, or that the default model exists for a given key.
import {chromium} from 'playwright';
import http from 'node:http';
import {readFileSync, existsSync, statSync} from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '../..');
const policy = readFileSync(path.join(root, '_headers'), 'utf8').match(/Content-Security-Policy: (.+)/)[1];
const types = {'.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css'};
const server = http.createServer((request, response) => {
  let file = path.join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) { response.writeHead(404).end(); return; }
  response.writeHead(200, {'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': policy}).end(readFileSync(file));
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const KEY = 'cle-de-test-inventee';
const lyrics = 'TITRE: Été <b>indien</b>\n\n[COUPLET 1]\nUne ligne <img src=x onerror="window.pwned=1">\nDeux\n\n[REFRAIN <i>x</i>]\nLa la\n\n[PONT]\nSilence';

const browser = await chromium.launch();
const context = await browser.newContext({viewport: {width: 1100, height: 900}, acceptDownloads: true});
await context.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await context.newPage();
const problems = [], calls = [];
let reply = {status: 200, body: {content: [{type: 'text', text: lyrics}], stop_reason: 'end_turn'}};
page.on('pageerror', error => problems.push(error.message));
// The browser itself logs the 401 that this test provokes on purpose: that line is expected, anything else is a problem.
page.on('console', message => { if (message.type() === 'error' && !/status of 401/.test(message.text())) problems.push(message.text()); });
await context.route(url => !url.href.startsWith(base), async route => {
  const request = route.request();
  if (new URL(request.url()).origin !== 'https://api.anthropic.com') { problems.push(`outside request ${request.url()}`); return route.abort(); }
  if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST'}});
  calls.push({url: request.url(), headers: request.headers(), body: request.postDataJSON()});
  await route.fulfill({status: reply.status, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify(reply.body)});
});

try {
  // The old address leads to the page.
  await page.goto(base + 'song-generator.html');
  await page.waitForURL(base);
  assert.equal(await page.locator('#genre-chips .chip').count(), 10);

  // Without a key nothing is sent.
  await page.click('#gen-btn');
  assert.match(await page.textContent('#error-box'), /Indique ta clé/);
  assert.equal(calls.length, 0);
  console.log('PASS sans clé : message clair, aucun envoi');

  await page.fill('#key-input', KEY);
  await page.click('#genre-chips .chip:text-is("Jazz")');
  await page.click('#lang-chips .chip:text-is("English")');
  await page.fill('#theme-input', 'la ville la nuit');
  await page.click('#gen-btn');
  await page.locator('#song-result').waitFor();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(calls[0].headers['x-api-key'], KEY);
  assert.equal(calls[0].headers['anthropic-version'], '2023-06-01');
  assert.equal(calls[0].headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(calls[0].body.model, 'claude-sonnet-5-5');
  for (const part of ['Jazz', 'English', 'Mélancolique', 'la ville la nuit']) assert.ok(calls[0].body.messages[0].content.includes(part), part);
  console.log('PASS demande : clé dans l\'en-tête, choix et thème dans la consigne');

  // What the model wrote is shown as text, never as HTML.
  assert.equal(await page.textContent('#song-title'), 'Été <b>indien</b>');
  assert.deepEqual(await page.locator('.section-label').allTextContents(), ['COUPLET 1', 'REFRAIN <i>x</i>', 'PONT']);
  assert.equal(await page.locator('#song-result img, #song-result b, #song-result i').count(), 0);
  assert.equal(await page.evaluate(() => window.pwned), undefined);
  assert.match(await page.textContent('#song-meta'), /Jazz · Mélancolique · English · claude-sonnet-5-5/);
  console.log('PASS affichage : titre et sections, texte du modèle jamais interprété');

  await page.click('#copy-btn');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^Été <b>indien<\/b>\n\n\[COUPLET 1\]/);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download-btn')]);
  assert.equal(download.suggestedFilename(), 'Ete b indien b.txt');
  assert.match(readFileSync(await download.path(), 'utf8'), /\[PONT\]\nSilence\n$/);
  console.log('PASS copie et fichier .txt');

  // The key is nowhere unless the box is ticked, and then only for the tab.
  const stored = () => page.evaluate(() => ({local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage), cookie: document.cookie, url: location.href}));
  let state = await stored();
  assert.ok(!Object.values(state).join(' ').includes(KEY), 'the key is not stored');
  await page.check('#key-keep');
  state = await stored();
  assert.ok(state.session.includes(KEY) && !state.local.includes(KEY) && !state.url.includes(KEY));
  await page.reload();
  assert.equal(await page.inputValue('#key-input'), KEY);
  await page.uncheck('#key-keep');
  assert.ok(!(await stored()).session.includes(KEY));
  console.log('PASS clé : en mémoire seulement, gardée pour l\'onglet si la case est cochée, retirée dès qu\'elle est décochée');

  // Errors of the service are explained; another model can be chosen.
  reply = {status: 401, body: {type: 'error', error: {type: 'authentication_error', message: 'invalid x-api-key'}}};
  await page.fill('#model-input', 'claude-haiku-5-5');
  await page.click('#gen-btn');
  await page.locator('#error-box:has-text("Clé API refusée")').waitFor();
  assert.equal(calls.at(-1).body.model, 'claude-haiku-5-5');
  assert.equal(await page.isEnabled('#gen-btn'), true);
  reply = {status: 200, body: {content: [{type: 'text', text: 'TITRE: Court\n[REFRAIN]\nla'}], stop_reason: 'max_tokens'}};
  await page.click('#gen-btn');
  await page.locator('#notice-box:has-text("longueur maximale")').waitFor();
  assert.equal(await page.textContent('#error-box'), '');
  console.log('PASS erreurs : clé refusée expliquée, réponse coupée signalée, autre modèle envoyé');

  assert.deepEqual(problems, []);
  console.log('PASS aucune erreur, aucune autre adresse contactée, aucune violation de la politique de sécurité');
} finally {
  await browser.close();
  server.close();
}
