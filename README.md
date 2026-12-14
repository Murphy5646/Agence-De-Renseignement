# ZÉNITH — Portail et bot Discord

Refonte indépendante du portail GitHub Pages et du service Discord hébergé sur FadeHost.

## Hébergement conservé

- Site : GitHub Pages, dossier `docs/`, branche `main`.
- Bot + API : FadeHost, commande de démarrage `npm start`.
- API publique : `https://escouade-zenith.fadehost.app`.

## Variables FadeHost

Conserver les variables déjà configurées :

- `DISCORD_TOKEN` : jeton du bot (secret).
- `CLIENT_ID` : identifiant de l'application Discord.
- `GUILD_ID` : identifiant du serveur Discord.
- `CALLS_CHANNEL_ID` : identifiant du salon de publication.
- `ALLOWED_ORIGINS` : origine GitHub Pages.
- `DATABASE_PATH` : chemin de la base persistante.
- `PORT` ou `SERVER_PORT` : port fourni par FadeHost.

Ne jamais publier le jeton Discord dans GitHub ou dans le site.

## Commandes Discord

- `/zenith aide`
- `/zenith statut`
- `/dossier creer`
- `/dossier liste`
- `/dossier consulter`
- `/dossier cloturer`
- `/rapport creer`
- `/rapport liste`

Les commandes sont enregistrées automatiquement au démarrage pour le serveur défini par `GUILD_ID`.

## Données

La base SQLite conserve les dossiers et les rapports. La migration de remise à zéro est exécutée une seule fois au premier lancement de cette version. Le dossier parent de `DATABASE_PATH` est créé automatiquement.

## Mise en ligne

1. Vérifier que FadeHost utilise Node.js 20 ou plus.
2. Déployer le dépôt et lancer `npm install`, puis `npm start`.
3. Vérifier les journaux FadeHost : commandes enregistrées, bot connecté et API en écoute.
4. Dans GitHub, garder Pages sur `main` et le dossier `/docs`.
5. Ouvrir le site et vérifier l'état de la passerelle.

Le portail affiche les données du registre ; il ne remplace pas Discord pour la création des entrées.

## Avertissement

Projet fictif de jeu de rôle. Ne pas saisir de données personnelles, confidentielles ou relatives à des personnes réelles.
