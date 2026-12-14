# ZÉNITH — Installation gratuite avec FadeHost

Ce dépôt contient le portail web ZÉNITH et son bot Discord. Le bot sera hébergé gratuitement sur **FadeHost** et le site restera publié gratuitement sur **GitHub Pages**.

## Ce que comprend l'offre gratuite FadeHost

D'après la documentation officielle consultée :
- 1 bot gratuit par compte vérifié.
- 256 Mo de mémoire et 3 Go de stockage.
- Bot Discord actif 24 h/24, même lorsqu'il n'y a pas d'activité.
- Redémarrage automatique du processus si le bot plante.
- Pas de carte bancaire, pas de publicité et aucun renouvellement périodique.
- Limite de trafic de 1 Go par jour et limite de requêtes vers Discord de 2 par seconde.
- L'adresse web publique gratuite peut s'endormir lorsqu'elle n'est pas utilisée et se réveiller à la prochaine requête. **Cela ne met pas le bot Discord en veille : c'est uniquement l'adresse web/API qui peut dormir.**

Les conditions peuvent évoluer. Vérifie toujours les conditions affichées dans ton compte.

Documentation officielle :
- https://www.fadehost.com/docs/discord-bot-hosting/
- https://www.fadehost.com/docs/app-free-plan/

## Avant de commencer

Il te faut :
- Un compte Discord.
- Un serveur Discord où tu as le droit d'ajouter un bot.
- Un compte GitHub.
- Un compte FadeHost avec une adresse e-mail vérifiée.

Liens :
- FadeHost : https://www.fadehost.com/
- Discord Developer Portal : https://discord.com/developers/applications
- Dépôt du projet : https://github.com/Murphy5646/Agence-De-Renseignement
- Site ZÉNITH : https://murphy5646.github.io/Agence-De-Renseignement/

**Choisis uniquement l'offre Free / gratuite.** Ne prends pas d'abonnement payant et n'ajoute pas de carte bancaire.

## 1 — Créer le bot Discord

1. Ouvre https://discord.com/developers/applications
2. Connecte-toi puis clique sur **New Application**.
3. Donne-lui le nom **ZÉNITH** et crée l'application.
4. Ouvre l'onglet **Bot** dans le menu à gauche.
5. Crée le bot si Discord le propose, puis clique sur **Reset Token** ou **View Token**.
6. Copie le token et garde-le dans un endroit privé.

**Le token est le mot de passe du bot. Ne le partage jamais et ne le publie jamais sur GitHub.** Si tu le révèles par erreur, régénère-le tout de suite dans l'onglet Bot.

## 2 — Inviter le bot sur ton serveur

1. Ouvre **OAuth2 → URL Generator**.
2. Dans **Scopes**, coche `bot` et `applications.commands`.
3. Dans **Bot Permissions**, coche :
   - View Channels
   - Send Messages
   - Embed Links
   - Read Message History
4. Copie l'URL générée en bas de page.
5. Ouvre-la, sélectionne ton serveur et autorise le bot.

## 3 — Copier les identifiants Discord

Dans Discord, active le **Mode développeur** dans **Paramètres utilisateur → Avancés**.

Récupère ensuite :
- **CLIENT_ID** : portail développeur → General Information → Application ID.
- **GUILD_ID** : clic droit sur l'icône du serveur → Copier l'identifiant.
- **CALLS_CHANNEL_ID** : clic droit sur le salon qui recevra les appels → Copier l'identifiant.
- **DISPATCH_ROLE_ID** : (facultatif) clic droit sur le rôle qui pourra gérer les appels → Copier l'identifiant.

Garde ces valeurs privées avec le token.

## 4 — Créer le bot gratuit sur FadeHost

1. Ouvre https://www.fadehost.com/ et crée ton compte.
2. Vérifie ton adresse e-mail si nécessaire.
3. Dans le tableau de bord, ouvre **Bots** puis clique sur **Host a bot**.
4. À la question du type de service, choisis **Discord bot**.
5. À la question de la source du code, choisis **Your own repository** / ton dépôt GitHub.
6. Connecte GitHub si FadeHost te le demande, puis sélectionne :
   `Murphy5646/Agence-De-Renseignement`.
7. Donne comme nom au bot : `zenith` (ou un nom disponible).
8. Dans le champ du token Discord, colle le token copié à l'étape 1.
9. Choisis le plan **Free**.
10. Crée le bot et attends la fin du déploiement.

FadeHost détecte Node.js depuis le fichier `package.json`, installe les dépendances et lance le programme avec `npm start`. Tu n'as pas besoin d'installer Node.js sur ton ordinateur pour cette méthode.

## 5 — Ajouter les variables d'environnement

Dans FadeHost, ouvre ton bot puis **Settings → Environment variables**. Ajoute les variables suivantes, une par une :

| Nom | Valeur |
|---|---|
| `CLIENT_ID` | L'Application ID Discord |
| `GUILD_ID` | L'identifiant de ton serveur |
| `CALLS_CHANNEL_ID` | L'identifiant du salon d'appels |
| `DISPATCH_ROLE_ID` | L'identifiant du rôle autorisé (facultatif) |
| `ALLOWED_ORIGINS` | `https://murphy5646.github.io` |

