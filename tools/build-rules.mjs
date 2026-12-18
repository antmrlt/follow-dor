// Génère firestore.rules à partir des catégories et nommés de docs/config.js.
// Usage : node tools/build-rules.mjs   (ou npm run rules)
import { writeFileSync } from 'node:fs';
import { AWARD, CATEGORIES } from '../docs/config.js';

const ID = /^[a-z0-9-]{1,40}$/;
for (const c of CATEGORIES) {
  if (!ID.test(c.id)) throw new Error(`id de catégorie invalide : "${c.id}"`);
  for (const n of c.nominees) if (!ID.test(n.id)) throw new Error(`id invalide dans ${c.id} : "${n.id}"`);
  const ids = c.nominees.map((n) => n.id);
  if (new Set(ids).size !== ids.length) throw new Error(`id en double dans ${c.id}`);
}

const q = (s) => `'${s}'`;
const nominees = CATEGORIES.map((c) => `      ${q(c.id)}: [${c.nominees.map((n) => q(n.id)).join(', ')}]`).join(',\n');
const zeros = CATEGORIES.map((c) => `      ${q(c.id)}: {${c.nominees.map((n) => `${q(n.id)}: 0`).join(', ')}}`).join(',\n');

const rules = `rules_version = '2';

// Les Follow d'Or : règles de sécurité Firestore
// FICHIER GÉNÉRÉ par tools/build-rules.mjs à partir de docs/config.js.
// Ne modifie pas les listes à la main : change config.js puis lance « npm run rules ».
//
// - 1 vote par utilisateur et par catégorie (connexion anonyme = 1 vote par téléphone)
// - un vote ne peut être ni modifié ni supprimé
// - les compteurs ne peuvent augmenter que de +1, et seulement en même temps
//   que la création du vote correspondant
// - personne ne peut lire les votes des autres, seulement les totaux

service cloud.firestore {
  match /databases/{database}/documents {

    function nominees() {
      return {
${nominees}
      };
    }
    function zeros() {
      return {
${zeros}
      };
    }
    function shards() { return ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']; }

    // Pour fermer les votes côté serveur, remplace true par false puis publie.
    function votingOpen() { return true; }

    // Connexion Google obligatoire pour voter (AWARD.googleLogin dans docs/config.js) :
    // un compte Google = un vote par catégorie, même en navigation privée.
    function googleOk() { return ${AWARD.googleLogin ? "signedIn() && 'google.com' in request.auth.token.firebase.identities" : 'true'}; }

    function signedIn() { return request.auth != null; }
    function shardPath(cat, s) { return /databases/$(database)/documents/counts/$(cat)/shards/$(s); }
    function ballotPath(cat, uid) { return /databases/$(database)/documents/votes/$(cat)/ballots/$(uid); }

    match /votes/{cat}/ballots/{uid} {
      allow get: if signedIn() && request.auth.uid == uid;
      allow create: if votingOpen()
        && googleOk()
        && cat in nominees()
        && signedIn() && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['a', 's', 't'])
        && request.resource.data.a in nominees()[cat]
        && request.resource.data.s in shards()
        && request.resource.data.t == request.time
        && getAfter(shardPath(cat, request.resource.data.s)).data.get(request.resource.data.a, 0)
           == get(shardPath(cat, request.resource.data.s)).data.get(request.resource.data.a, 0) + 1;
      allow list, update, delete: if false;
    }

    match /counts/{cat}/shards/{s} {
      allow read: if true;
      allow create: if cat in nominees() && s in shards() && request.resource.data == zeros()[cat];
      allow update: if votingOpen()
        && cat in nominees()
        && signedIn()
        && !exists(ballotPath(cat, request.auth.uid))
        && existsAfter(ballotPath(cat, request.auth.uid))
        && getAfter(ballotPath(cat, request.auth.uid)).data.s == s
        && oneMore(getAfter(ballotPath(cat, request.auth.uid)).data.a);
      allow delete: if false;
    }

    function oneMore(a) {
      return request.resource.data.diff(resource.data).affectedKeys().hasOnly([a])
        && request.resource.data[a] == resource.data.get(a, 0) + 1; // 0 si nommé ajouté après coup
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
`;

writeFileSync(new URL('../firestore.rules', import.meta.url), rules);
console.log(`firestore.rules généré : ${CATEGORIES.length} catégories, ${CATEGORIES.reduce((s, c) => s + c.nominees.length, 0)} nommés.`);
