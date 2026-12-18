import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, increment, serverTimestamp, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';
import { CATEGORIES } from '../docs/config.js';

const env = await initializeTestEnvironment({
  projectId: 'demo-fdo',
  firestore: { rules: fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8085 }
});
const zeros = (cat) => Object.fromEntries(CATEGORIES.find((c) => c.id === cat).nominees.map((n) => [n.id, 0]));
let pass = 0, fail = 0;
const t = async (name, p) => { try { await p; pass++; console.log('ok  ', name); } catch (e) { fail++; console.log('FAIL', name, e.message); } };

// Votants connectés avec Google (session anonyme rattachée à un compte Google)
const google = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['g-' + uid] } } }).firestore();
const alice = google('alice');
const bob = google('bob');
const dan = env.authenticatedContext('dan', { firebase: { sign_in_provider: 'anonymous', identities: {} } }).firestore();
const anon = env.unauthenticatedContext().firestore();

const shard = (db, cat, s) => doc(db, 'counts', cat, 'shards', s);
const ballot = (db, cat, uid) => doc(db, 'votes', cat, 'ballots', uid);
const vote = (db, cat, uid, a, s = '3', opts = {}) => {
  const b = writeBatch(db);
  b.set(ballot(db, cat, uid), { a, s, t: serverTimestamp(), ...(opts.extra || {}) });
  b.update(shard(db, opts.shardCat || cat, s), { [opts.inc || a]: increment(opts.by || 1) });
  return b.commit();
};

// Compteurs
await t('crée un compteur à zéro (agences)', assertSucceeds(setDoc(shard(alice, 'agences', '3'), zeros('agences'))));
await t('crée un compteur à zéro (influenceurs)', assertSucceeds(setDoc(shard(alice, 'influenceurs', '3'), zeros('influenceurs'))));
await t('crée un compteur à zéro (guests)', assertSucceeds(setDoc(shard(alice, 'guests', '3'), zeros('guests'))));
await t('refuse un compteur non nul', assertFails(setDoc(shard(alice, 'agences', '4'), { ...zeros('agences'), 'sous-influence': 5 })));
await t('refuse un compteur avec les nommés d’une autre catégorie', assertFails(setDoc(shard(alice, 'guests', '4'), zeros('agences'))));
await t('refuse une catégorie inconnue', assertFails(setDoc(shard(alice, 'fake', '3'), zeros('agences'))));
await t('refuse un compteur hors liste', assertFails(setDoc(shard(alice, 'agences', '99'), zeros('agences'))));
await t('refuse d’écraser un compteur', assertFails(setDoc(shard(bob, 'agences', '3'), zeros('agences'))));

