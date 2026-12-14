# Escouade ZÉNITH — portail RP et bot Discord

Version 2.0 : portail institutionnel, bot Discord et registre persistant de mandats RP.

## Fonctions

- Portail web institutionnel adapté au mobile.
- Commandes Discord : `/mandat-creer`, `/mandat-liste`, `/mandat-cloturer`, `/zenith statut`.
- Numérotation automatique : `ZEN-0001`, `ZEN-0002`, etc.
- Base SQLite persistante.
- API publique de consultation : `GET /api/mandates`.
- Les créations et clôtures faites sur Discord sont répercutées sur le site.
- Le formulaire d'appel existant transmet toujours les demandes au salon Discord et les inscrit au registre.

## Installation

Prérequis : Node.js 20 ou plus récent. Copier `.env.example` vers `.env`, renseigner les identifiants Discord, puis exécuter :

```bash
npm install
npm run register
npm start
```

## Déploiement

Héberger le bot/API sur un hébergeur Node.js qui conserve un processus actif et un disque persistant. Configurer les variables de `.env.example` dans le tableau de bord de l'hébergeur. Définir `DATABASE_PATH` dans le répertoire persistant : sans disque persistant, les données peuvent être perdues au redémarrage. Dans FadeHost, régler `ALLOWED_ORIGINS` exactement sur `https://murphy5646.github.io` (pas l'adresse github.com du dépôt, pas de chemin `/Agence-De-Renseignement/`, et pas de slash final). Le navigateur envoie uniquement l'origine `https://murphy5646.github.io` pour le site GitHub Pages du dépôt Escouade-Zenith.

Pour GitHub Pages : Settings → Pages → Deploy from a branch → main → /docs. Après déploiement de l'API, ouvrir `docs/config.js` et remplacer la valeur vide de `window.ZENITH_API_URL` par l'URL HTTPS publique du serveur. Les deux fichiers de configuration (`docs/config.js` et `config.js`) pointent sur l'API FadeHost. Les deux fichiers HTML sont maintenus à jour.

## Sécurité

- Ne jamais publier `.env` ou `DISCORD_TOKEN`.
- Les commandes de création et de clôture sont réservées aux membres disposant de la permission Discord « Gérer le serveur ». Les identifiants Discord ne sont pas des secrets, mais `DISCORD_TOKEN` doit rester privé.
- Les données sont fictives et destinées au roleplay. Ne pas saisir de données personnelles réelles.
- GitHub Pages héberge le site, pas le processus Discord.

Le bot ne sera pas en ligne avant la configuration des variables et le déploiement du service Node.js. Pages et l'API sont deux déploiements distincts.
