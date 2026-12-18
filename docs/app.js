import { FIREBASE, APP_CHECK_KEY, AWARD, CATEGORIES } from './config.js';

/* ================= helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '#');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
  json(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }
};
const fmt = new Intl.NumberFormat('fr-FR');
const plural = (n, one, many) => `${fmt.format(n)} ${n > 1 ? many : one}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ICON = {
  next: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  prev: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  ext: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  tick: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
  lock: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
};

/* ================= data ================= */
const CATS = CATEGORIES.map((c, ci) => ({ ...c, ci, byId: new Map(c.nominees.map((n) => [n.id, n])) }));
const catById = new Map(CATS.map((c) => [c.id, c]));

const KEY_VOTES = 'fdo-votes-v2';
const KEY_ORDER = 'fdo-order-v2';

// Votes enregistrés sur ce téléphone (cache local, la vérité est sur le serveur).
const mineCache = (() => {
  const v = store.json(KEY_VOTES) || {};
  const old = store.get('fdo-vote-v1'); // ancienne version : un seul vote « agence »
  if (old && !v.agences) v.agences = old;
  const out = {};
  for (const c of CATS) if (c.byId.has(v[c.id])) out[c.id] = v[c.id];
  return out;
})();

const st = {
  mode: 'wait',  // wait | live | demo | error
  mine: { ...mineCache },
  counts: Object.fromEntries(CATS.map((c) => [c.id, Object.fromEntries(c.nominees.map((n) => [n.id, 0]))])),
  error: ''
};
const saveMine = () => store.set(KEY_VOTES, JSON.stringify(st.mine));
const total = (cid) => Object.values(st.counts[cid]).reduce((s, n) => s + n, 0);
const grand = () => CATS.reduce((s, c) => s + total(c.id), 0);
const votedCount = () => CATS.filter((c) => st.mine[c.id]).length;
const nextCat = () => CATS.find((c) => !st.mine[c.id]) || null;

// Ordre d'affichage des nommés (cartes et visages) : mélangé à chaque visite,
// pour ne favoriser aucune agence ni aucun talent.
try { localStorage.removeItem(KEY_ORDER); } catch { /* stockage indisponible */ }
const orders = Object.fromEntries(CATS.map((c) => {
  const o = c.nominees.map((n) => n.id);
  if (AWARD.shuffle) for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return [c.id, o];
}));
const listOf = (c) => orders[c.id].map((id) => c.byId.get(id));

/* ================= backend ================= */
const SHARDS = 10;
// En local (localhost), on reste en démo pour ne pas voter dans la vraie base ;
// ajoute ?prod à l'adresse pour tester en local avec Firebase.
const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]prod\b/.test(location.search);
const hasFirebase = !isLocal && !!(FIREBASE && FIREBASE.apiKey && FIREBASE.projectId);
let backend = null;
const watched = new Set();

const demoBackend = {
  async init() {
    st.mode = 'demo';
    for (const c of CATS) if (st.mine[c.id]) st.counts[c.id][st.mine[c.id]] = 1;
  },
  watch() {},
  needsLogin() { return false; },
  async vote(cid, id) {
    await new Promise((r) => setTimeout(r, 400));
    st.counts[cid][id] += 1;
    return id;
  }
};