FadeHost ajoute automatiquement le token que tu as saisi au moment de la création sous le nom `DISCORD_TOKEN`. Si le champ n'a pas été créé, ajoute-le toi-même dans les variables avec le token Discord.

Ne mets pas de guillemets autour des valeurs. Après modification, clique sur **Save**. Le bot redémarrera pour appliquer les changements.

**Ne partage jamais de capture d'écran où l'on voit le token.**

## 6 — Vérifier que le bot fonctionne

1. Ouvre l'onglet **Console** de ton bot FadeHost.
2. Vérifie que le déploiement s'est terminé sans erreur.
3. Le bot doit apparaître en ligne sur Discord.
4. Dans ton serveur, tape `/zenith statut`.
5. Le bot doit répondre qu'il est opérationnel.

Si le bot est hors ligne, vérifie d'abord le token et les identifiants Discord dans les variables d'environnement.

## 7 — Activer l'adresse web FadeHost pour l'API

Le formulaire du site GitHub Pages doit joindre l'API qui tourne avec le bot. Pour cela, il faut activer l'adresse web publique du bot.

1. Dans FadeHost, ouvre ton bot.
2. Va dans **Settings → Web address**.
3. Active **Web address** et choisis un nom disponible, par exemple `zenith`.
4. FadeHost affiche une adresse ressemblant à `https://zenith.fadehost.app`.
5. Copie cette adresse exactement.

**À savoir :** sur le plan gratuit, l'adresse web publique peut s'endormir lorsqu'elle n'est pas utilisée. La première visite ou le premier appel peut donc prendre un peu plus de temps pendant son réveil. Le processus du bot Discord, lui, reste actif 24 h/24. Ne mets pas en place de service de ping artificiel : ce n'est pas nécessaire pour maintenir le bot connecté.

## 8 — Relier le site GitHub Pages à l'API FadeHost

1. Ouvre le dépôt : https://github.com/Murphy5646/Agence-De-Renseignement
2. Ouvre le fichier `index.html`.
3. Clique sur le crayon **Edit**.
4. Cherche les lignes au début du script :

```js
const FADEHOST_API="https://REMPLACE-PAR-URL.fadehost.app";
const API_BASE=location.hostname.endsWith(".fadehost.app")?location.origin:FADEHOST_API;
```

5. Remplace uniquement `https://REMPLACE-PAR-URL.fadehost.app` par l'adresse que FadeHost t'a donnée. Exemple :

```js
const FADEHOST_API="https://zenith.fadehost.app";
const API_BASE=location.hostname.endsWith(".fadehost.app")?location.origin:FADEHOST_API;
```

6. Enregistre avec **Commit changes**.

Le site GitHub Pages reste accessible à son adresse habituelle. Le formulaire transmet les demandes à l'API FadeHost.

## 9 — Utiliser le portail

- Ouvre https://murphy5646.github.io/Agence-De-Renseignement/
- Va dans **Émettre un appel**.
- Remplis l'autorité mandante, la priorité, la personne concernée, la référence et le motif RP.
- Clique sur **Transmettre l'appel**.
- Le bot publie la fiche dans le salon Discord configuré.
- Les membres autorisés peuvent utiliser **Prendre en charge** ou **Clôturer**.
- Les commandes Discord sont `/zenith statut` et `/zenith aide`.

## Dépannage

**Le bot est hors ligne**
- Ouvre la Console FadeHost et lis la première erreur.
- Vérifie que `DISCORD_TOKEN`, `CLIENT_ID` et `GUILD_ID` sont corrects.
- Vérifie que le bot a bien été invité avec le scope `applications.commands`.

**Le bot est en ligne, mais les appels n'arrivent pas**
- Vérifie `CALLS_CHANNEL_ID`.
- Vérifie que le bot voit le salon et peut envoyer des messages et des intégrations.
- Vérifie que `ALLOWED_ORIGINS` vaut exactement `https://murphy5646.github.io`.
- Vérifie que `FADEHOST_API` correspond exactement à l'adresse web publique FadeHost.

**Le site affiche une erreur lors du premier appel**
- L'adresse web FadeHost gratuite a peut-être été mise en veille. Attends un peu puis réessaie.
- Vérifie que l'adresse web a été activée dans **Settings → Web address**.
- Vérifie que le bot est toujours en ligne dans Discord.

**Le bot se relance après un plantage**
- C'est le redémarrage automatique de FadeHost. Il sert à récupérer après une erreur et n'est pas un redémarrage horaire programmé.

## Sécurité et usage

- Ne publie jamais le token du bot dans GitHub.
- Ne l'envoie à personne, même à quelqu'un qui prétend être du support.
- Ne partage pas de capture d'écran des variables secrètes.
- Ce système est uniquement destiné au jeu de rôle fictif ZÉNITH, pas à des interventions réelles.
