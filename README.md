# ZÉNITH — Bot Discord et portail d'appels

## Portail
Le portail GitHub Pages propose exactement trois rubriques : Appels, Lore, Informations complémentaires.
Aucune connexion ni authentification Discord n'est demandée. Le lien du portail est à distribuer uniquement aux membres du Conseil O5 / autorités O5 désignées.

**Important :** un site sans connexion ne peut pas vérifier que la personne qui l'utilise est membre du Conseil O5. Toute personne qui obtient ou partage le lien peut transmettre un appel. Le lien non diffusé limite la visibilité, mais ne constitue pas un contrôle d'accès sécurisé.

## Fonctionnement
- Les autorités ouvrent le site et remplissent le formulaire d'appel.
- Le bot transmet les informations dans le salon défini par CALLS_CHANNEL_ID.
- Le message Discord ne contient pas le nom, le pseudonyme ou l'identifiant de la personne ayant rempli le formulaire.
- Les commandes internes restent sur Discord : /zenith, /dossier, /rapport.

## Hébergement
Site : GitHub Pages, branche main, dossier /docs.
Bot/API : FadeHost, Node.js 20+, commande npm start.
API : https://escouade-zenith.fadehost.app

## Variables FadeHost
DISCORD_TOKEN, CLIENT_ID, GUILD_ID, CALLS_CHANNEL_ID, ALLOWED_ORIGINS, PORT, DATABASE_PATH.
Aucun secret OAuth2 ni identifiant de rôle VIP n'est nécessaire dans cette version.

## Discord
Le bot doit avoir accès au salon de transmission et la permission d'y envoyer des messages et des embeds.

## Confidentialité
L'identité du demandeur du portail n'est pas demandée et n'est pas publiée dans Discord. Le service est destiné au jeu de rôle fictif. N'y saisissez aucune donnée personnelle réelle.
