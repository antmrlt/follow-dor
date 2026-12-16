import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, increment, serverTimestamp, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';

const env = await initializeTestEnvironment({
  projectId: 'demo-fdo',
  firestore: { rules: fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8085 }
});
const zeros = { nova: 0, pulse: 0, orbit: 0, mosaic: 0, echo: 0 };
let pass = 0, fail = 0;
const t = async (name, p) => { try { await p; pass++; console.log('ok  ', name); } catch (e) { fail++; console.log('FAIL', name, e.message); } };

const alice = env.authenticatedContext('alice').firestore();
const bob = env.authenticatedContext('bob').firestore();
const anon = env.unauthenticatedContext().firestore();

const vote = (db, uid, a, s = '3', extra = {}) => {
  const b = writeBatch(db);
  b.set(doc(db, 'votes', uid), { a, s, t: serverTimestamp(), ...extra });
  b.update(doc(db, 'counts', s), { [a]: increment(1) });
  return b.commit();
};

await t('crée un compteur à zéro', assertSucceeds(setDoc(doc(alice, 'counts', '3'), zeros)));
await t('refuse un compteur non nul', assertFails(setDoc(doc(alice, 'counts', '4'), { ...zeros, nova: 5 })));
await t('refuse un compteur hors liste', assertFails(setDoc(doc(alice, 'counts', '99'), zeros)));
await t('refuse de recréer (écraser) un compteur', assertFails(setDoc(doc(bob, 'counts', '3'), zeros)));
await t('non connecté ne peut pas voter', assertFails(vote(anon, 'x', 'nova')));
await t('alice vote nova', assertSucceeds(vote(alice, 'alice', 'nova')));
await t('alice ne peut pas revoter', assertFails(vote(alice, 'alice', 'pulse')));
await t('alice ne peut pas revoter (autre compteur)', assertSucceeds(setDoc(doc(alice, 'counts', '5'), zeros)).then(() => assertFails(vote(alice, 'alice', 'pulse', '5'))));
await t('alice ne peut pas modifier son vote', assertFails(updateDoc(doc(alice, 'votes', 'alice'), { a: 'pulse' })));
await t('alice ne peut pas supprimer son vote', assertFails(deleteDoc(doc(alice, 'votes', 'alice'))));
await t('bob ne peut pas voter au nom de quelqu’un', assertFails(vote(bob, 'carol', 'echo')));
await t('bob : incrément seul sans vote refusé', assertFails(updateDoc(doc(bob, 'counts', '3'), { echo: increment(1) })));
await t('bob : +2 refusé', assertFails((() => { const b = writeBatch(bob); b.set(doc(bob, 'votes', 'bob'), { a: 'echo', s: '3', t: serverTimestamp() }); b.update(doc(bob, 'counts', '3'), { echo: increment(2) }); return b.commit(); })()));
await t('bob : vote sans incrément refusé', assertFails(setDoc(doc(bob, 'votes', 'bob'), { a: 'echo', s: '3', t: serverTimestamp() })));
await t('bob : incrément sur une autre agence refusé', assertFails((() => { const b = writeBatch(bob); b.set(doc(bob, 'votes', 'bob'), { a: 'echo', s: '3', t: serverTimestamp() }); b.update(doc(bob, 'counts', '3'), { nova: increment(1) }); return b.commit(); })()));
await t('bob : agence inconnue refusée', assertFails(vote(bob, 'bob', 'fake')));
await t('bob : champ en trop refusé', assertFails(vote(bob, 'bob', 'echo', '3', { hack: 1 })));
await t('bob : vote valide', assertSucceeds(vote(bob, 'bob', 'echo')));
await t('tout le monde lit les compteurs', assertSucceeds(getDocs(collection(anon, 'counts'))));
await t('personne ne liste les votes', assertFails(getDocs(collection(alice, 'votes'))));
await t('bob ne lit pas le vote d’alice', assertFails(getDoc(doc(bob, 'votes', 'alice'))));
await t('alice lit son propre vote', assertSucceeds(getDoc(doc(alice, 'votes', 'alice'))));
await t('compteur effacé refusé', assertFails(deleteDoc(doc(alice, 'counts', '3'))));

await env.withSecurityRulesDisabled(async (c) => {
  const s = (await getDoc(doc(c.firestore(), 'counts', '3'))).data();
  const ok = s.nova === 1 && s.echo === 1 && s.pulse === 0;
  ok ? pass++ : fail++;
  console.log(ok ? 'ok  ' : 'FAIL', 'compteurs finaux', JSON.stringify(s));
});
console.log(`\n${pass} réussis, ${fail} échoués`);
await env.cleanup();
process.exit(fail ? 1 : 0);
