import { FIREBASE, AWARD, AGENCIES } from './config.js';

/* ================= helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '#');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } }
};
const fmt = new Intl.NumberFormat('fr-FR');
const plural = (n, one, many) => `${fmt.format(n)} ${n > 1 ? many : one}`;
const ICON = {
  next: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  prev: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  ext: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  tick: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>'
};

/* ================= state ================= */
const KEY_VOTE = 'fdo-vote-v1';
const KEY_ORDER = 'fdo-order-v1';
const byId = new Map(AGENCIES.map((a) => [a.id, a]));
const st = {
  mode: 'wait',          // wait | live | demo | error
  mine: byId.has(store.get(KEY_VOTE)) ? store.get(KEY_VOTE) : null,
  counts: Object.fromEntries(AGENCIES.map((a) => [a.id, 0])),
  total: 0,
  error: ''
};

// Ordre d'affichage : mélangé une fois par visiteur, puis stable.
const order = (() => {
  const ids = AGENCIES.map((a) => a.id);
  if (!AWARD.shuffle) return ids;
  const saved = (store.get(KEY_ORDER) || '').split(',');
  if (saved.length === ids.length && ids.every((id) => saved.includes(id))) return saved;
  const o = ids.slice();
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  store.set(KEY_ORDER, o.join(','));
  return o;
})();
const list = order.map((id) => byId.get(id));
const pos = (a) => list.indexOf(a) + 1;

/* ================= backend ================= */
const SHARDS = 10;
const hasFirebase = !!(FIREBASE && FIREBASE.apiKey && FIREBASE.projectId);
let backend = null;

const demoBackend = {
  async init() {
    st.mode = 'demo';
    if (st.mine) st.counts[st.mine] = 1;
    recount();
  },
  async vote(id) {
    await new Promise((r) => setTimeout(r, 400));
    st.counts[id] = (st.counts[id] || 0) + 1;
    return id;
  }
};

function firebaseBackend() {
  const V = '10.14.1';
  const base = `https://www.gstatic.com/firebasejs/${V}`;
  let fs, db, auth;
  const zeros = () => Object.fromEntries(AGENCIES.map((a) => [a.id, 0]));
  return {
    async init() {
      const [appMod, authMod, fsMod] = await Promise.all([
        import(`${base}/firebase-app.js`),
        import(`${base}/firebase-auth.js`),
        import(`${base}/firebase-firestore.js`)
      ]);
      fs = fsMod;
      const app = appMod.initializeApp(FIREBASE);
      auth = authMod.getAuth(app);
      db = fs.getFirestore(app);
      if (!auth.currentUser) {
        await new Promise((resolve, reject) => {
          const off = authMod.onAuthStateChanged(auth, (u) => { if (u) { off(); resolve(); } }, reject);
          authMod.signInAnonymously(auth).catch((e) => { off(); reject(e); });
        });
      }
      // Résultats en direct : somme des compteurs répartis.
      fs.onSnapshot(fs.collection(db, 'counts'), (snap) => {
        const c = zeros();
        snap.forEach((d) => { const v = d.data(); for (const k in c) c[k] += Number(v[k]) || 0; });
        st.counts = c;
        recount(); update();
      }, () => { /* lecture refusée : on garde les derniers chiffres */ });
      // A-t-on déjà voté avec ce téléphone ?
      try {
        const mine = await fs.getDoc(fs.doc(db, 'votes', auth.currentUser.uid));
        if (mine.exists() && byId.has(mine.data().a)) { st.mine = mine.data().a; store.set(KEY_VOTE, st.mine); }
        else if (st.mine) { st.mine = null; }
      } catch { /* hors ligne : on garde le cache local */ }
      st.mode = 'live';
    },
    async vote(id) {
      const uid = auth.currentUser.uid;
      const s = String(Math.floor(Math.random() * SHARDS));
      const shard = fs.doc(db, 'counts', s);
      const snap = await fs.getDoc(shard);
      if (!snap.exists()) { try { await fs.setDoc(shard, zeros()); } catch { /* créé entre-temps */ } }
      const batch = fs.writeBatch(db);
      batch.set(fs.doc(db, 'votes', uid), { a: id, s, t: fs.serverTimestamp() });
      batch.update(shard, { [id]: fs.increment(1) });
      try {
        await batch.commit();
        return id;
      } catch (e) {
        // Déjà voté (règles Firestore) : on récupère le vote existant.
        const mine = await fs.getDoc(fs.doc(db, 'votes', uid)).catch(() => null);
        if (mine && mine.exists()) return mine.data().a;
        throw e;
      }
    }
  };
}

