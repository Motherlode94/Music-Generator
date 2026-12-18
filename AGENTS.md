# Règles du dépôt — AI Song Generator

## Ce dépôt

Une page statique qui écrit des paroles de chanson avec un modèle Claude, appelé depuis le navigateur avec la clé de l'utilisateur. Pas de serveur. Elle ne doit pas embarquer de clé, ni devenir un relais par lequel passeraient les clés des utilisateurs.

## Avant de proposer un changement

```sh
npm test
npm run test:browser
```

## Interdit ici

- Une clé API, réelle ou d'essai, dans le dépôt, les tests ou une capture. Les tests utilisent une chaîne inventée et une doublure de l'API.
- Écrire la clé ailleurs que dans l'en-tête de la demande : pas de `localStorage`, pas d'adresse, pas de journal.
- Contacter une autre adresse que `api.anthropic.com`, ou charger un script, un style ou une police depuis un autre site (WL-WEB-004). La politique est `script-src 'self'`, `style-src 'self'`.
- Insérer comme HTML ce qu'écrit le modèle ou l'utilisateur (WL-WEB-002).
- Annoncer que la génération « marche » sans l'avoir vue marcher avec la vraie API : le README dit ce qui n'est pas vérifié (WL-HONEST-001).
- Retirer de la consigne la demande de paroles originales, ou ajouter un préréglage qui imite un artiste ou reprend une chanson (WL-REPO-004).

## Autorisations

- Travail sur branche dédiée ; cinq pull requests ouvertes au plus (WL-PR-005).
- Ouvrir une PR, fusionner, modifier `main`, déployer : autorisation explicite du propriétaire (WL-PR-006).

## Règles communes

Ce dépôt suit la bible de production WarLike (dépôt `WarLike-Bible-`). Quand les capacités changent, le README et la version changent dans la même PR (WL-WORK-004).