function firebaseBackend() {
  const base = 'https://www.gstatic.com/firebasejs/10.14.1';
  let fs, db, auth, am;
  const zeros = (cid) => Object.fromEntries(catById.get(cid).nominees.map((n) => [n.id, 0]));
  return {
    async init() {
      const [appMod, authMod, fsMod, acMod] = await Promise.all([
        import(`${base}/firebase-app.js`),
        import(`${base}/firebase-auth.js`),
        import(`${base}/firebase-firestore.js`),
        APP_CHECK_KEY ? import(`${base}/firebase-app-check.js`) : null
      ]);
      fs = fsMod; am = authMod;
      const app = appMod.initializeApp(FIREBASE);
      // App Check (reCAPTCHA invisible) : seules les requêtes venant du vrai site,
      // dans un vrai navigateur, sont acceptées par Firestore. Bloque les scripts de triche.
      if (acMod) acMod.initializeAppCheck(app, { provider: new acMod.ReCaptchaEnterpriseProvider(APP_CHECK_KEY), isTokenAutoRefreshEnabled: true });
      auth = authMod.getAuth(app);
      db = fs.getFirestore(app);
      // Attendre que Firebase ait restauré la session enregistrée (sinon on ouvrirait
      // une nouvelle session anonyme qui remplacerait la connexion Google à chaque rechargement).
      await auth.authStateReady();
      if (!auth.currentUser) {
        await new Promise((resolve, reject) => {
          const off = authMod.onAuthStateChanged(auth, (u) => { if (u) { off(); resolve(); } }, reject);
          authMod.signInAnonymously(auth).catch((e) => { off(); reject(e); });
        });
      }
      await this.loadMine();
      st.mode = 'live';
    },
    // Dans quelles catégories ce compte a-t-il déjà voté ?
    async loadMine() {
      const uid = auth.currentUser.uid;
      await Promise.all(CATS.map(async (c) => {
        try {
          const d = await fs.getDoc(fs.doc(db, 'votes', c.id, 'ballots', uid));
          if (d.exists() && c.byId.has(d.data().a)) st.mine[c.id] = d.data().a;
          else delete st.mine[c.id];
        } catch { /* hors ligne : on garde le cache local */ }
      }));
      saveMine();
    },
    // Connexion Google demandée pour voter : 1 compte Google = 1 vote par catégorie.
    needsLogin() {
      return !!AWARD.googleLogin && !(auth.currentUser && auth.currentUser.providerData.some((p) => p.providerId === 'google.com'));
    },
    // À appeler directement dans le clic (sinon la fenêtre Google est bloquée).
    // Rattache Google à la session anonyme : les votes déjà faits sont conservés.
    // Si ce compte Google est déjà utilisé ailleurs, on bascule dessus : renvoie true.
    login() {
      const provider = new am.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      return am.linkWithPopup(auth.currentUser, provider).then(async () => {
        await auth.currentUser.getIdToken(true);
        return false;
      }, async (e) => {
        const cred = e && e.code === 'auth/credential-already-in-use' && am.GoogleAuthProvider.credentialFromError(e);
        if (!cred) throw e;
        await am.signInWithCredential(auth, cred);
        await this.loadMine();
        return true;
      });
    },
    // Résultats en direct d'une catégorie : somme des compteurs répartis.
    watch(cid) {
      fs.onSnapshot(fs.collection(db, 'counts', cid, 'shards'), (snap) => {
        const c = zeros(cid);
        snap.forEach((d) => { const v = d.data(); for (const k in c) c[k] += Number(v[k]) || 0; });
        st.counts[cid] = c;
        update();
      }, () => { /* lecture refusée : on garde les derniers chiffres */ });
    },
    async vote(cid, id) {
      const uid = auth.currentUser.uid;
      const s = String(Math.floor(Math.random() * SHARDS));
      const shard = fs.doc(db, 'counts', cid, 'shards', s);
      const ballot = fs.doc(db, 'votes', cid, 'ballots', uid);
      const snap = await fs.getDoc(shard);
      if (!snap.exists()) { try { await fs.setDoc(shard, zeros(cid)); } catch { /* créé entre-temps */ } }
      const batch = fs.writeBatch(db);
      batch.set(ballot, { a: id, s, t: fs.serverTimestamp() });
      batch.update(shard, { [id]: fs.increment(1) });
      try {
        await batch.commit();
        return id;
      } catch (e) {
        // Déjà voté dans cette catégorie : on récupère le vote existant.
        const d = await fs.getDoc(ballot).catch(() => null);
        if (d && d.exists()) return d.data().a;
        throw e;
      }
    }
  };
}

const ready = () => st.mode === 'live' || st.mode === 'demo';
const canVote = (cid) => AWARD.open && !st.mine[cid] && ready();
const canSee = (cid) => !!st.mine[cid] || !AWARD.open || AWARD.resultsBeforeVote;
function ensureWatch() {
  if (!ready()) return;
  for (const c of CATS) if (!watched.has(c.id)) { watched.add(c.id); backend.watch(c.id); }
}

/* ================= views ================= */
const app = $('#app');
// personnes avec photo : la photo remplit la carte et le haut de la fiche
const isShot = (n, c) => !!(c.round && n.photo);
const thumb = (n) => n.face || n.photo;
const shot = (n, lazy) => `<img class="shot" src="${esc(n.photo)}" alt=""${n.focus ? ` style="object-position:${esc(n.focus)}"` : ''}${lazy ? ' loading="lazy"' : ''} decoding="async">`;
const face = (n, c, cls) => n.photo
  ? `<span class="logo has ${c.round ? 'round' : ''} ${cls}"><img src="${esc(c.round ? thumb(n) : n.photo)}" alt="${c.round ? 'Photo de' : 'Logo'} ${esc(n.name)}" loading="lazy" decoding="async"></span>`
  : `<span class="logo ${c.round ? 'round' : ''} ${cls}" aria-hidden="true">${esc(n.name.charAt(0))}</span>`;
const segs = (count, on) => `<span class="segs" aria-hidden="true">${Array.from({ length: count }, (_, i) => `<i class="${i <= on ? 'on' : ''}"></i>`).join('')}</span>`;

