# Les Follow d'Or · site de vote

Site mobile de vote en 3 catégories : **meilleure agence**, **influenceur préféré** et **influenceur guest préféré**.

Parcours : la page d'accueil montre les 3 catégories et la progression (0/3, 1/3…). Dans chaque catégorie, on découvre les nommés en swipant, chacun a sa fiche avec un lien vers son site ou son profil. On vote, on voit aussitôt le classement en direct de la catégorie, et un bouton mène à la catégorie suivante. La page Résultats a un onglet par catégorie (visible une fois qu'on y a voté).

- **Hébergement** : GitHub Pages (gratuit), dossier `docs/`
- **Votes et résultats en direct** : Firebase (Firestore + connexion anonyme)
- **Un vote par catégorie et par téléphone** : chaque navigateur reçoit un identifiant anonyme. Le serveur refuse un deuxième vote dans la même catégorie, ainsi que toute modification ou suppression. Quelqu'un qui change de navigateur ou passe en navigation privée peut revoter : c'est assumé.

Tant que Firebase n'est pas configuré, le site tourne en **mode démo** : tout marche, mais les votes restent sur le téléphone.

## Structure

```
docs/                 le site publié
  index.html
  config.js           ← LE fichier à modifier (catégories, nommés, textes, Firebase)
  app.js              logique (vote, résultats en direct, carrousel)
  styles.css          style Stories
  favicon.svg
  assets/             mets ici les logos et photos des nommés
firestore.rules       règles de sécurité (générées depuis config.js)
tools/build-rules.mjs génère firestore.rules
tests/rules.test.mjs  tests automatiques des règles
```

## 1. Personnaliser le contenu

Tout se passe dans `docs/config.js` :

- `AWARD` : nom de l'événement, ouverture/fermeture des votes, mélange de l'ordre des nommés.
- `CATEGORIES` : les 3 catégories (titre, phrase d'intro, couleur) et leurs nommés (nom, accroche, description, lien, chiffres clés, couleur, logo ou photo).
  - Logo ou photo : dépose le fichier dans `docs/assets/` (par ex. `docs/assets/sous-influence/inf-1.jpg`) et mets `photo: "assets/sous-influence/inf-1.jpg"`. Photos de personnes : format portrait 4:5, elles s'affichent en plein format ; ajoute `face` (petite photo carrée sur le visage) pour les pastilles rondes.
  - Couleur : choisis une teinte assez foncée pour que le texte blanc reste lisible (vérifiable sur https://webaim.org/resources/contrastchecker/ : il faut au moins 4.5:1).
  - Tu peux ajouter ou retirer des nommés, ou même une catégorie : le site s'adapte tout seul.

### Modifier les nommés (important)

Les règles de sécurité contiennent la liste exacte des catégories et des nommés. Après **tout changement d'id** (ajout, retrait, renommage d'id), régénère-les :

```
node tools/build-rules.mjs
```

puis recopie le nouveau `firestore.rules` dans la console Firebase (Firestore > Règles > Publier). Changer un nom affiché, un texte ou une couleur ne nécessite rien de tout ça.

## 2. Créer Firebase (10 minutes)

1. Va sur https://console.firebase.google.com, puis **Ajouter un projet** (Google Analytics n'est pas utile).
2. **Build > Authentication > Commencer > Sign-in method** : active **Anonyme**.
3. **Build > Firestore Database > Créer une base de données** : choisis une région en Europe (`eur3` ou `europe-west1`), puis le mode **production**.
4. **Firestore > Règles** : remplace tout par le contenu de `firestore.rules`, puis **Publier**.
5. **Paramètres du projet (roue dentée) > Vos applications > icône Web `</>`** : donne un nom, ne coche pas Hosting, puis copie les valeurs `apiKey`, `authDomain`, `projectId` et `appId` dans `FIREBASE` de `docs/config.js`.
6. **Authentication > Paramètres > Domaines autorisés** : ajoute `TON-PSEUDO.github.io`.

> La clé `apiKey` n'est pas un secret : elle est faite pour être publique. La sécurité vient des règles Firestore.

### Combien ça coûte ?

Le plan gratuit (Spark) inclut 50 000 lectures et 20 000 écritures par jour. Chaque vote coûte environ 3 écritures (donc environ 9 pour une personne qui vote dans les 3 catégories). Mais chaque nouveau vote est aussi envoyé à toutes les personnes qui ont la page résultats ouverte (environ 1 lecture par personne connectée).

- **Jusqu'à ~200 votants** connectés en même temps : le plan gratuit suffit.
- **Au-delà**, passe au plan **Blaze** (paiement à l'usage) et crée une alerte budget à 5 €. Pour quelques milliers de votants, ça coûte quelques centimes. Si le quota gratuit est dépassé sans passer en Blaze, le vote s'arrête jusqu'au lendemain.

## 3. Mettre en ligne sur GitHub Pages

1. Crée un dépôt sur GitHub (par ex. `follow-dor`) et envoie-y ce dossier.
2. **Settings > Pages > Build and deployment** : Source **Deploy from a branch**, Branch **main**, dossier **/docs**, puis **Save**.
3. Au bout d'une minute, le site est sur `https://TON-PSEUDO.github.io/follow-dor/`.
4. Pour un nom de domaine à toi (ex. `vote.followdor.fr`) : **Settings > Pages > Custom domain**, puis ajoute aussi ce domaine dans les domaines autorisés de Firebase.

Chaque modification envoyée sur `main` est publiée automatiquement.

## 4. Le jour J

- **Tester** : vote depuis ton téléphone, puis vérifie dans Firestore > Données que `votes` et `counts` se remplissent.
- **Remettre à zéro** avant l'ouverture : dans Firestore > Données, supprime les collections `votes` et `counts` (elles se recréent toutes seules).
- **Fermer les votes** :
  1. dans `firestore.rules`, mets `votingOpen()` à `false` et publie les règles (le serveur refuse tout nouveau vote) ;
  2. dans `docs/config.js`, mets `open: false` (le site affiche « votes clos » et montre les résultats à tout le monde).
- **Partager** : un QR code vers l'adresse du site sur les écrans ou les badges suffit.

## Accessibilité et compatibilité

- Testé de 320 px de large (petit iPhone SE) jusqu'à la tablette, en portrait et en paysage, sans défilement horizontal.
- Mode sombre automatique selon le réglage du téléphone.
- Navigable au clavier et au lecteur d'écran (VoiceOver, TalkBack) : carrousel annoncé, boutons de 44 px minimum, focus visible, fenêtre de confirmation native, annonce vocale après le vote, classement lisible en texte.
- Respecte « Réduire les animations » et la taille de texte choisie par l'utilisateur.
- Navigateurs : iOS Safari 15.4+, Chrome / Samsung Internet / Firefox récents.

## Tester les règles de sécurité (optionnel, pour les développeurs)

Nécessite Node.js et Java :

```
npm install
npm run test:rules
```

Les 37 tests vérifient notamment : impossible de revoter dans une catégorie, de modifier ou supprimer un vote, de voter pour quelqu'un d'autre, de voter pour un nommé d'une autre catégorie, de gonfler un compteur, ou de lire les votes des autres.
