# ZÉNITH — Bot Discord et portail institutionnel

## Fonctionnement
- Le portail GitHub Pages contient uniquement trois rubriques : **Appels**, **Lore** et **Informations complémentaires**.
- Les comptes portant les rôles Conseil O5, DGD ou ADDGD peuvent se connecter au portail et déclencher des appels.
- Ces rôles donnent uniquement le droit d'utiliser le portail : ils ne donnent aucun accès aux salons Discord. Pour vérifier le rôle, le compte doit être membre du serveur ; il est possible de lui refuser la visibilité de tous les salons dans les permissions Discord.
- Le bot publie l'appel dans le salon défini par CALLS_CHANNEL_ID sans transmettre le nom, le pseudonyme ou l'identifiant du demandeur.
- Les commandes internes restent sur Discord : /zenith, /dossier, /rapport.

## Hébergement
Site : GitHub Pages, branche main, dossier /docs. Bot/API : FadeHost, Node.js 20+, commande npm start.
API : https://escouade-zenith.fadehost.app

## Variables FadeHost
DISCORD_TOKEN, CLIENT_ID, DISCORD_CLIENT_SECRET, GUILD_ID, CALLS_CHANNEL_ID, DISCORD_REDIRECT_URI, SESSION_SECRET, O5_ROLE_ID, DGD_ROLE_ID, ADDGD_ROLE_ID, ALLOWED_ORIGINS, PORT, DATABASE_PATH.
Ne jamais publier DISCORD_TOKEN, DISCORD_CLIENT_SECRET ou SESSION_SECRET dans GitHub.

## Configuration Discord
1. OAuth2 > Redirects : ajouter https://escouade-zenith.fadehost.app/auth/callback.
2. Activer Server Members Intent pour que le bot vérifie les rôles.
3. Attribuer les trois rôles VIP aux comptes autorisés.
4. Refuser aux rôles VIP la permission View Channel sur les salons. Ne leur accorder aucun accès aux salons vocaux ou textuels.
5. Autoriser le bot à voir et écrire dans le salon d'appels.

## Commandes
/zenith aide, /zenith statut
/dossier creer, liste, consulter, cloturer
/rapport creer, liste

## Sécurité
Sessions web hachées, expiration après huit heures, contrôle CSRF, revérification des rôles côté serveur. Les consultations des dossiers et rapports nécessitent une session autorisée. Les appels n'enregistrent pas l'identité du demandeur. La base SQLite n'est pas réinitialisée automatiquement.

Projet fictif de jeu de rôle. Ne pas saisir de données personnelles réelles ni de secrets.
