# ZÉNITH — Installation du site et du bot Discord (gratuit)

Ce guide est écrit pour une première installation, même si tu n'as jamais créé de bot Discord.

> **Coût :** le code du site et du bot est gratuit. GitHub Pages est gratuit. L'hébergement gratuit du bot peut avoir des limites (mise en veille, disponibilité ou demande de moyen de paiement selon le service). Ne choisis jamais une offre payante. Si un site te demande de payer ou de saisir une carte pour continuer, arrête-toi : tu peux déjà tester le bot sur ton propre ordinateur gratuitement.

## Ce qu'il te faut

- Un ordinateur Windows.
- Un compte GitHub avec accès à ce dépôt.
- Un compte Discord et un serveur où tu as le droit d'ajouter un bot.
- Node.js version 20 ou plus récente : https://nodejs.org/
- Environ 20 à 30 minutes pour suivre les étapes tranquillement.

## Étape 1 — Créer le bot sur Discord

1. Ouvre https://discord.com/developers/applications
2. Connecte-toi avec ton compte Discord.
3. Clique sur **New Application** (Nouvelle application).
4. Donne-lui un nom, par exemple **ZÉNITH**, accepte les conditions, puis crée l'application.
5. Dans le menu de gauche, ouvre **Bot**.
6. Clique sur **Reset Token** ou **View Token**, puis copie le token.

**Très important : le token est le mot de passe du bot.** Ne l'envoie à personne, ne le mets jamais dans un message Discord et ne le colle jamais dans un fichier publié sur GitHub. Si tu le montres par erreur, retourne dans l'onglet Bot et régénère-le immédiatement.

## Étape 2 — Inviter le bot sur ton serveur

1. Dans le portail développeur, ouvre **OAuth2 → URL Generator**.
2. Dans **Scopes**, coche :
   - `bot`
   - `applications.commands`
