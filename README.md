# ZÉNITH — Installation gratuite du bot et du site

Ce guide utilise **Wispbyte** pour héberger le bot et le site au même endroit.

- Aucun paiement ni carte bancaire requis selon l'offre gratuite annoncée par Wispbyte.
- Le serveur est prévu pour rester actif 24 h/24, sans mise en veille automatique.
- Il faut te connecter à l'espace client au moins une fois tous les 14 jours.
- L'offre gratuite annoncée comprend 512 Mo de RAM et 1 Go de stockage.
- Comme tout hébergeur, Wispbyte peut effectuer des opérations de maintenance ou subir une panne : le 24/7 n'est jamais une garantie absolue.

Sources et conditions : https://wispbyte.com/fr/free-discord-bot-hosting

## Avant de commencer

Il te faut :
- Un compte Discord.
- Un serveur Discord où tu peux ajouter un bot.
- Un compte GitHub pour télécharger le projet.
- Un compte Wispbyte gratuit : https://wispbyte.com/fr/

**Ne prends aucune offre Premium.** Si l'écran te demande de payer ou d'ajouter une carte bancaire, arrête-toi.

## 1 — Créer le bot Discord

1. Va sur https://discord.com/developers/applications
2. Connecte-toi puis clique sur **New Application**.
3. Donne-lui le nom **ZÉNITH** et crée l'application.
4. Ouvre l'onglet **Bot** dans le menu à gauche.
5. Crée le bot si Discord le propose, puis clique sur **Reset Token** / **View Token**.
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

## 4 — Créer ton hébergement gratuit Wispbyte

1. Ouvre https://wispbyte.com/fr/ et crée ton compte.
2. Vérifie ton adresse e-mail si le site le demande.
3. Dans le tableau de bord, crée un nouveau serveur.
4. Choisis l'offre **Free / Gratuit**.
5. Pour le logiciel ou l'image, choisis **Node.js** si le choix est proposé.
6. N'achète rien et ne sélectionne aucun abonnement.

Wispbyte indique que l'offre gratuite peut rester en ligne 24 h/24 sans bouton de renouvellement, mais demande une connexion au panneau client une fois tous les 14 jours. Vérifie toujours les conditions affichées sur ton compte.

## 5 — Envoyer les fichiers du projet

1. Sur GitHub, ouvre https://github.com/Murphy5646/Agence-De-Renseignement
2. Clique sur le bouton vert **Code**, puis **Download ZIP**.
3. Décompresse le fichier ZIP sur ton ordinateur.
4. Dans Wispbyte, ouvre ton serveur puis l'onglet **Files / Fichiers**.
5. Envoie les fichiers du projet dans le dossier principal du serveur. Tu dois retrouver à la racine :
   - `package.json`
   - `index.html`
   - `ar-embleme.svg`
   - le dossier `bot` contenant `index.js`
6. **N'envoie pas de fichier `.env`**. Le token sera ajouté dans le panneau de configuration de Wispbyte.

Si le gestionnaire ne permet pas d'envoyer un dossier entier, compresse le contenu du projet en ZIP et utilise la fonction d'envoi/d'extraction proposée par le panneau.

## 6 — Ajouter les variables secrètes

Dans le panneau Wispbyte, ouvre l'onglet **Startup / Variables / Environment** (le nom peut varier), puis ajoute une variable pour chaque ligne :

| Nom de variable | Valeur |
|---|---|
| `DISCORD_TOKEN` | Le token du bot Discord |
| `CLIENT_ID` | L'Application ID |
| `GUILD_ID` | L'identifiant de ton serveur |
| `CALLS_CHANNEL_ID` | L'identifiant du salon d'appels |
| `DISPATCH_ROLE_ID` | L'identifiant du rôle autorisé (facultatif) |
| `ALLOWED_ORIGINS` | Laisse vide |

Ne mets pas de guillemets autour des valeurs. Ne partage aucune capture d'écran où l'on voit le token.

## 7 — Installer et démarrer

Dans les paramètres de démarrage de Wispbyte :
- Commande d'installation : `npm install` (si le panneau propose un champ d'installation).
- Commande de démarrage : `npm start`.

Enregistre, puis clique sur **Start / Démarrer** dans la console du serveur.

Dans les journaux, cherche un message semblable à :

```
Site et API ZÉNITH disponibles sur le port ...
```

Si le serveur affiche une erreur, copie uniquement le texte de l'erreur en masquant les tokens et identifiants privés.

## 8 — Ouvrir le site ZÉNITH

Le site et le bot sont maintenant servis depuis le même hébergement. Dans Wispbyte, cherche l'adresse publique ou le port public attribué à ton serveur (section **Network / Allocations / Ports**, selon le panneau).

Ouvre cette adresse dans ton navigateur. Elle doit afficher le portail ZÉNITH. Utilise cette adresse pour partager le site avec les membres.

**Important :** Wispbyte précise que l'accès web direct à un port peut être en HTTP et ne fournit pas forcément de certificat HTTPS ou de nom de domaine personnalisé sur le plan gratuit. Le site et son API sont donc regroupés sur la même adresse pour éviter qu'une page HTTPS GitHub Pages tente d'appeler une API HTTP bloquée par le navigateur. Ne saisis pas de données personnelles réelles sur ce portail RP.

Tu peux toujours garder GitHub Pages comme copie du site, mais le formulaire connecté doit être ouvert depuis l'adresse publique Wispbyte.

## 9 — Garder le bot en ligne

- Ne clique pas sur **Stop** lorsque tu veux que le bot reste en ligne.
- Connecte-toi au panneau Wispbyte au moins une fois tous les 14 jours.
- Active, si le panneau le propose, **Restart on crash / Auto-restart**. Cela relance le programme s'il plante.
- Il n'y a pas de redémarrage horaire à programmer.
- Une maintenance de l'hébergeur ou une panne reste possible ; aucun hébergeur ne peut promettre zéro interruption.

## Utilisation

- Le formulaire du site transmet un appel au bot.
- Le bot publie la fiche dans le salon Discord configuré.
- Les boutons **Prendre en charge** et **Clôturer** mettent à jour la fiche.
- `/zenith statut` vérifie le bot.
- `/zenith aide` affiche l'aide.

## Problèmes fréquents

**Le bot ne démarre pas**
- Vérifie que le logiciel choisi est Node.js.
- Vérifie que `package.json` est à la racine.
- Vérifie que la commande de démarrage est `npm start`.
- Regarde les journaux pour trouver la première erreur.

**Le bot est en ligne mais ne publie pas**
- Vérifie `CALLS_CHANNEL_ID`.
- Vérifie que le bot voit le salon et peut envoyer des messages et des intégrations.

**Le site ne s'ouvre pas**
- Vérifie que le serveur est démarré.
- Vérifie l'adresse et le port publics affichés dans Wispbyte.
- Vérifie que `index.html` et `ar-embleme.svg` sont à la racine.

**Le formulaire ne transmet rien**
- Le site doit être ouvert depuis l'adresse Wispbyte, pas depuis la copie GitHub Pages.
- Vérifie que le bot est connecté et que le salon Discord est accessible.

## Sécurité

- Ne publie jamais le token du bot dans GitHub.
- Ne l'envoie à personne, même à quelqu'un qui prétend être du support.
- Ne partage pas de capture d'écran des variables secrètes.
- Ce système est uniquement destiné au jeu de rôle fictif ZÉNITH, pas à des interventions réelles.