// petite photo (ou logo) dans les liens précédent / suivant de la fiche, version ordinateur
const pp = (n, c) => n.photo ? `<span class="pn-pp${c.round ? ' round' : ''}" aria-hidden="true"><img src="${esc(c.round ? thumb(n) : n.photo)}" alt="" loading="lazy" decoding="async"></span>` : '';

function voteLabel(c, n) {
  if (!AWARD.open) return 'Votes clos';
  if (st.mine[c.id]) return st.mine[c.id] === n.id ? 'Ton vote est pour ' + n.name : 'Tu as déjà voté ici';
  if (st.mode === 'wait') return 'Connexion…';
  if (st.mode === 'error') return 'Vote indisponible';
  return 'Voter pour ' + n.name;
}

function viewHub() {
  const done = votedCount(), nx = nextCat();
  const cta = !AWARD.open ? { href: '#resultats', label: 'Voir les résultats' }
    : !nx ? { href: '#resultats', label: 'Voir tous les résultats' }
    : { href: `#${nx.id}`, label: done ? `Continuer : ${nx.title}` : 'Commencer le vote' };
  return `<section class="wrap intro">
    <h1 class="in" tabindex="-1">${!nx && AWARD.open ? 'Merci pour tes votes !' : 'Vote pour tes favoris'}</h1>
    <p class="in" style="--i:1">${!nx && AWARD.open ? `Tu as voté dans les ${CATS.length} catégories. Les classements bougent en direct.` : `${CATS.length} catégories, un vote par catégorie. Ça prend moins d’une minute.`}</p>
    <div class="prog in" style="--i:2">
      ${segs(CATS.length, done - 1)}
      <p>${done} / ${CATS.length} vote${done > 1 ? 's' : ''}</p>
    </div>
  </section>
  ${CATS.some((c) => canSee(c.id)) ? `<div class="wrap in" style="--i:3"><a class="resbar" href="#resultats"><span>Voir les résultats en direct</span>${ICON.next}</a></div>` : ''}
  <ol class="wrap cats">
    ${CATS.map((c, i) => {
      const m = st.mine[c.id] && c.byId.get(st.mine[c.id]);
      return `<li class="in" style="--i:${i + 3}"><a class="cat ${m ? 'is-done' : ''}" href="#${c.id}" style="--c:${esc(c.color)}">
        <span class="cat-top"><span class="cat-num">Catégorie ${i + 1}</span>${m ? `<span class="pill light">${ICON.tick} Voté</span>` : ''}</span>
        <h2>${esc(c.title)}</h2>
        <span class="faces" aria-hidden="true">${listOf(c).slice(0, c.nominees.length > 6 ? 5 : 6).map((n) => `<span style="--c:${esc(n.color)}">${n.photo ? `<img src="${esc(thumb(n))}" alt="">` : esc(n.name.charAt(0))}</span>`).join('')}${c.nominees.length > 6 ? `<span class="more">+${c.nominees.length - 5}</span>` : ''}</span>
        <span class="cat-foot"><span>${m ? `Ton vote : <b>${esc(m.name)}</b>` : `${c.nominees.length} ${esc(c.plural)} en lice`}</span>${ICON.next}</span>
      </a></li>`;
    }).join('')}
  </ol>
  <div class="wrap dock">
    <a class="btn solid big" href="${cta.href}">${esc(cta.label)} ${ICON.next}</a>
  </div>`;
}

function viewCategory(c) {
  const list = listOf(c), n = list.length, m = st.mine[c.id] && c.byId.get(st.mine[c.id]);
  return `<section class="wrap intro">
    <div class="backrow"><a class="back" href="#">${ICON.prev} Catégories</a>${CATS.some((x) => canSee(x.id)) ? `<a class="toplink" href="#resultats">Résultats ${ICON.next}</a>` : ''}</div>
    <p class="step in">Catégorie ${c.ci + 1} sur ${CATS.length}</p>
    <h1 class="in" style="--i:1" tabindex="-1">${esc(c.title)}</h1>
    <p class="in" style="--i:2">${esc(c.lead)} Swipe pour découvrir les ${n} ${esc(c.plural)}, puis vote.</p>
  </section>
  ${m ? `<div class="wrap voted in" style="--i:3"><a href="#resultats/${c.id}"><span>Tu as voté pour <b>${esc(m.name)}</b></span><span class="go">Résultats ${ICON.next}</span></a></div>` : ''}
  <section class="carousel" aria-roledescription="carrousel" aria-label="${esc(cap(c.plural))} nommés">
    <div class="rail" id="rail" tabindex="0" aria-label="Faire défiler les ${esc(c.plural)}">
      ${list.map((x, i) => `<article class="card in${isShot(x, c) ? ' photo' : ''}" style="--c:${esc(x.color)};--i:${i + 3}" role="group" aria-roledescription="diapositive" aria-label="${i + 1} sur ${n} : ${esc(x.name)}">
        ${segs(n, i)}
        <span class="card-top"><span class="num">${esc(c.label)} ${i + 1} sur ${n}</span>${x.agency ? `<span class="agpill">${esc(x.agency)}</span>` : ''}</span>
        ${isShot(x, c) ? shot(x, i > 1) : face(x, c, '')}
        <h2 class="fit">${esc(x.name)}</h2>
        <p class="tag">${esc(x.tag)}</p>
        <a class="btn light" href="#${c.id}/${esc(x.id)}">Découvrir<span class="sr"> ${esc(x.name)}</span> ${ICON.next}</a>
      </article>`).join('')}
    </div>
    <div class="wrap ctrl">
      <div class="dots" id="dots">${list.map((x, i) => `<button type="button" data-to="${i}" aria-label="Aller à ${esc(x.name)}" aria-current="${i === 0}"><i></i></button>`).join('')}</div>
      <div class="arrows">
        <button type="button" class="iconbtn" id="prev" aria-controls="rail" aria-label="Précédent">${ICON.prev}</button>
        <button type="button" class="iconbtn fill" id="next" aria-controls="rail" aria-label="Suivant">${ICON.next}</button>
      </div>
    </div>
  </section>
  <p class="wrap note">${AWARD.open ? 'Un seul vote dans cette catégorie. Les résultats s’affichent juste après.' : esc(AWARD.closedMessage)}</p>`;
}