function recount() { st.total = AGENCIES.reduce((s, a) => s + (st.counts[a.id] || 0), 0); }
const canVote = () => AWARD.open && !st.mine && (st.mode === 'live' || st.mode === 'demo');
const canSeeResults = () => !!st.mine || !AWARD.open || AWARD.resultsBeforeVote;

/* ================= views ================= */
const app = $('#app');
const logo = (a, cls = '') => a.logo
  ? `<span class="logo has ${cls}"><img src="${esc(a.logo)}" alt="Logo ${esc(a.name)}" loading="lazy" decoding="async"></span>`
  : `<span class="logo ${cls}" aria-hidden="true">${esc(a.name.charAt(0))}</span>`;
const segs = (n) => `<span class="segs" aria-hidden="true">${list.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;

function voteLabel(a) {
  if (!AWARD.open) return 'Votes clos';
  if (st.mine) return st.mine === a.id ? 'Ton vote est pour ' + a.name : 'Tu as déjà voté';
  if (st.mode === 'wait') return 'Connexion…';
  if (st.mode === 'error') return 'Vote indisponible';
  return 'Voter pour ' + a.name;
}

function viewHome() {
  const n = list.length;
  const mineA = byId.get(st.mine);
  return `<section class="wrap intro">
    <h1 class="in" tabindex="-1">${n} agences en lice</h1>
    <p class="in" style="--i:1">${esc(AWARD.category)}. Swipe pour les découvrir, puis vote pour ta préférée. Un seul vote par personne.</p>
  </section>
  ${mineA ? `<div class="wrap voted in" style="--i:2"><a href="#resultats"><span>Tu as voté pour <b>${esc(mineA.name)}</b></span><span class="go">Résultats ${ICON.next}</span></a></div>` : ''}
  <section class="carousel" aria-roledescription="carrousel" aria-label="Les agences nommées">
    <div class="rail" id="rail" tabindex="0" aria-label="Faire défiler les agences">
      ${list.map((a, i) => `<article class="card in" style="--c:${esc(a.color)};--i:${i + 2}" role="group" aria-roledescription="diapositive" aria-label="${i + 1} sur ${n} : ${esc(a.name)}" data-i="${i}">
        ${segs(i)}
        <span class="num">Agence ${i + 1} sur ${n}</span>
        ${logo(a)}
        <h2 class="fit">${esc(a.name)}</h2>
        <p class="tag">${esc(a.tag)}</p>
        <a class="btn light" href="#${esc(a.id)}">Découvrir ${esc(a.name)} ${ICON.next}</a>
      </article>`).join('')}
    </div>
    <div class="wrap ctrl">
      <div class="dots" id="dots">${list.map((a, i) => `<button type="button" data-to="${i}" aria-label="Aller à ${esc(a.name)}" aria-current="${i === 0}"><i></i></button>`).join('')}</div>
      <div class="arrows">
        <button type="button" class="iconbtn" id="prev" aria-controls="rail" aria-label="Agence précédente">${ICON.prev}</button>
        <button type="button" class="iconbtn fill" id="next" aria-controls="rail" aria-label="Agence suivante">${ICON.next}</button>
      </div>
    </div>
  </section>
  <p class="wrap note">${AWARD.open ? 'Les résultats s’affichent en direct après ton vote.' : esc(AWARD.closedMessage)}</p>`;
}

function viewAgency(a) {
  const i = list.indexOf(a), n = list.length;
  const p = list[(i - 1 + n) % n], nx = list[(i + 1) % n];
  return `<div class="hero" style="--c:${esc(a.color)}">
    <div class="hero-in">
      ${segs(i)}
      <div class="bar"><a class="iconbtn" href="#" aria-label="Retour aux agences">${ICON.prev}</a><span class="count">${i + 1} / ${n}</span></div>
      ${logo(a, 'in')}
      <h1 class="in fit" style="--i:1" tabindex="-1">${esc(a.name)}</h1>
    </div>
  </div>
  <div class="sheet-page" style="--ac:${esc(a.color)}">
    <div class="wrap">
      <p class="tag in" style="--i:2">${esc(a.tag)}</p>
      <p class="desc in" style="--i:3">${esc(a.desc)}</p>
      ${a.stats && a.stats.length ? `<ul class="chips in" style="--i:4" aria-label="Chiffres clés">${a.stats.map((s) => `<li><b>${esc(s[0])}</b> ${esc(s[1])}</li>`).join('')}</ul>` : ''}
      <a class="btn ghost site" href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">Visiter le site ${ICON.ext}<span class="sr">(s’ouvre dans un nouvel onglet)</span></a>
      <nav class="pn" aria-label="Autres agences"><a href="#${esc(p.id)}">${ICON.prev} ${esc(p.name)}</a><a href="#${esc(nx.id)}">${esc(nx.name)} ${ICON.next}</a></nav>
      <div class="dock">
        <button type="button" class="btn solid big" data-vote="${esc(a.id)}">${esc(voteLabel(a))}</button>
        <p class="hint" data-hint></p>
      </div>
    </div>
  </div>`;
}

function viewResults() {
  return `<section class="wrap rhead">
    <h1 class="in" tabindex="-1">${AWARD.open ? 'Résultats en direct' : 'Résultats'}</h1>
    <p class="in" style="--i:1"><b data-total>${plural(st.total, 'vote', 'votes')}</b>${st.mine ? ' · merci pour ton vote' : ''}</p>
  </section>
  <div class="wrap">
    <ol class="poll" id="poll" aria-label="Classement">
      ${list.map((a, i) => `<li data-row="${esc(a.id)}" class="in" style="--c:${esc(a.color)};--i:${i + 2}">
        <div class="row"><span class="rk" data-rk aria-hidden="true"></span><span class="nm"><span class="sr" data-sr></span>${esc(a.name)}<span data-badges></span></span><span class="pc" data-pct aria-hidden="true">0 %</span></div>
        <div class="bar" aria-hidden="true"><i data-bar></i></div>
        <p class="ct" data-ct></p>
      </li>`).join('')}
    </ol>
    <div class="racts">
      <a class="btn ghost" href="#">Revoir les agences</a>
    </div>
    <p class="note" style="padding-top:1rem">${AWARD.open ? 'Le classement se met à jour tout seul à chaque nouveau vote.' : esc(AWARD.closedMessage)}</p>
  </div>`;
}

function viewLocked() {
  return `<section class="wrap rhead"><h1 tabindex="-1">Résultats</h1>
    <div class="lock"><p>Les résultats s’affichent dès que tu as voté.</p></div>
    <div class="racts"><a class="btn solid" href="#">Voir les agences</a></div></section>`;
}

/* ================= router ================= */
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === 'resultats') return { v: canSeeResults() ? 'results' : 'locked' };
  const a = byId.get(h);
  return a ? { v: 'agency', a } : { v: 'home' };
}

let firstRender = true;
let lastHome = 0;
function render() {
  const r = route();
  const swap = () => {
    app.innerHTML = r.v === 'home' ? viewHome() : r.v === 'agency' ? viewAgency(r.a) : r.v === 'results' ? viewResults() : viewLocked();
    app.dataset.v = r.v;
    document.title = (r.v === 'agency' ? r.a.name + ' · ' : r.v === 'results' ? 'Résultats · ' : '') + AWARD.name;
    fitAll();
    if (r.v === 'home') setupRail();
    update(true);
    window.scrollTo(0, 0);
    if (!firstRender) { const h = $('h1', app); if (h) h.focus({ preventScroll: true }); }
    firstRender = false;
  };
  if (document.startViewTransition && !reduced() && !firstRender) document.startViewTransition(swap);
  else swap();
}

/* ================= fit text ================= */
// Réduit la taille des noms trop longs pour qu'ils tiennent sur une ligne.
function fitAll() {
  $$('.fit', app).forEach((el) => {
    el.style.fontSize = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    const min = 18;
    while (el.scrollWidth > el.clientWidth + 1 && size > min) { size -= 1; el.style.fontSize = size + 'px'; }
    if (el.scrollWidth > el.clientWidth + 1) { el.style.whiteSpace = 'normal'; el.style.overflowWrap = 'anywhere'; }
  });
}
let fitT = 0;
addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitAll, 150); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);

/* ================= carousel ================= */
function setupRail() {
  const rail = $('#rail'); if (!rail) return;
  const cards = $$('.card', rail);
  const dots = $$('#dots button');
  let cur = -1;
  const go = (i) => {
    i = Math.max(0, Math.min(cards.length - 1, i));
    const left = cards[i].offsetLeft - parseFloat(getComputedStyle(rail).scrollPaddingLeft || 0);
    rail.scrollTo({ left, behavior: reduced() ? 'auto' : 'smooth' });
  };
  const sync = () => {
    const pad = parseFloat(getComputedStyle(rail).scrollPaddingLeft || 0);
    let best = 0, dist = Infinity;
    cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft - pad - rail.scrollLeft); if (d < dist) { dist = d; best = i; } });
    if (best === cur) return;
    cur = best; lastHome = best;
    cards.forEach((c, i) => c.classList.toggle('dim', i !== best));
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
  // Revenir sur la dernière carte vue quand on revient d'une page agence.
  if (lastHome) rail.scrollLeft = cards[lastHome].offsetLeft - parseFloat(getComputedStyle(rail).scrollPaddingLeft || 0);
  sync();
}

/* ================= live update ================= */
const prevPct = new WeakMap();
function tween(el, to, suffix) {
  const from = prevPct.get(el) ?? 0; prevPct.set(el, to);
  if (reduced() || from === to) { el.textContent = fmt.format(to) + suffix; return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 700);
    el.textContent = fmt.format(Math.round(from + (to - from) * (1 - (1 - k) ** 3))) + suffix;
    if (k < 1 && prevPct.get(el) === to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function update(first = false) {
  const tl = $('#toplink');
  tl.hidden = !canSeeResults() || app.dataset.v === 'results';

  const bn = $('#banner');
  const msg = st.mode === 'error' ? st.error
    : !AWARD.open ? AWARD.closedMessage : '';
  bn.hidden = !msg;
  if (msg) bn.innerHTML = `<span>${esc(msg)}</span>`;

  $$('[data-vote]').forEach((b) => {
    const a = byId.get(b.dataset.vote);
    b.textContent = voteLabel(a);
    b.disabled = !canVote();
    b.classList.toggle('done', st.mine === a.id);
    const hint = b.parentElement.querySelector('[data-hint]');
    if (hint) {
      hint.textContent = st.mine ? '' : canVote() ? 'Un seul vote par personne, définitif.' : '';
      if (st.mine) hint.innerHTML = '<a href="#resultats">Voir les résultats en direct</a>';
    }
  });

  const poll = $('#poll');
  if (!poll) return;
  const total = st.total;
  $$('[data-total]').forEach((e) => { e.textContent = plural(total, 'vote', 'votes'); });
  const sorted = list.slice().sort((x, y) => (st.counts[y.id] || 0) - (st.counts[x.id] || 0) || list.indexOf(x) - list.indexOf(y));
  const before = new Map($$('li', poll).map((li) => [li, li.getBoundingClientRect().top]));
  sorted.forEach((a, k) => {
    const li = poll.querySelector(`[data-row="${CSS.escape(a.id)}"]`);
    const n = st.counts[a.id] || 0, p = total ? Math.round((n / total) * 100) : 0;
    poll.appendChild(li);
    li.classList.toggle('mine', st.mine === a.id);
    $('[data-rk]', li).textContent = k + 1;
    tween($('[data-pct]', li), p, ' %');
    const bar = $('[data-bar]', li);
    const w = total ? (n / total) * 100 : 0;
    if (first) requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = w + '%'; }));
    else bar.style.width = w + '%';
    $('[data-ct]', li).textContent = plural(n, 'vote', 'votes');
    $('[data-sr]', li).textContent = `${k + 1}${k ? 'e' : 're'} place, ${p} %, `;
    const badges = [];
    if (k === 0 && n > 0) badges.push('<span class="pill">En tête</span>');
    if (st.mine === a.id) badges.push(`<span class="pill">${ICON.tick} Ton vote</span>`);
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
let pendingId = null, lastFocus = null;

function openConfirm(id) {
  if (!canVote()) return;
  const a = byId.get(id); if (!a) return;
  pendingId = id; lastFocus = document.activeElement;
  $('#c-title').textContent = a.name;
  errEl.hidden = true;
  okBtn.disabled = false; okBtn.textContent = 'Confirmer';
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
  if (!pendingId || okBtn.disabled) return;
  okBtn.disabled = true; okBtn.textContent = 'Envoi…'; errEl.hidden = true;
  try {
    const voted = await backend.vote(pendingId);
    st.mine = voted; store.set(KEY_VOTE, voted);
    if (st.mode === 'demo') recount();
    closeConfirm();
    const a = byId.get(voted);
    announce(`Vote enregistré pour ${a.name}. Voici les résultats en direct.`);
    burst(a.color);
    if (location.hash === '#resultats') render(); else location.hash = 'resultats';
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
  if (b) openConfirm(b.dataset.vote);
});

/* ================= feedback ================= */
function announce(t) { const l = $('#live'); l.textContent = ''; setTimeout(() => { l.textContent = t; }, 50); }
let toastT = 0;
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2600);
}
function burst(color) {
  if (reduced()) return;
  const cv = $('#fx'), ctx = cv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = (cv.width = innerWidth * dpr), H = (cv.height = innerHeight * dpr);
  const cols = [color, ...AGENCIES.map((a) => a.color), '#ffd400'];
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
render();

(async () => {
  backend = hasFirebase ? firebaseBackend() : demoBackend;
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
  // Si la page résultats était demandée avant de savoir qu'on a voté.
  if (location.hash === '#resultats' && app.dataset.v !== 'results' && canSeeResults()) render();
  else update(true);
})();
