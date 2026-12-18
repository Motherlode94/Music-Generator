import {GENRES, MOODS, LANGUAGES, DEFAULTS, DEFAULT_MODEL, settings, buildRequest, readResponse, parseSong, toText, fileName} from './src/song.mjs';

const $ = id => document.getElementById(id);
const KEEP = 'warlike.musicgen.key';   // sessionStorage: this tab only, gone when it closes
const selected = {...DEFAULTS};
let song = null, busy = false;

function chips(containerId, items, key) {
  const container = $(containerId);
  for (const item of items) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = item;
    chip.setAttribute('aria-pressed', String(item === selected[key]));
    chip.classList.toggle('selected', item === selected[key]);
    chip.addEventListener('click', () => {
      selected[key] = item;
      for (const other of container.querySelectorAll('.chip')) {
        other.classList.toggle('selected', other === chip);
        other.setAttribute('aria-pressed', String(other === chip));
      }
    });
    container.append(chip);
  }
}

function decorate() {
  ['♩', '♪', '♫', '♬', '𝄞', '𝄢'].forEach((note, index) => {
    const element = document.createElement('div');
    element.className = 'floating-note';
    element.textContent = note;
    element.style.left = `${8 + index * 15}%`;
    element.style.fontSize = `${1.2 + (index % 3) * 0.5}rem`;
    element.style.animationDuration = `${10 + index * 2}s`;
    element.style.animationDelay = `${index * 1.5}s`;
    $('notes-container').append(element);
  });
  for (const id of ['waveform-left', 'waveform-right']) $(id).querySelectorAll('span').forEach((bar, index) => { bar.style.animationDelay = `${index * 0.07}s`; });
}

const show = (id, text) => { $(id).textContent = text; $(id).style.display = text ? 'block' : 'none'; };

function render() {
  $('song-meta').textContent = `♪ ${song.choices.genre} · ${song.choices.mood} · ${song.choices.language} · ${song.model}`;
  $('song-title').textContent = song.title;
  $('sections-container').replaceChildren(...song.sections.map((section, index) => {
    const card = document.createElement('div'), label = document.createElement('div'), lyrics = document.createElement('div');
    card.className = 'section-card';
    card.style.animationDelay = `${index * 0.08}s`;
    label.className = 'section-label';
    label.dataset.kind = section.kind;
    label.textContent = section.label;
    lyrics.className = 'section-lyrics';
    lyrics.textContent = section.lyrics;
    card.append(label, lyrics);
    return card;
  }));
  $('song-result').style.display = 'block';
  $('song-result').scrollIntoView({behavior: 'smooth', block: 'start'});
}

async function generate() {
  if (busy) return;
  const choices = settings({...selected, theme: $('theme-input').value});
  const model = $('model-input').value.trim() || DEFAULT_MODEL;
  let request;
  show('error-box', '');
  show('notice-box', '');
  try { request = buildRequest({key: $('key-input').value, model, ...choices}); }
  catch (error) { show('error-box', `⚠ ${error.message}`); $('key-input').focus(); return; }

  busy = true;
  $('gen-btn').disabled = $('regen-btn').disabled = true;
  $('gen-btn').textContent = '✦ Composition en cours...';
  for (const id of ['waveform-left', 'waveform-right']) $(id).classList.add('active');
  try {
    let response;
    try { response = await fetch(request.url, request.options); }
    catch { throw new Error('Impossible de joindre le service. Vérifie ta connexion.'); }
    const data = await response.json().catch(() => null);
    const {text, truncated} = readResponse(response.status, data);
    song = {...parseSong(text), choices, model};
    remember();
    render();
    if (truncated) show('notice-box', 'La réponse a atteint la longueur maximale : la fin de la chanson peut manquer.');
    $('status').textContent = `Chanson générée : ${song.title}`;
  } catch (error) {
    show('error-box', `⚠ ${error.message}`);
  } finally {
    busy = false;
    $('gen-btn').disabled = $('regen-btn').disabled = false;
    $('gen-btn').textContent = '✦ Générer la chanson';
    for (const id of ['waveform-left', 'waveform-right']) $(id).classList.remove('active');
  }
}

// The key stays in memory. It is kept for this tab only if the box is ticked, and removed as soon as it is unticked.
function remember() {
  try {
    if ($('key-keep').checked) sessionStorage.setItem(KEEP, $('key-input').value.trim());
    else sessionStorage.removeItem(KEEP);
  } catch { /* storage refused: the key simply stays in the field */ }
}

function flash(button, text) {
  const usual = button.dataset.label;
  button.textContent = text;
  setTimeout(() => { button.textContent = usual; }, 2000);
}

async function copy() {
  if (!song) return;
  try { await navigator.clipboard.writeText(toText(song)); flash($('copy-btn'), '✓ Copié !'); }
  catch { flash($('copy-btn'), 'Copie refusée'); }
}

function download() {
  if (!song) return;
  const url = URL.createObjectURL(new Blob([toText(song)], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName(song.title);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

chips('genre-chips', GENRES, 'genre');
chips('mood-chips', MOODS, 'mood');
chips('lang-chips', LANGUAGES, 'language');
decorate();
$('model-input').placeholder = DEFAULT_MODEL;
try {
  const kept = sessionStorage.getItem(KEEP);
  if (kept) { $('key-input').value = kept; $('key-keep').checked = true; }
} catch { /* no storage: nothing to restore */ }
$('key-keep').addEventListener('change', remember);
$('gen-btn').addEventListener('click', generate);
$('regen-btn').addEventListener('click', generate);
$('copy-btn').addEventListener('click', copy);
$('download-btn').addEventListener('click', download);
$('theme-input').addEventListener('keydown', event => { if (event.key === 'Enter') generate(); });
