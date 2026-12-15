# ZÉNITH — Bot Discord et portail d'appels

## Portail public par lien
Le portail GitHub Pages reste accessible sans connexion. Toute personne disposant du lien peut ouvrir le formulaire et transmettre un appel. Le lien non diffusé n'est pas une authentification : il peut être partagé.

Le portail n'expose plus les routes de consultation des dossiers et rapports. Il n'affiche que l'état technique du service et permet de transmettre un appel.

## Protection anti-spam
- Limite par adresse IP : 4 appels sur 10 minutes.
- Limite globale : 25 appels par minute.
- Champ piège anti-robot dans le formulaire.
- Taille maximale des requêtes JSON : 12 Ko.
- Vérification du type, du motif et du secteur avant publication.
- Origines navigateur autorisées limitées à l'adresse GitHub Pages configurée.

Les compteurs anti-spam sont conservés en mémoire : ils sont réinitialisés lors d'un redémarrage du processus. Cette protection réduit le spam courant, mais ne remplace pas un service anti-abus persistant ou un proxy de protection contre les attaques distribuées.

## Fonctionnement
- Le portail transmet les appels au bot.
- Le bot publie dans le salon défini par CALLS_CHANNEL_ID.
- L'identité du visiteur n'est pas affichée dans Discord.
- Un appel n'est confirmé au navigateur qu'après publication réussie dans Discord.
- Les commandes internes restent sur Discord : /zenith, /dossier, /rapport.

## Hébergement
Site : GitHub Pages, branche main, dossier /docs.
Bot/API : FadeHost, Node.js 20+, commande npm start.
API : https://escouade-zenith.fadehost.app

## Variables FadeHost
DISCORD_TOKEN, CLIENT_ID, GUILD_ID, CALLS_CHANNEL_ID, ALLOWED_ORIGINS, PORT (facultatif), DATABASE_PATH (facultatif).

Exemple d'origine autorisée : https://murphy5646.github.io.

## Discord
Le bot doit être membre du serveur et disposer dans le salon de transmission des permissions nécessaires pour voir le salon, envoyer des messages et intégrer des liens/embeds.

## Vérifications avant déploiement
1. Installer les dépendances avec npm install.
2. Vérifier la syntaxe avec npm run check.
3. Démarrer avec npm start.
4. Vérifier /health et le statut du bot.
5. Envoyer un appel de test et confirmer sa publication dans le salon Discord.
6. Envoyer plusieurs appels rapprochés : le portail doit finir par répondre avec le code HTTP 429.

## Confidentialité
Le portail ne demande pas de connexion Discord et n'affiche pas l'identité de la personne ayant transmis un appel. Les adresses IP servent uniquement à appliquer la limitation anti-spam en mémoire et ne sont pas enregistrées dans la base SQLite. N'utilisez pas le service pour transmettre des données personnelles réelles.