// Votes
await t('non connecté ne peut pas voter', assertFails(vote(anon, 'agences', 'x', 'sous-influence')));
await t('session anonyme sans Google ne peut pas voter', assertFails(vote(dan, 'agences', 'dan', 'sous-influence')));
await t('alice vote agences : sous-influence', assertSucceeds(vote(alice, 'agences', 'alice', 'sous-influence')));
await t('alice vote influenceurs : afkevin', assertSucceeds(vote(alice, 'influenceurs', 'alice', 'afkevin')));
await t('alice vote guests : gala', assertSucceeds(vote(alice, 'guests', 'alice', 'gala')));
await t('alice ne peut pas revoter dans agences', assertFails(vote(alice, 'agences', 'alice', 'six-doigts')));
await t('alice ne peut pas revoter via un autre compteur', assertSucceeds(setDoc(shard(alice, 'agences', '5'), zeros('agences'))).then(() => assertFails(vote(alice, 'agences', 'alice', 'six-doigts', '5'))));
await t('alice ne peut pas modifier son vote', assertFails(updateDoc(ballot(alice, 'agences', 'alice'), { a: 'six-doigts' })));
await t('alice ne peut pas supprimer son vote', assertFails(deleteDoc(ballot(alice, 'agences', 'alice'))));
await t('bob ne peut pas voter au nom de quelqu’un', assertFails(vote(bob, 'agences', 'carol', 'maison-bluff')));
await t('bob : nommé d’une autre catégorie refusé', assertFails(vote(bob, 'agences', 'bob', 'afkevin')));
await t('bob : incrément sur le compteur d’une autre catégorie refusé', assertFails(vote(bob, 'agences', 'bob', 'maison-bluff', '3', { shardCat: 'guests', inc: 'gala' })));
await t('bob : incrément seul sans vote refusé', assertFails(updateDoc(shard(bob, 'agences', '3'), { 'maison-bluff': increment(1) })));
await t('bob : +2 refusé', assertFails(vote(bob, 'agences', 'bob', 'maison-bluff', '3', { by: 2 })));
await t('bob : vote sans incrément refusé', assertFails(setDoc(ballot(bob, 'agences', 'bob'), { a: 'maison-bluff', s: '3', t: serverTimestamp() })));
await t('bob : incrément sur un autre nommé refusé', assertFails(vote(bob, 'agences', 'bob', 'maison-bluff', '3', { inc: 'sous-influence' })));
await t('bob : nommé inconnu refusé', assertFails(vote(bob, 'agences', 'bob', 'fake')));
await t('bob : champ en trop refusé', assertFails(vote(bob, 'agences', 'bob', 'maison-bluff', '3', { extra: { hack: 1 } })));
await t('bob : vote valide (agences : maison-bluff)', assertSucceeds(vote(bob, 'agences', 'bob', 'maison-bluff')));
await t('bob : vote valide (guests : gala)', assertSucceeds(vote(bob, 'guests', 'bob', 'gala')));

// Nommé ajouté après l'ouverture : le compteur existant n'a pas encore sa case
await env.withSecurityRulesDisabled((ctx) => { const { lucila, ...old } = zeros('guests'); return setDoc(shard(ctx.firestore(), 'guests', '7'), old); });
const carol = google('carol');
await t('carol : +2 sur un nouveau nommé refusé', assertFails(vote(carol, 'guests', 'carol', 'lucila', '7', { by: 2 })));
await t('carol : vote valide pour un nouveau nommé', assertSucceeds(vote(carol, 'guests', 'carol', 'lucila', '7')));
await t('carol ne peut pas revoter', assertFails(vote(carol, 'guests', 'carol', 'lucila', '7')));

// Lectures
await t('tout le monde lit les compteurs', assertSucceeds(getDocs(collection(anon, 'counts', 'agences', 'shards'))));
await t('personne ne liste les votes', assertFails(getDocs(collection(alice, 'votes', 'agences', 'ballots'))));
await t('bob ne lit pas le vote d’alice', assertFails(getDoc(ballot(bob, 'agences', 'alice'))));
await t('alice lit son propre vote', assertSucceeds(getDoc(ballot(alice, 'agences', 'alice'))));
await t('compteur effacé refusé', assertFails(deleteDoc(shard(alice, 'agences', '3'))));
await t('autre collection refusée', assertFails(setDoc(doc(alice, 'hack', 'x'), { a: 1 })));

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const a = (await getDoc(shard(db, 'agences', '3'))).data();
  const g = (await getDoc(shard(db, 'guests', '3'))).data();
  const i = (await getDoc(shard(db, 'influenceurs', '3'))).data();
  const ok = a['sous-influence'] === 1 && a['maison-bluff'] === 1 && a['six-doigts'] === 0 && g.gala === 2 && i.afkevin === 1;
  ok ? pass++ : fail++;
  console.log(ok ? 'ok  ' : 'FAIL', 'compteurs finaux', JSON.stringify({ agences: a, influenceurs: i, guests: g }));
});
console.log(`\n${pass} réussis, ${fail} échoués`);
await env.cleanup();
process.exit(fail ? 1 : 0);
