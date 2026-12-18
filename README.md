# AI Song Generator

Une page qui écrit des paroles de chanson : on choisit un genre, une ambiance, une langue et un thème, et un modèle Claude compose le texte (titre, couplets, refrain, pont). Version 1.0.0.

La page est statique. Elle appelle l'API d'Anthropic directement depuis le navigateur, **avec la clé API de la personne qui l'utilise**.

## Lancer

```sh
python3 -m http.server 8080    # puis ouvrir http://localhost:8080
```

Il faut une clé API Anthropic (console.anthropic.com). L'usage est facturé sur le compte de cette clé.

## Vérifier une modification

```sh
npm test                 # consigne, lecture de la réponse, page, politique de sécurité
npm run test:browser     # parcours complet dans un navigateur (demande Playwright)
```

`npm test` n'installe rien et n'appelle aucun service.

## Ce que fait la page

- Genre, ambiance et langue se choisissent dans des listes ; seul le thème est libre (200 caractères).
- La consigne demande des paroles entièrement nouvelles, sans reprise d'une chanson existante ni imitation d'un artiste.
- La réponse est découpée en titre et sections, affichées comme du texte : rien de ce qu'écrit le modèle n'est interprété comme du HTML.
- Copie dans le presse-papiers et export en fichier `.txt`.
- Les erreurs du service sont expliquées (clé refusée, modèle introuvable, limite atteinte, service surchargé), et une réponse coupée est signalée.

## La clé API

- Elle n'est envoyée qu'à `api.anthropic.com`, dans un en-tête. La politique de sécurité (`_headers`) interdit à la page de contacter une autre adresse.
- Elle reste en mémoire. Si la case « Garder la clé » est cochée, elle est gardée pour l'onglet (`sessionStorage`) et disparaît à sa fermeture ; elle est retirée dès que la case est décochée.
- Elle n'est jamais écrite dans `localStorage`, dans l'adresse de la page ni dans un journal.
- Une clé saisie dans un navigateur est visible de toute personne ou extension qui a accès à ce navigateur : n'utilise la page que sur un appareil à toi, avec une clé dont tu peux limiter la dépense.

## Limites connues

- **Non vérifié avec la vraie API.** Les essais remplacent l'API par une doublure : ils prouvent ce que la page envoie et ce qu'elle fait d'une réponse, pas que le service accepte la demande.
- Le modèle par défaut est `claude-sonnet-5-5` ; il n'a pas été essayé avec une clé réelle. Le second champ permet d'en indiquer un autre.
- La page ne compose pas de musique : elle écrit des paroles.
- Les paroles ne sont pas conservées : une chanson non copiée est perdue au rechargement.
- `song_generator.jsx` est la version d'origine, écrite pour s'exécuter dans un artefact Claude. Elle appelle l'API sans clé et ne fonctionne pas ailleurs ; elle n'est ni chargée ni testée ici.

## Organisation

| Chemin | Contenu |
| --- | --- |
| `index.html`, `style.css`, `app.mjs` | La page |
| `src/song.mjs` | Consigne, demande, lecture de la réponse, export (fonctions pures) |
| `song-generator.html` | Ancienne adresse, qui renvoie vers la page |
| `tests/` | Tests Node et parcours navigateur |
| `_headers` | Politique de sécurité pour l'hébergement statique |
