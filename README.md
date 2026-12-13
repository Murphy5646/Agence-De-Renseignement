# ZÉNITH — Portail et bot Discord (RP)

Portail institutionnel du projet SCP RP, avec formulaire d'appel relié à un bot Discord.

## 1. Préparer le bot Discord
1. Ouvre le [Discord Developer Portal](https://discord.com/developers/applications) et crée une application.
2. Dans **Bot**, crée le bot et copie son token. Garde-le secret.
3. Dans **OAuth2 > URL Generator**, sélectionne les scopes `bot` et `applications.commands`.
4. Accorde les permissions : View Channels, Send Messages, Embed Links, Read Message History et Use Application Commands.
5. Invite le bot sur ton serveur Discord.
6. Récupère les identifiants : Application ID, ID du serveur, ID du salon d'appels et, facultativement, ID du rôle autorisé à gérer les appels. Pour copier les ID, active le mode développeur dans Discord.

## 2. Héberger le bot sur Render
1. Connecte ton compte GitHub à [Render](https://render.com/).
2. Choisis **New + → Blueprint** et sélectionne ce dépôt.
3. Render détecte le fichier `render.yaml` et prépare le service.
4. Ajoute les variables demandées dans Render :
   - `DISCORD_TOKEN` : token secret du bot.
   - `CLIENT_ID` : identifiant de l'application Discord.
   - `GUILD_ID` : identifiant du serveur Discord.
   - `CALLS_CHANNEL_ID` : identifiant du salon où publier les appels.
   - `DISPATCH_ROLE_ID` : identifiant du rôle autorisé à prendre en charge et clôturer les appels (facultatif).
5. Lance le déploiement. Le bot doit apparaître en ligne sur Discord.

## 3. Relier le site au bot
1. Copie l'adresse du service Render, par exemple `https://zenith-discord-bot.onrender.com`.
2. Dans `index.html`, remplace `https://REMPLACE-MOI.onrender.com` dans la constante `API_BASE` par cette adresse.
3. Enregistre le changement. Active GitHub Pages dans **Settings → Pages → Deploy from a branch → main → /(root)**.

## Fonctionnement
- Le formulaire du site transmet un appel RP à l'API.
- Le bot publie une fiche dans le salon Discord choisi.
- Les membres possédant le rôle configuré peuvent cliquer sur **Prendre en charge** ou **Clôturer**.
- Commandes Discord : `/zenith statut` et `/zenith aide`.

## Sécurité et limites
- Ne publie jamais le token du bot dans GitHub, dans le site ou dans un salon Discord.
- Le bot doit être hébergé séparément : GitHub Pages ne peut exécuter un bot Discord.
- Configure `ALLOWED_ORIGINS` dans Render avec l'origine exacte du site Pages pour limiter les appels web.
- Le plan gratuit de certains hébergeurs peut mettre le service en veille.
- Ce système sert uniquement au jeu de rôle fictif, pas aux situations ou interventions réelles.
