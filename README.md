# Les Follow d'Or · site de vote

Site mobile pour élire la meilleure agence d'influence parmi 5 nommées.
On découvre les agences en swipant, chacune a sa page avec un lien vers son site, on vote une seule fois, puis on voit les résultats en direct.

- **Hébergement** : GitHub Pages (gratuit), dossier `docs/`
- **Votes et résultats en direct** : Firebase (Firestore + connexion anonyme)
- **Un vote par téléphone** : chaque navigateur reçoit un identifiant anonyme. Le serveur refuse un deuxième vote, ainsi que toute modification ou suppression. Quelqu'un qui change de navigateur ou passe en navigation privée peut revoter : c'est assumé.

Tant que Firebase n'est pas configuré, le site tourne en **mode démo** : tout marche, mais les votes restent sur le téléphone.

## Structure

```
docs/                 le site publié
  index.html
  config.js           ← LE fichier à modifier (textes, agences, Firebase)
  app.js              logique (vote, résultats en direct, carrousel)
  styles.css          style Stories
  favicon.svg
  assets/logos/       mets ici les logos des agences
firestore.rules       règles de sécurité (1 vote par personne)
tests/rules.test.mjs  tests automatiques des règles
```

## 1. Personnaliser le contenu

Tout se passe dans `docs/config.js` :

- `AWARD` : nom de l'événement, catégorie, ouverture/fermeture des votes, mélange de l'ordre des agences.
- `AGENCIES` : nom, accroche, description, lien, chiffres clés, couleur et logo de chaque agence.
  - Pour un logo : dépose `nova.svg` (ou `.png`) dans `docs/assets/logos/` et mets `logo: "assets/logos/nova.svg"`.
  - Couleur : choisis une teinte assez foncée pour que le texte blanc reste lisible (vérifiable sur https://webaim.org/resources/contrastchecker/ : il faut au moins 4.5:1).
  - Si tu changes les `id` des agences (ou en ajoutes), mets à jour `agencies()` et `zeros()` dans `firestore.rules` avec exactement les mêmes id.

## 2. Créer Firebase (10 minutes)

1. Va sur https://console.firebase.google.com, puis **Ajouter un projet** (Google Analytics n'est pas utile).
2. **Build > Authentication > Commencer > Sign-in method** : active **Anonyme**.
3. **Build > Firestore Database > Créer une base de données** : choisis une région en Europe (`eur3` ou `europe-west1`), puis le mode **production**.
4. **Firestore > Règles** : remplace tout par le contenu de `firestore.rules`, puis **Publier**.
5. **Paramètres du projet (roue dentée) > Vos applications > icône Web `</>`** : donne un nom, ne coche pas Hosting, puis copie les valeurs `apiKey`, `authDomain`, `projectId` et `appId` dans `FIREBASE` de `docs/config.js`.
6. **Authentication > Paramètres > Domaines autorisés** : ajoute `TON-PSEUDO.github.io`.

> La clé `apiKey` n'est pas un secret : elle est faite pour être publique. La sécurité vient des règles Firestore.

### Combien ça coûte ?

Le plan gratuit (Spark) inclut 50 000 lectures et 20 000 écritures par jour. Chaque vote coûte environ 3 écritures. Mais chaque nouveau vote est aussi envoyé à toutes les personnes qui ont la page résultats ouverte (environ 1 lecture par personne connectée).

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

Les 24 tests vérifient notamment : impossible de revoter, de modifier ou supprimer un vote, de voter pour quelqu'un d'autre, de gonfler un compteur, ou de lire les votes des autres.
