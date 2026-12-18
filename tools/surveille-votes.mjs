// Surveillance anti-spam : repère les rafales de votes pour le même nommé.
// Usage : npm run surveille                (analyse une fois)
//         npm run surveille -- --suivre    (relance régulièrement, pendant la soirée)
// Options : --seuil 10 (votes)  --fenetre 5 (secondes)  --intervalle 30 (secondes, avec --suivre)  --projet influence-3731d
//
// Lecture seule : le script ne modifie ni ne supprime rien.
// Il utilise ton compte de la CLI Firebase (npx firebase-tools login).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { CATEGORIES } from '../docs/config.js';

const require = createRequire(import.meta.url);
const auth = require('firebase-tools/lib/auth');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const SEUIL = Number(opt('seuil', 10));
const FENETRE = Number(opt('fenetre', 5)) * 1000;
const SUIVRE = args.includes('--suivre');
const INTERVALLE = Number(opt('intervalle', 30)) * 1000;
const PROJET = opt('projet', JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects.default);
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJET}/databases/(default)/documents`;

const names = new Map(CATEGORIES.flatMap((c) => c.nominees.map((n) => [`${c.id}/${n.id}`, n.name])));
const heure = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const jour = (ms) => new Date(ms).toLocaleDateString('fr-FR');

async function token() {
  const acc = auth.getProjectDefaultAccount(process.cwd()) || auth.getGlobalDefaultAccount();
  if (!acc || !acc.tokens || !acc.tokens.refresh_token) throw new Error('Pas connecté : lance « npx firebase-tools login » puis réessaie.');
  const t = await auth.getAccessToken(acc.tokens.refresh_token, []);
  return t.access_token;
}

async function ballots(cat, tok) {
  const out = [];
  let page = '';
  do {
    const url = `${BASE}/votes/${cat}/ballots?pageSize=300${page ? '&pageToken=' + encodeURIComponent(page) : ''}`;
    const r = await fetch(url, { headers: { Authorization: 'Bearer ' + tok } });
    if (!r.ok) throw new Error(`Lecture de ${cat} impossible (${r.status}) : ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    for (const d of j.documents || []) {
      const f = d.fields || {};
      const a = f.a && f.a.stringValue, t = f.t && f.t.timestampValue;
      if (a && t) out.push({ uid: d.name.split('/').pop(), a, s: f.s && f.s.stringValue, t: Date.parse(t) });
    }
    page = j.nextPageToken || '';
  } while (page);
  return out;
}

// Pour chaque nommé : fenêtre glissante, on garde les rafales (≥ SEUIL votes en ≤ FENETRE), fusionnées si elles se chevauchent.
function rafales(list) {
  const parNomme = new Map();
  for (const b of list) (parNomme.get(b.a) || parNomme.set(b.a, []).get(b.a)).push(b);
  const res = [];
  for (const [a, vs] of parNomme) {
    vs.sort((x, y) => x.t - y.t);
    let cur = null;
    for (let i = 0, j = 0; j < vs.length; j++) {
      while (vs[j].t - vs[i].t > FENETRE) i++;
      if (j - i + 1 >= SEUIL) {
        if (cur && vs[i].t <= cur.fin) { for (let k = i; k <= j; k++) cur.votes.add(vs[k]); cur.fin = vs[j].t; }
        else { cur = { a, debut: vs[i].t, fin: vs[j].t, votes: new Set(vs.slice(i, j + 1)) }; res.push(cur); }
      }
    }
  }
  return res;
}

async function analyse() {
  const tok = await token();
  let alertes = 0;
  console.log(`\n=== ${jour(Date.now())} ${heure(Date.now())} · seuil : ${SEUIL} votes en ${FENETRE / 1000} s pour le même nommé ===`);
  for (const c of CATEGORIES) {
    const list = await ballots(c.id, tok);
    const rs = rafales(list);
    console.log(`\n${c.title} : ${list.length} vote${list.length > 1 ? 's' : ''}${rs.length ? '' : ', rien de suspect'}`);
    for (const r of rs) {
      alertes++;
      const n = r.votes.size, dur = ((r.fin - r.debut) / 1000).toFixed(1);
      console.log(`  ⚠ ${names.get(`${c.id}/${r.a}`) || r.a} : ${n} votes en ${dur} s, le ${jour(r.debut)} de ${heure(r.debut)} à ${heure(r.fin)}`);
      console.log(`    votants : ${[...r.votes].map((v) => v.uid).join(', ')}`);
    }
  }
  console.log(alertes ? `\n${alertes} rafale${alertes > 1 ? 's' : ''} suspecte${alertes > 1 ? 's' : ''}.` : '\nAucune rafale suspecte.');
}

try {
  await analyse();
  if (SUIVRE) setInterval(() => analyse().catch((e) => console.error(e.message)), INTERVALLE);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