3. Dans **Bot Permissions**, coche uniquement :
   - View Channels (voir les salons)
   - Send Messages (envoyer des messages)
   - Embed Links (envoyer les fiches d'appel)
   - Read Message History (lire l'historique)
4. Copie l'URL générée en bas de la page et ouvre-la dans ton navigateur.
5. Choisis ton serveur, puis clique sur **Continuer / Autoriser**.

Si ton serveur n'apparaît pas, ton compte n'a probablement pas la permission de gérer les applications ou d'ajouter des bots sur ce serveur.

## Étape 3 — Récupérer les identifiants Discord

Il faut récupérer quatre identifiants. Ce sont des numéros, pas des mots de passe.

1. Dans Discord, ouvre **Paramètres utilisateur → Avancés** et active **Mode développeur**.
2. Retourne dans le portail développeur, onglet **General Information** : copie l'**Application ID**. Ce sera `CLIENT_ID`.
3. Dans Discord, fais un clic droit sur l'icône de ton serveur, puis **Copier l'identifiant du serveur**. Ce sera `GUILD_ID`.
4. Fais un clic droit sur le salon où les appels ZÉNITH doivent apparaître, puis **Copier l'identifiant du salon**. Ce sera `CALLS_CHANNEL_ID`.
5. (Facultatif) Fais un clic droit sur le rôle qui pourra gérer les appels, puis **Copier l'identifiant du rôle**. Ce sera `DISPATCH_ROLE_ID`.

Garde ces valeurs dans un endroit privé sur ton ordinateur. Ne les publie pas avec le token.

## Étape 4 — Tester le bot gratuitement sur ton ordinateur

Cette méthode ne demande aucun hébergeur payant. **Ton bot sera en ligne uniquement lorsque ton ordinateur et le programme seront allumés.**

1. Installe Node.js depuis https://nodejs.org/ (prends la version LTS). Ferme puis rouvre ton terminal après l'installation.
2. Télécharge le dépôt depuis GitHub : sur cette page, clique sur le bouton vert **Code**, puis **Download ZIP** : https://github.com/Murphy5646/Agence-De-Renseignement
3. Décompresse le ZIP dans un dossier facile à retrouver, par exemple sur le Bureau.
4. Ouvre le dossier décompressé. Vérifie que tu vois `package.json` et le dossier `bot`.
5. Dans le dossier, crée un fichier nommé exactement `.env` (pas `.env.txt`). Tu peux le créer avec le Bloc-notes : **Fichier → Enregistrer sous**, nom `.env`, type **Tous les fichiers**.
6. Mets ce contenu dans le fichier `.env`, puis remplace chaque valeur par tes propres identifiants :

```env
DISCORD_TOKEN=COLLE_ICI_LE_TOKEN_DU_BOT
CLIENT_ID=COLLE_ICI_APPLICATION_ID
GUILD_ID=COLLE_ICI_ID_DU_SERVEUR
CALLS_CHANNEL_ID=COLLE_ICI_ID_DU_SALON
DISPATCH_ROLE_ID=
ALLOWED_ORIGINS=*
```

Si tu as choisi un rôle de gestion, colle son identifiant après `DISPATCH_ROLE_ID=`. Sinon, laisse la ligne vide.

7. Dans l'explorateur Windows, ouvre le dossier du projet. Clique dans la barre d'adresse en haut, écris `cmd`, puis appuie sur Entrée.
8. Dans la fenêtre noire qui s'ouvre, exécute ces commandes une par une :

```bash
npm install
npm start
```

9. Attends le message indiquant que l'API ZÉNITH est démarrée. Le bot doit apparaître en ligne sur Discord. **Laisse cette fenêtre ouverte** : si tu la fermes, le bot s'arrête.

Si Windows indique que `npm` n'est pas reconnu, Node.js n'est probablement pas installé correctement : réinstalle la version LTS, puis rouvre la fenêtre `cmd`.

### Tester le site avec le bot sur ton ordinateur

Pour un test personnel, ouvre `index.html` dans un éditeur de texte et cherche la ligne qui commence par :

```js
const API_BASE=
```

Remplace l'adresse actuelle par :

```js
const API_BASE="http://localhost:3000";
```

Enregistre le fichier, puis ouvre `index.html` dans ton navigateur. Garde la fenêtre noire du bot ouverte. Les appels envoyés depuis ce navigateur seront transmis au salon Discord configuré. Cette adresse locale ne fonctionnera que sur ton ordinateur : les autres membres ne pourront pas utiliser ton formulaire avec cette configuration.

Quand tu voudras remettre le site en ligne pour les autres, remets l'adresse publique de ton hébergeur dans `API_BASE`.

## Étape 5 — Mettre le site en ligne gratuitement avec GitHub Pages

Le site peut être publié gratuitement sans héberger le bot sur GitHub.

1. Ouvre le dépôt : https://github.com/Murphy5646/Agence-De-Renseignement
2. Va dans **Settings** (Paramètres).
3. Dans le menu, ouvre **Pages**.
4. Dans **Build and deployment**, choisis **Deploy from a branch**.
5. Choisis la branche `main` et le dossier `/(root)`, puis clique sur **Save**.
6. Attends quelques minutes. Ton site sera disponible ici : https://murphy5646.github.io/Agence-De-Renseignement/

Attention : GitHub Pages héberge les fichiers du site, mais ne fait pas tourner le bot Discord.

## Étape 6 — Héberger le bot sur un service gratuit (facultatif)

Cette étape permet aux autres membres d'utiliser le formulaire sans que ton ordinateur reste allumé. Le dépôt contient un fichier `render.yaml) pour préparer le service sur Render.

1. Ouvre https://render.com/ et crée un compte.
2. Connecte Render à GitHub.
3. Choisis **New → Blueprint** (ou l'option équivalente pour déployer un dépôt).
4. Sélectionne le dépôt `Murphy5646/Agence-De-Renseignement`.
5. Render doit détecter le fichier `render.yaml`. Vérifie que le service utilise bien le plan **Free** avant de continuer.
6. Dans les variables d'environnement du service, renseigne les valeurs de l'étape 3 :
   - `DISCORD_TOKEN`
   - `CLIENT_ID`
   - `GUILD_ID`
   - `CALLS_CHANNEL_ID`
   - `DISPATCH_ROLE_ID` (facultatif)
7. Pour `ALLOWED_ORIGINS`, indique `https://murphy5646.github.io`.
8. Lance le déploiement uniquement si l'écran confirme qu'il est gratuit.

**Limite importante :** les offres gratuites peuvent mettre le service en veille ou limiter son fonctionnement. Le bot peut alors se déconnecter et les appels peuvent ne plus être transmis jusqu'au redémarrage du service. Les conditions des hébergeurs changent : vérifie toujours le prix affiché. N'active aucun essai payant ni abonnement.

Quand Render affiche l'adresse publique du service (elle se termine généralement par `.onrender.com`), copie-la. Dans `index.html`, remplace :

```js
const API_BASE="https://REMPLACE-MOI.onrender.com";
```

par ton adresse Render exacte, par exemple :

```js
const API_BASE="https://TON-SERVICE.onrender.com";
```

Enregistre le fichier et envoie la modification sur GitHub. Le site et le bot pourront alors communiquer, sous réserve que le service gratuit soit réveillé et disponible.

## Utiliser le système

- Le formulaire du site envoie une demande RP à l'API.
- Le bot publie la fiche dans le salon Discord configuré.
- Les boutons **Prendre en charge** et **Clôturer** permettent de mettre à jour la fiche.
- `/zenith statut` vérifie l'état du bot.
- `/zenith aide` affiche un rappel du fonctionnement.

## En cas de problème

- **Le bot reste hors ligne :** vérifie que le token est correct et que la fenêtre du programme est ouverte, ou que le service d'hébergement a bien démarré.
- **Le bot est en ligne mais ne publie rien :** vérifie `CALLS_CHANNEL_ID` et assure-toi que le bot peut voir le salon et y envoyer des messages.
- **Les commandes slash n'apparaissent pas :** vérifie `CLIENT_ID`, `GUILD_ID` et que tu as invité le bot avec le scope `applications.commands`.
- **Le site affiche une erreur :** vérifie `API_BASE`, que le bot/API est démarré et que `ALLOWED_ORIGINS` contient bien `https://murphy5646.github.io` sur l'hébergement public.

## Sécurité

- Ne partage jamais le fichier `.env`.
- Ne mets jamais le token dans `index.html`, dans GitHub ou dans un salon Discord.
- Si le token a été exposé, régénère-le immédiatement dans le portail développeur.
- Ce système est uniquement destiné au jeu de rôle fictif ZÉNITH, pas à des interventions réelles.
