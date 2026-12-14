# ZÉNITH — plateforme centrale

Portail web et bot Discord de gestion roleplay.

## Déploiement
- Node.js 20 ou supérieur.
- Installer avec `npm install`, puis démarrer avec `npm start`.
- Configurer les variables de `.env.example` dans FadeHost.
- Conserver les valeurs existantes de `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`, `CALLS_CHANNEL_ID`, `ALLOWED_ORIGINS`, `DATABASE_PATH` et du port.
- Le site GitHub Pages utilise `docs/config.js` pour l'adresse de l'API.
- GitHub Pages : branche main, dossier /docs.

## Commandes Discord
Toutes les commandes sont utilisables par les membres du serveur :
- `/zenith aide`, `/zenith statut`
- `/dossier-creer`, `/dossier-liste`, `/dossier-consulter`, `/dossier-cloturer`
- `/rapport-creer`, `/rapport-liste`

Les données sont fictives. Ne saisissez pas de données personnelles réelles. Le démarrage effectue une remise à zéro unique des anciennes tables de dossiers et rapports ; cette opération n'est pas répétée aux redémarrages suivants.