function viewNominee(c, x) {
  const list = listOf(c), i = list.indexOf(x), n = list.length;
  const p = list[(i - 1 + n) % n], nx = list[(i + 1) % n];
  return `<div class="nom"><div class="hero${isShot(x, c) ? ' photo' : ''}" style="--c:${esc(x.color)}">
    ${isShot(x, c) ? shot(x, false) : ''}
    <div class="hero-in">
      ${segs(n, i)}
      <div class="bar"><a class="iconbtn" href="#${c.id}" aria-label="Retour : ${esc(c.title)}">${ICON.prev}</a><span class="count">${i + 1} / ${n}</span></div>
      ${isShot(x, c) ? '' : face(x, c, 'in')}
      <h1 class="in fit" style="--i:1" tabindex="-1">${esc(x.name)}</h1>
    </div>
  </div>
  <div class="sheet-page" style="--ac:${esc(x.color)}">
    <div class="wrap">
      <p class="kicker in" style="--i:2">${esc(c.title)}${x.agency ? ` · ${esc(x.agency)}` : ''}</p>
      <p class="tag in" style="--i:2">${esc(x.tag)}</p>
      <p class="desc in" style="--i:3">${esc(x.desc)}</p>
      ${x.stats && x.stats.length ? `<ul class="chips in" style="--i:4" aria-label="Chiffres clés">${x.stats.map((s) => `<li><b>${esc(s[0])}</b> ${esc(s[1])}</li>`).join('')}</ul>` : ''}
      ${c.linkLabel && x.url ? `<a class="btn ghost site" href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener noreferrer">${esc(c.linkLabel)} ${ICON.ext}<span class="sr">(s’ouvre dans un nouvel onglet)</span></a>` : ''}
      <nav class="pn" aria-label="Autres ${esc(c.plural)}"><a href="#${c.id}/${esc(p.id)}">${ICON.prev}${pp(p, c)}<span class="pn-t"><small>Précédent</small><b>${esc(p.name)}</b></span></a><a class="pn-nx" href="#${c.id}/${esc(nx.id)}"><span class="pn-t"><small>Suivant</small><b>${esc(nx.name)}</b></span>${pp(nx, c)}${ICON.next}</a></nav>
      <div class="dock">
        <button type="button" class="btn solid big" data-vote="${esc(x.id)}" data-cat="${c.id}">${esc(voteLabel(c, x))}</button>
        <p class="hint" data-hint></p>
      </div>
    </div>
  </div></div>`;
}

function tabs(active) {
  return `<nav class="tabs" aria-label="Catégories">${CATS.map((c) => `<a href="#resultats/${c.id}" ${c.id === active.id ? 'aria-current="page"' : ''}>${canSee(c.id) ? '' : ICON.lock}<span>${esc(cap(c.plural))}</span></a>`).join('')}</nav>`;
}

function viewResults(c, fresh) {
  const list = listOf(c), nx = nextCat();
  const left = CATS.length - votedCount();
  let after;
  if (!AWARD.open) after = '';
  else if (nx) after = `<div class="dock next-dock"><a class="btn solid big" href="#${nx.id}" style="--c:${esc(nx.color)}"><span class="nx-lab">Catégorie suivante</span><span class="nx-t">${esc(nx.title)} ${ICON.next}</span></a><p class="hint">${left} catégorie${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''}</p></div>`;
  else after = `<div class="next done"><p><b>Tu as voté dans les ${CATS.length} catégories.</b> Merci ! Les classements continuent de bouger en direct.</p></div>`;
  return `<section class="wrap rhead">
    <div class="backrow"><a class="back" href="#">${ICON.prev} Accueil</a><span class="grand" data-grand-l title="Votes au total"><span class="live" aria-hidden="true"></span><b data-grand>${fmt.format(grand())}</b></span></div>
    <h1 class="in" tabindex="-1">${AWARD.open ? 'Résultats en direct' : 'Résultats'}</h1>
    ${tabs(c)}
    ${fresh ? `<p class="thanks in" style="--i:1">${ICON.tick}<span>Vote enregistré pour <b>${esc(c.byId.get(st.mine[c.id]).name)}</b></span></p>` : ''}
    <div class="rsub in" style="--i:1"><h2>${esc(c.title)}</h2><p data-total>${plural(total(c.id), 'vote', 'votes')}</p></div>
  </section>
  <div class="wrap">
    <ol class="poll" id="poll" data-cat="${c.id}" aria-label="Classement : ${esc(c.title)}">
      ${list.map((x, i) => `<li data-row="${esc(x.id)}" class="in" style="--c:${esc(x.color)};--i:${i + 2}">
        <div class="row"><span class="rk" data-rk aria-hidden="true"></span><span class="nm"><span class="sr" data-sr></span>${esc(x.name)}${x.agency ? `<small class="ag">${esc(x.agency)}</small>` : ''}<span data-badges></span></span><span class="pc" data-pct aria-hidden="true">0 %</span></div>
        <div class="bar" aria-hidden="true"><i data-bar></i></div>
        <p class="ct" data-ct></p>
      </li>`).join('')}
    </ol>
    ${after}
    <p class="note" style="padding-top:1rem">${AWARD.open ? 'Le classement se met à jour tout seul à chaque nouveau vote.' : esc(AWARD.closedMessage)} Glisse à gauche ou à droite pour changer de catégorie.</p>
  </div>`;
}

function viewLocked(c) {
  return `<section class="wrap rhead">
    <div class="backrow"><a class="back" href="#">${ICON.prev} Accueil</a><span class="grand" data-grand-l title="Votes au total"><span class="live" aria-hidden="true"></span><b data-grand>${fmt.format(grand())}</b></span></div>
    <h1 tabindex="-1">Résultats</h1>
    ${tabs(c)}
    <div class="rsub"><h2>${esc(c.title)}</h2></div>
    <div class="lock"><p>${ICON.lock} Vote dans cette catégorie pour voir son classement en direct.</p></div>
    <div class="racts"><a class="btn solid big" href="#${c.id}">Voter : ${esc(c.title)} ${ICON.next}</a></div>
  </section>`;
}

/* ================= router ================= */
let freshCat = null;
function route() {
  const [a, b] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (a === 'resultats') {
    const c = catById.get(b) || CATS.find((x) => canSee(x.id)) || CATS[0];
    return { v: canSee(c.id) ? 'results' : 'locked', c };
  }
  const c = catById.get(a);
  if (!c) return { v: 'hub' };
  const x = b && c.byId.get(b);
  return x ? { v: 'nominee', c, x } : { v: 'category', c };
}

let firstRender = true;
let swipeDir = 0; // 1 = vers la catégorie suivante, -1 = précédente (glissement dans les résultats)
const lastCard = {};
function render(keepFocus = false) {
  const r = route();
  const swap = () => {
    const fresh = r.v === 'results' && freshCat === r.c.id;
    freshCat = null;
    app.innerHTML = r.v === 'hub' ? viewHub()
      : r.v === 'category' ? viewCategory(r.c)
      : r.v === 'nominee' ? viewNominee(r.c, r.x)
      : r.v === 'results' ? viewResults(r.c, fresh) : viewLocked(r.c);
    app.dataset.v = r.v;
    document.title = ({
      hub: '', category: r.c && r.c.title + ' · ', nominee: r.x && r.x.name + ' · ',
      results: 'Résultats · ', locked: 'Résultats · '
    }[r.v] || '') + AWARD.name;
    fitAll();
    if (r.v === 'category') setupRail(r.c);
    update(true);
    if (!keepFocus) {
      window.scrollTo(0, 0);
      if (!firstRender) { const h = $('h1', app); if (h) h.focus({ preventScroll: true }); }
    }
    firstRender = false;
  };
  const sd = swipeDir; swipeDir = 0;
  if (document.startViewTransition && !reduced() && !firstRender && !keepFocus && !sd) document.startViewTransition(swap);
  else swap();
  if (sd && !reduced()) {
    app.dataset.slide = sd > 0 ? 'l' : 'r';
    clearTimeout(render.t); render.t = setTimeout(() => { delete app.dataset.slide; }, 450);
  }
}

/* ================= fit text ================= */
// Réduit la taille des noms trop longs pour qu'ils tiennent sur une ligne.
function fitAll() {
  $$('.fit', app).forEach((el) => {
    el.style.fontSize = ''; el.style.whiteSpace = ''; el.style.overflowWrap = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && size > 18) { size -= 1; el.style.fontSize = size + 'px'; }
    if (el.scrollWidth > el.clientWidth + 1) { el.style.whiteSpace = 'normal'; el.style.overflowWrap = 'anywhere'; }
  });
}
let fitT = 0;
addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitAll, 150); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);

/* ================= carousel ================= */
function setupRail(c) {
  const rail = $('#rail'); if (!rail) return;
  const cards = $$('.card', rail);
  const dots = $$('#dots button');
  const pad = () => parseFloat(getComputedStyle(rail).scrollPaddingLeft || 0) || 0;
  let cur = -1;
  const go = (i) => {
    i = Math.max(0, Math.min(cards.length - 1, i));
    rail.scrollTo({ left: cards[i].offsetLeft - pad(), behavior: reduced() ? 'auto' : 'smooth' });
  };
  const sync = () => {
    let best = 0, dist = Infinity;
    cards.forEach((el, i) => { const d = Math.abs(el.offsetLeft - pad() - rail.scrollLeft); if (d < dist) { dist = d; best = i; } });
    if (best === cur) return;
    cur = best; lastCard[c.id] = best;
    cards.forEach((el, i) => el.classList.toggle('dim', i !== best));
    dots.forEach((d, i) => d.setAttribute('aria-current', String(i === best)));
    $('#prev').disabled = best === 0;
    $('#next').disabled = best === cards.length - 1;
  };
  let raf = 0;
  rail.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); }, { passive: true });
  $('#prev').addEventListener('click', () => go(cur - 1));
  $('#next').addEventListener('click', () => go(cur + 1));
  dots.forEach((d) => d.addEventListener('click', () => go(+d.dataset.to)));
  rail.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  });
  // Revenir sur la dernière carte vue en revenant d'une fiche.
  if (lastCard[c.id]) rail.scrollLeft = cards[lastCard[c.id]].offsetLeft - pad();
  sync();
}

/* ================= live update ================= */
const prevVal = new WeakMap();
function tween(el, to, suffix) {
  const from = prevVal.get(el) ?? 0; prevVal.set(el, to);
  if (reduced() || from === to) { el.textContent = fmt.format(to) + suffix; return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 700);
    el.textContent = fmt.format(Math.round(from + (to - from) * (1 - (1 - k) ** 3))) + suffix;
    if (k < 1 && prevVal.get(el) === to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function update(first = false) {
  ensureWatch();

  const bn = $('#banner');
  const msg = st.mode === 'error' ? st.error : !AWARD.open ? AWARD.closedMessage : '';
  bn.hidden = !msg;
  if (msg) bn.innerHTML = `<span>${esc(msg)}</span>`;

  $$('[data-vote]').forEach((b) => {
    const c = catById.get(b.dataset.cat), x = c.byId.get(b.dataset.vote);
    b.textContent = voteLabel(c, x);
    b.disabled = !canVote(c.id);
    b.classList.toggle('done', st.mine[c.id] === x.id);
    const hint = b.parentElement.querySelector('[data-hint]');
    if (!hint) return;
    if (st.mine[c.id]) hint.innerHTML = `<a href="#resultats/${c.id}">Voir les résultats de la catégorie</a>`;
    else hint.textContent = canVote(c.id) ? 'Un seul vote dans cette catégorie, définitif.' : '';
  });

  const g = grand();
  $$('[data-grand]').forEach((e) => tween(e, g, ''));
  $$('[data-grand-l]').forEach((e) => { e.setAttribute('aria-label', `${fmt.format(g)} ${g > 1 ? 'votes' : 'vote'} au total`); });
  const poll = $('#poll');
  if (!poll) return;
  const c = catById.get(poll.dataset.cat), counts = st.counts[c.id], tot = total(c.id);
  $$('[data-total]').forEach((e) => { e.textContent = plural(tot, 'vote', 'votes'); });
  const list = listOf(c);
  const sorted = list.slice().sort((x, y) => counts[y.id] - counts[x.id] || list.indexOf(x) - list.indexOf(y));
  const before = new Map($$('li', poll).map((li) => [li, li.getBoundingClientRect().top]));
  sorted.forEach((x, k) => {
    const li = poll.querySelector(`[data-row="${CSS.escape(x.id)}"]`);
    const n = counts[x.id], p = tot ? Math.round((n / tot) * 100) : 0;
    if (poll.children[k] !== li) poll.insertBefore(li, poll.children[k] || null); // ne déplace que si le rang change
    li.classList.toggle('mine', st.mine[c.id] === x.id);
    $('[data-rk]', li).textContent = k + 1;
    tween($('[data-pct]', li), p, ' %');
    const bar = $('[data-bar]', li), w = tot ? (n / tot) * 100 : 0;
    if (first) requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = w + '%'; }));
    else bar.style.width = w + '%';
    $('[data-ct]', li).textContent = plural(n, 'vote', 'votes');
    $('[data-sr]', li).textContent = `${k + 1}${k ? 'e' : 're'} place, ${p} %, `;
    const badges = [];
    if (k === 0 && n > 0) badges.push('<span class="pill">En tête</span>');
    if (st.mine[c.id] === x.id) badges.push(`<span class="pill">${ICON.tick} Ton vote</span>`);
    $('[data-badges]', li).innerHTML = badges.join('');
  });
  if (!first && !reduced()) {
    $$('li', poll).forEach((li) => {
      const d = before.get(li) - li.getBoundingClientRect().top;
      if (d) li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }
}

/* ================= vote flow ================= */
const dlg = $('#confirm');
const okBtn = $('#c-ok');
const errEl = $('#c-err');
let pending = null, lastFocus = null;

function openConfirm(cid, id) {
  if (!canVote(cid)) return;
  const c = catById.get(cid), x = c && c.byId.get(id); if (!x) return;
  pending = { cid, id }; lastFocus = document.activeElement;
  $('#c-kicker').textContent = `${c.title} · confirmer ton vote`;
  $('#c-title').textContent = x.name;
  errEl.hidden = true;
  const login = backend && backend.needsLogin();
  $('#c-desc').textContent = login
    ? 'Un seul vote dans cette catégorie, définitif. Connecte-toi avec Google pour valider : ça évite les votes en double, ton nom n’est jamais affiché.'
    : 'Un seul vote dans cette catégorie. Ce choix est définitif.';
  okBtn.disabled = false; okBtn.textContent = login ? 'Continuer avec Google' : 'Confirmer';
  if (typeof dlg.showModal === 'function') dlg.showModal();
  else { dlg.setAttribute('open', ''); dlg.classList.add('fallback'); }
  okBtn.focus();
}
function closeConfirm() {
  if (dlg.open && typeof dlg.close === 'function') dlg.close();
  dlg.removeAttribute('open'); dlg.classList.remove('fallback');
}
dlg.addEventListener('close', () => { if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); });
dlg.addEventListener('click', (e) => { if (e.target === dlg && !okBtn.disabled) closeConfirm(); });
$('#c-cancel').addEventListener('click', (e) => { e.preventDefault(); closeConfirm(); });
dlg.addEventListener('cancel', (e) => { if (okBtn.disabled) e.preventDefault(); });

okBtn.addEventListener('click', async () => {
  if (!pending || okBtn.disabled) return;
  const { cid, id } = pending;
  okBtn.disabled = true; errEl.hidden = true;
  if (backend.needsLogin()) {
    okBtn.textContent = 'Connexion…';
    try {
      const switched = await backend.login(); // appelé tout de suite : la fenêtre Google s'ouvre dans le clic
      if (switched && st.mine[cid]) { // ce compte Google avait déjà voté ici
        closeConfirm();
        showToast('Ce compte Google a déjà voté dans cette catégorie.');
        freshCat = null;
        const target = `#resultats/${cid}`;
        if (location.hash === target) render(true); else location.hash = target;
        return;
      }
    } catch (e) {
      okBtn.disabled = false; okBtn.textContent = 'Continuer avec Google';
      const code = e && e.code;
      errEl.textContent = code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' ? 'Connexion Google annulée. Réessaie pour valider ton vote.'
        : code === 'auth/popup-blocked' ? 'La fenêtre de connexion a été bloquée. Autorise les pop-ups puis réessaie.'
        : 'La connexion Google n’a pas abouti. Réessaie dans un instant.';
      errEl.hidden = false;
      return;
    }
  }
  okBtn.textContent = 'Envoi…';
  try {
    const voted = await backend.vote(cid, id);
    st.mine[cid] = voted; saveMine();
    closeConfirm();
    const x = catById.get(cid).byId.get(voted);
    const nx = nextCat();
    announce(`Vote enregistré pour ${x.name}. Voici les résultats en direct.${nx ? ` Catégorie suivante : ${nx.title}.` : ' Tu as voté dans toutes les catégories, merci !'}`);
    burst(x.color);
    freshCat = cid;
    const target = `#resultats/${cid}`;
    if (location.hash === target) render(); else location.hash = target;
  } catch (e) {
    okBtn.disabled = false; okBtn.textContent = 'Réessayer';
    errEl.textContent = navigator.onLine === false
      ? 'Pas de connexion internet. Vérifie ton réseau puis réessaie.'
      : 'Le vote n’a pas pu être enregistré. Réessaie dans un instant.';
    errEl.hidden = false;
  }
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-vote]');
  if (b) return openConfirm(b.dataset.cat, b.dataset.vote);
  // toute la carte du carrousel ouvre la fiche, comme le bouton « Découvrir »
  const card = e.target.closest('.card');
  if (card && !e.target.closest('a, button') && !getSelection().toString()) {
    const link = card.querySelector('a.btn');
    if (link) link.click();
  }
});

/* ================= feedback ================= */
let toastT = 0;
function showToast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 4500); }
function announce(t) { const l = $('#live'); l.textContent = ''; setTimeout(() => { l.textContent = t; }, 50); }
function burst(color) {
  if (reduced()) return;
  const cv = $('#fx'), ctx = cv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = (cv.width = innerWidth * dpr), H = (cv.height = innerHeight * dpr);
  const cols = [color, ...CATS.map((c) => c.color), '#ffd400'];
  const ps = Array.from({ length: 130 }, () => ({
    x: W / 2, y: H * 0.6, vx: (Math.random() - 0.5) * W * 0.028, vy: -(Math.random() * H * 0.022 + H * 0.01),
    r: (Math.random() * 6 + 5) * dpr, c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6, s: Math.random() * 0.3 - 0.15
  }));
  const t0 = performance.now();
  const frame = (t) => {
    const k = (t - t0) / 1600;
    ctx.clearRect(0, 0, W, H);
    ps.forEach((p) => {
      p.vy += H * 0.0009; p.x += p.vx; p.y += p.vy; p.vx *= 0.985; p.a += p.s;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
    });
    if (k < 1) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(frame);
}

/* ================= boot ================= */
addEventListener('hashchange', () => { if (dlg.open) closeConfirm(); render(); });
// L'animation d'entrée ne joue qu'une fois : sans ça, une ligne déplacée (mise à jour en direct) la rejouerait.
app.addEventListener('animationend', (e) => { if (e.animationName === 'in') e.target.classList.remove('in'); });

/* ================= résultats : glisser pour changer de catégorie ================= */
(() => {
  const PARTS = '.rsub, .thanks, .lock, .racts, #poll, .next-dock, .next, .note';
  let x0 = 0, y0 = 0, dx = 0, mode = null, parts = [];
  const on = () => /^(results|locked)$/.test(app.dataset.v);
  const neighbor = (d) => CATS[CATS.indexOf(route().c) + d];
  const move = (x, anim) => parts.forEach((el) => {
    el.style.transition = anim ? 'transform .25s var(--ease), opacity .25s' : 'none';
    el.style.transform = x ? `translateX(${x}px)` : '';
    el.style.opacity = x ? String(Math.max(0.4, 1 - Math.abs(x) / innerWidth)) : '';
  });
  app.addEventListener('touchstart', (e) => {
    mode = null; dx = 0;
    if (!on() || e.touches.length > 1 || e.target.closest('.tabs')) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; mode = 'wait';
  }, { passive: true });
  app.addEventListener('touchmove', (e) => {
    if (!mode || mode === 'v' || e.touches.length > 1) return;
    const t = e.touches[0]; dx = t.clientX - x0; const dy = t.clientY - y0;
    if (mode === 'wait') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      mode = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'h' : 'v';
      if (mode === 'v') return;
      parts = $$(PARTS, app);
    }
    move(dx * (neighbor(dx < 0 ? 1 : -1) ? 0.6 : 0.15), false); // résistance au bout de la liste
  }, { passive: true });
  const end = () => {
    if (mode !== 'h') { mode = null; return; }
    mode = null;
    const n = Math.abs(dx) > Math.min(80, innerWidth * 0.2) && neighbor(dx < 0 ? 1 : -1);
    if (n) { swipeDir = dx < 0 ? 1 : -1; parts.forEach((el) => { el.style.transition = 'none'; }); location.hash = '#resultats/' + n.id; }
    else move(0, true);
    parts = [];
  };
  app.addEventListener('touchend', end);
  app.addEventListener('touchcancel', end);
})();
render();

(async () => {
  backend = hasFirebase ? firebaseBackend() : demoBackend;
  const before = JSON.stringify(st.mine);
  try {
    await Promise.race([
      backend.init(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000))
    ]);
  } catch (e) {
    console.error(e);
    st.mode = 'error';
    st.error = 'Connexion au vote impossible pour le moment. Vérifie ton réseau et recharge la page.';
  }
  // Si les votes connus ont changé (autre appareil, cache vidé…), on redessine sans voler le focus.
  if (JSON.stringify(st.mine) !== before || route().v === 'locked') render(true);
  else update(true);
})();
