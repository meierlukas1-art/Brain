'use strict';
/* Punkte-App – Oberfläche (ohne Frameworks) */

const S = {
  state: null,
  route: 'dashboard',
  param: null,
  give: { to: null, amount: 1, reason: '' },
  filter: { person: '', dir: 'all' },
  loginUser: '',
};
const $app = document.getElementById('app');
const $toast = document.getElementById('toast');

// ---------------------------------------------------------------- Helfer
const LOGIN_PEOPLE = [
  ['caspar', 'Caspar', '👑', '#f5b700'],
  ['nuri', 'Nuri', '💎', '#00b4d8'],
  ['bela', 'Bela', '⭐', '#2ec4b6'],
  ['friedi', 'Friedi', '🍀', '#8ac926'],
  ['lukas', 'Lukas', '⚡', '#9b5de5'],
  ['oskar', 'Oskar', '🎯', '#f15bb5'],
  ['josef', 'Josef', '💀', '#ef476f'],
];

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
function fmt(n) { return nf.format(Math.round(n * 100) / 100); }
function fmtSigned(n) { const r = Math.round(n * 100) / 100; return (r > 0 ? '+' : '') + nf.format(r); }
function cls(n) { return n > 0 ? 'pos' : n < 0 ? 'neg' : ''; }

function person(id) { return S.state.people.find((p) => p.id === id) || { id, name: id, color: '#888', emoji: '?' }; }
function cur(id) { return S.state.currencies[id]; }
function standing(id) { return S.state.standings.find((s) => s.id === id); }
function me() { return S.state.me.id; }

function avatar(id, size = '') {
  const p = person(id);
  return `<span class="avatar ${size}" style="--c:${esc(p.color)}" title="${esc(p.name)}">${esc(p.emoji)}</span>`;
}
function pill(curId, amount) {
  const p = person(curId);
  return `<span class="pill" style="--c:${esc(p.color)}">${esc(amount)} ${esc(cur(curId).name)}</span>`;
}

function timeAgo(ts) {
  const d = (S.state.serverTime || Date.now()) - ts;
  const m = Math.floor(d / 60000);
  if (m < 1) return 'gerade eben';
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.floor(m / 60);
  if (h < 24) return `vor ${h} Std.`;
  const days = Math.floor(h / 24);
  if (days < 7) return `vor ${days} Tag${days === 1 ? '' : 'en'}`;
  return new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
}
function fullDate(ts) { return new Date(ts).toLocaleString('de-DE'); }

function toast(msg, isErr = false) {
  $toast.textContent = msg;
  $toast.className = 'toast show' + (isErr ? ' err' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { $toast.className = 'toast'; }, 3200);
}

async function api(method, path, body) {
  const opts = { method, headers: { 'X-Punkte': '1' }, credentials: 'same-origin' };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(path, opts);
  } catch {
    throw new Error('Keine Verbindung zum Server');
  }
  let data = {};
  try { data = await res.json(); } catch { /* leer */ }
  if (res.status === 401 && path !== '/api/login' && path !== '/api/password') {
    S.state = null;
    renderLogin();
    throw new Error('Bitte neu einloggen');
  }
  if (!res.ok) throw new Error(data.error || `Fehler ${res.status}`);
  return data;
}

async function loadState() {
  S.state = await api('GET', '/api/state');
}

// ---------------------------------------------------------------- Routing
function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const [r, p] = h.split('/');
  S.route = ['geben', 'verlauf', 'kurse', 'person'].includes(r) ? r : 'dashboard';
  S.param = p ? decodeURIComponent(p) : null;
  if (S.route === 'person' && !S.state?.people.some((x) => x.id === S.param)) S.param = S.state ? me() : null;
}
window.addEventListener('hashchange', () => { parseRoute(); if (S.state) render(); window.scrollTo(0, 0); });

// ---------------------------------------------------------------- Login
function renderLogin(errMsg = '') {
  document.title = 'Punkte – Login';
  $app.innerHTML = `
  <div class="login-wrap">
    <form class="login-card" id="login-form" autocomplete="on">
      <div class="logo">⭐</div>
      <h1>Punkte</h1>
      <div class="muted">Wer bist du?</div>
      <div class="who-grid">
        ${LOGIN_PEOPLE.map(([id, name, e, c]) => `
          <button type="button" class="who ${S.loginUser === id ? 'sel' : ''}" data-action="pick-login" data-id="${id}" style="--c:${c}">
            <span class="e">${e}</span>${name}
          </button>`).join('')}
      </div>
      <label for="login-user">Benutzername</label>
      <input type="text" id="login-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(S.loginUser)}" required>
      <label for="login-pass">Passwort</label>
      <input type="password" id="login-pass" name="password" autocomplete="current-password" required>
      <button class="btn primary block" type="submit">Einloggen</button>
      <div class="error" id="login-err">${esc(errMsg)}</div>
    </form>
  </div>`;
  const pass = document.getElementById('login-pass');
  if (S.loginUser) pass.focus();
}

async function doLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-user').value.trim().toLowerCase();
  const password = document.getElementById('login-pass').value;
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    await api('POST', '/api/login', { username, password });
    await loadState();
    parseRoute();
    render();
  } catch (err) {
    S.loginUser = username;
    renderLogin(err.message);
  }
}

// ---------------------------------------------------------------- Rahmen
function render() {
  const st = S.state;
  const p = person(me());
  const navItems = [
    ['dashboard', '#/', '🏆', 'Dashboard', 'Start'],
    ['geben', '#/geben', '🎁', 'Punkte geben', 'Geben'],
    ['verlauf', '#/verlauf', '📜', 'Verlauf', 'Verlauf'],
    ['kurse', '#/kurse', '⚖️', 'Punktwerte', 'Werte'],
    ['person', '#/person/' + me(), '👤', 'Ich', 'Ich'],
  ];
  const active = S.route === 'person' && S.param !== me() ? '' : S.route;
  let page = '';
  if (S.route === 'geben') page = pageGive();
  else if (S.route === 'verlauf') page = pageHistory();
  else if (S.route === 'kurse') page = pageRates();
  else if (S.route === 'person') page = pagePerson(S.param || me());
  else page = pageDashboard();

  document.title = 'Punkte';
  $app.innerHTML = `
  <header class="topbar"><div class="topbar-inner">
    <div class="brand">⭐ Punkte</div>
    <nav class="nav">${navItems.map(([r, href, icon, long, short]) => `<a href="${href}" class="${active === r ? 'active' : ''}"><span class="ni">${icon}</span> <span class="nl">${long}</span><span class="ns">${short}</span></a>`).join('')}</nav>
    <div class="me-chip">${avatar(me(), 'sm')}<span>${esc(p.name)}</span>
      <button class="btn sm" data-action="logout" title="Ausloggen">Logout</button></div>
  </div></header>
  <main>
    ${st.me.mustChange ? `<div class="banner">🔑 Du nutzt noch dein Start-Passwort. <a href="#/person/${esc(me())}">Jetzt unter „Ich“ ändern</a>.</div>` : ''}
    ${page}
  </main>`;
  afterRender();
}

function afterRender() {
  if (S.route === 'geben') updateGivePreview();
}

// ---------------------------------------------------------------- Dashboard
function rankList() {
  const st = S.state.standings;
  const maxAbs = Math.max(1, ...st.map((s) => Math.abs(s.score)));
  const medal = (r) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r);
  return `<div class="rank-list">${st.map((s) => {
    const p = person(s.id);
    const w = (Math.abs(s.score) / maxAbs) * 100;
    const color = s.score < 0 ? 'var(--bad)' : p.color;
    return `<a class="rank-row ${s.id === me() ? 'me' : ''}" href="#/person/${esc(s.id)}">
      <div class="rank-pos">${medal(s.rank)}</div>
      ${avatar(s.id)}
      <div><div class="rank-name">${esc(p.name)}</div>
        <div class="bar"><span style="left:0;width:${w.toFixed(1)}%;background:${esc(color)}"></span></div></div>
      <div class="rank-score ${cls(s.score)}">${fmt(s.score)}
        <span class="wk ${cls(s.weekScore)}" title="Letzte 7 Tage">${s.weekScore ? fmtSigned(s.weekScore) + ' Woche' : '±0 Woche'}</span></div>
    </a>`;
  }).join('')}</div>`;
}

function currencyBoards() {
  const ids = Object.keys(S.state.currencies).sort((a, b) => cur(b).value - cur(a).value);
  return `<div class="grid grid-cards">${ids.map((cid) => {
    const p = person(cid);
    const c = cur(cid);
    const holders = S.state.standings
      .filter((s) => s.holdings[cid] > 0)
      .sort((a, b) => b.holdings[cid] - a.holdings[cid] || a.id.localeCompare(b.id));
    return `<div class="card cur-card" style="--c:${esc(p.color)}">
      <div class="card-head"><div class="cur-title">${avatar(cid, 'sm')}<h3>${esc(c.name)}</h3></div>
        <span class="cur-value ${cls(c.value)}" title="Wert pro Punkt">×${fmt(c.value)}</span></div>
      ${holders.length ? `<ul class="mini-list">${holders.map((s, i) => `
        <li><span>${i === 0 ? '🏅' : i + 1 + '.'}</span>${avatar(s.id, 'sm')}<span class="n">${esc(person(s.id).name)}</span>
        <span class="a">${s.holdings[cid]}</span></li>`).join('')}</ul>`
        : `<div class="empty">Noch niemand hat ${esc(c.name)}.</div>`}
    </div>`;
  }).join('')}</div>`;
}

function highlights() {
  const st = S.state.standings;
  const tx = S.state.transactions;
  const items = [];
  const mvp = st.slice().sort((a, b) => b.weekScore - a.weekScore)[0];
  if (mvp && mvp.weekScore > 0) items.push(['🔥', 'MVP der Woche', mvp.id, `${fmtSigned(mvp.weekScore)} in 7 Tagen`]);
  const giver = st.slice().sort((a, b) => b.givenPoints - a.givenPoints)[0];
  if (giver && giver.givenPoints > 0) items.push(['🎁', 'Spendabelste/r', giver.id, `${giver.givenPoints} Punkte verteilt`]);
  const worstCur = Object.keys(S.state.currencies).sort((a, b) => cur(a).value - cur(b).value)[0];
  if (worstCur && cur(worstCur).value < 0) {
    const victim = st.slice().sort((a, b) => b.holdings[worstCur] - a.holdings[worstCur])[0];
    if (victim && victim.holdings[worstCur] > 0)
      items.push(['💀', `Meiste ${cur(worstCur).name}`, victim.id, `${victim.holdings[worstCur]} Stück – autsch`]);
  }
  if (tx.length) {
    const big = tx.slice().sort((a, b) => Math.abs(b.amount * cur(b.from).value) - Math.abs(a.amount * cur(a.from).value))[0];
    const v = big.amount * cur(big.from).value;
    items.push(['💥', 'Größter Einzel-Treffer', big.to, `${fmtSigned(v)} von ${person(big.from).name}`]);
  }
  if (!items.length) return `<div class="empty">Noch keine Highlights – vergebt die ersten Punkte!</div>`;
  return `<div class="grid" style="gap:12px">${items.map(([e, t, id, sub]) => `
    <a class="hl" href="#/person/${esc(id)}" style="text-decoration:none">${avatar(id)}<div>
      <div class="t">${e} ${esc(t)}</div><div class="b">${esc(person(id).name)}</div><div class="small muted">${esc(sub)}</div></div></a>`).join('')}</div>`;
}

function feedItem(t) {
  const c = cur(t.from);
  const val = t.amount * c.value;
  const canUndo = t.from === me();
  return `<li>${avatar(t.from, 'sm')}
    <div class="body">
      <div><b>${esc(person(t.from).name)}</b> → <b>${esc(person(t.to).name)}</b> ${pill(t.from, t.amount)}
        <span class="small ${cls(val)}">(${fmtSigned(val)})</span></div>
      <div class="reason">„${esc(t.reason)}“</div>
      <div class="meta" title="${esc(fullDate(t.ts))}">${esc(timeAgo(t.ts))}
        ${canUndo ? ` · <button class="btn sm danger" data-action="undo" data-id="${esc(t.id)}">Zurücknehmen</button>` : ''}</div>
    </div></li>`;
}

function pageDashboard() {
  const mine = standing(me());
  const tx = S.state.transactions;
  return `
  <div class="hero">
    <div class="stat"><div class="k">Dein Platz</div><div class="v">${mine.rank}. <span class="small muted">von ${S.state.standings.length}</span></div></div>
    <div class="stat"><div class="k">Dein Score</div><div class="v ${cls(mine.score)}">${fmt(mine.score)}</div></div>
    <div class="stat"><div class="k">Diese Woche</div><div class="v ${cls(mine.weekScore)}">${fmtSigned(mine.weekScore)}</div></div>
    <div class="stat"><div class="k">Vergaben gesamt</div><div class="v">${tx.length}</div><div class="s">in der ganzen Gruppe</div></div>
  </div>
  <div class="grid grid-2">
    <section class="card"><div class="card-head"><h2>🏆 Gesamtranking</h2><span class="small muted">Score = Σ Punkte × Wert</span></div>${rankList()}</section>
    <div class="grid" style="align-content:start">
      <section class="card"><h2>✨ Highlights</h2>${highlights()}</section>
      <section class="card"><div class="card-head"><h2>🕑 Neueste Punkte</h2><a class="small muted" href="#/verlauf">alle →</a></div>
        ${tx.length ? `<ul class="feed">${tx.slice(0, 5).map(feedItem).join('')}</ul>` : '<div class="empty">Noch nichts passiert.</div>'}
        <a class="btn primary block" href="#/geben" style="text-decoration:none">🎁 Punkte vergeben</a></section>
    </div>
  </div>
  <h2 style="margin:24px 0 12px">📊 Ranglisten je Punktesorte</h2>
  ${currencyBoards()}`;
}

// ---------------------------------------------------------------- Punkte geben
function pageGive() {
  const c = cur(me());
  const others = S.state.people.filter((p) => p.id !== me());
  if (S.give.to === me()) S.give.to = null;
  const myGiven = S.state.transactions.filter((t) => t.from === me()).slice(0, 10);
  const daily = S.state.limits.dailyLimit;
  const left = S.state.me.remainingToday;
  if (left > 0 && Number(S.give.amount) > left) S.give.amount = left;
  return `
  <div class="grid grid-2">
    <section class="card">
      <h2>🎁 Punkte geben</h2>
      <p class="muted" style="margin-top:0">Du vergibst <b style="color:var(--text)">${esc(c.name)}</b>
        (Wert pro Punkt: <b class="${cls(c.value)}">×${fmt(c.value)}</b>).</p>
      <div class="daily ${left === 0 ? 'empty-day' : ''}">
        <div class="dots">${Array.from({ length: daily }, (_, i) => `<span class="${i < daily - left ? 'used' : ''}"></span>`).join('')}</div>
        <div>${left > 0 ? `Heute noch <b>${left} von ${daily}</b> Punkten übrig` : `Heute alle <b>${daily}</b> Punkte vergeben – ab Mitternacht wieder`}</div>
      </div>
      <form id="give-form">
        <label>An wen?</label>
        <div class="pick-grid">${others.map((p) => `
          <button type="button" class="pick ${S.give.to === p.id ? 'sel' : ''}" data-action="pick-to" data-id="${esc(p.id)}" style="--c:${esc(p.color)}">
            ${avatar(p.id)}<span>${esc(p.name)}</span></button>`).join('')}</div>
        <label for="give-amount">Wie viele?</label>
        <div class="amount-row">
          <button type="button" class="btn" data-action="amount-step" data-step="-1">−</button>
          <input type="number" id="give-amount" min="1" max="${Math.max(1, left)}" step="1" value="${esc(S.give.amount)}" inputmode="numeric">
          <button type="button" class="btn" data-action="amount-step" data-step="1">+</button>
          <div class="quick">${Array.from({ length: daily }, (_, i) => i + 1).map((n) => `<button type="button" class="btn sm" data-action="amount-set" data-n="${n}" ${n > left ? 'disabled' : ''}>${n}</button>`).join('')}</div>
        </div>
        <label for="give-reason">Wofür?</label>
        <input type="text" id="give-reason" maxlength="${S.state.limits.maxReason}" placeholder="z. B. hat mir beim Umzug geholfen" value="${esc(S.give.reason)}">
        <div class="preview" id="give-preview"></div>
        <button class="btn primary block" type="submit" id="give-submit" ${left === 0 ? 'disabled' : ''}>Punkte vergeben</button>
        <div class="error" id="give-err"></div>
      </form>
    </section>
    <section class="card">
      <h2>Deine letzten Vergaben</h2>
      ${myGiven.length ? `<ul class="feed">${myGiven.map(feedItem).join('')}</ul>` : '<div class="empty">Du hast noch keine Punkte vergeben.</div>'}
    </section>
  </div>`;
}

function updateGivePreview() {
  const el = document.getElementById('give-preview');
  if (!el) return;
  const c = cur(me());
  const n = Number(S.give.amount);
  if (!S.give.to) { el.innerHTML = '<span class="muted">Wähle oben aus, wer die Punkte bekommt.</span>'; return; }
  const left = S.state.me.remainingToday;
  if (left === 0) {
    el.innerHTML = `<span class="neg">Du hast heute schon alle ${S.state.limits.dailyLimit} Punkte vergeben.</span>`;
    return;
  }
  if (!Number.isInteger(n) || n < 1 || n > left) {
    el.innerHTML = `<span class="neg">Du kannst heute noch 1 bis ${left} ${left === 1 ? 'Punkt' : 'Punkte'} vergeben.</span>`;
    return;
  }
  const v = n * c.value;
  el.innerHTML = `<b>${esc(person(S.give.to).name)}</b> bekommt ${pill(me(), n)} → Score <b class="${cls(v)}">${fmtSigned(v)}</b>`;
}

async function submitGive(e) {
  e.preventDefault();
  const err = document.getElementById('give-err');
  const btn = document.getElementById('give-submit');
  S.give.reason = document.getElementById('give-reason').value;
  S.give.amount = document.getElementById('give-amount').value;
  if (!S.give.to) { err.textContent = 'Bitte einen Empfänger wählen.'; return; }
  if (!S.give.reason.trim()) { err.textContent = 'Bitte einen Grund angeben.'; return; }
  btn.disabled = true;
  try {
    const to = S.give.to;
    const amount = Number(S.give.amount);
    await api('POST', '/api/give', { to, amount, reason: S.give.reason.trim() });
    toast(`✅ ${amount} ${cur(me()).name} an ${person(to).name} vergeben`);
    S.give.amount = 1;
    S.give.reason = '';
    await loadState();
    render();
  } catch (ex) {
    err.textContent = ex.message;
    btn.disabled = false;
  }
}

// ---------------------------------------------------------------- Verlauf
function pageHistory() {
  const f = S.filter;
  let tx = S.state.transactions;
  if (f.person) {
    if (f.dir === 'got') tx = tx.filter((t) => t.to === f.person);
    else if (f.dir === 'gave') tx = tx.filter((t) => t.from === f.person);
    else tx = tx.filter((t) => t.to === f.person || t.from === f.person);
  }
  return `<section class="card">
    <h2>📜 Verlauf</h2>
    <div class="filters">
      <select id="f-person"><option value="">Alle Personen</option>
        ${S.state.people.map((p) => `<option value="${esc(p.id)}" ${f.person === p.id ? 'selected' : ''}>${esc(p.emoji + ' ' + p.name)}</option>`).join('')}</select>
      <select id="f-dir" ${f.person ? '' : 'disabled'}>
        <option value="all" ${f.dir === 'all' ? 'selected' : ''}>erhalten & vergeben</option>
        <option value="got" ${f.dir === 'got' ? 'selected' : ''}>nur erhalten</option>
        <option value="gave" ${f.dir === 'gave' ? 'selected' : ''}>nur vergeben</option>
      </select>
      <span class="small muted" style="align-self:center">${tx.length} Einträge</span>
    </div>
    ${tx.length ? `<ul class="feed">${tx.map(feedItem).join('')}</ul>` : '<div class="empty">Keine Einträge.</div>'}
  </section>`;
}

// ---------------------------------------------------------------- Punktwerte
function pageRates() {
  const ids = Object.keys(S.state.currencies).sort((a, b) => cur(b).value - cur(a).value);
  const maxAbs = Math.max(1, ...ids.map((id) => Math.abs(cur(id).value)));
  const hasNeg = ids.some((id) => cur(id).value < 0);
  const zero = hasNeg ? 50 : 0; // Position der Null-Linie in %
  const span = hasNeg ? 50 : 100;
  const hist = S.state.valueHistory;
  const admin = S.state.me.isAdmin;
  return `
  <div class="grid grid-2">
    <section class="card">
      <h2>⚖️ Punktwerte</h2>
      <p class="muted" style="margin-top:0">${admin
        ? 'Als Admin kannst nur du die Werte (Multiplikatoren) ändern. Der Score wird sofort für alle neu berechnet.'
        : `Die Werte (Multiplikatoren) kann nur ${esc(S.state.adminNames)} ändern.`}
        <b style="color:var(--text)">Score = Σ (Anzahl Punkte × Wert)</b>. Negative Werte sind Minuspunkte.
        Den Namen einer Punktesorte darf jeder ändern.</p>
      ${ids.map((id) => `
        <form class="rate-row" data-id="${esc(id)}">
          ${avatar(id)}
          <input type="text" name="name" maxlength="40" value="${esc(cur(id).name)}" aria-label="Name">
          ${admin
            ? `<input type="number" name="value" step="0.01" min="${S.state.limits.minValue}" max="${S.state.limits.maxValue}" value="${esc(cur(id).value)}" aria-label="Wert">`
            : `<span class="rate-fixed ${cls(cur(id).value)}" title="Nur ${esc(S.state.adminNames)} kann das ändern">🔒 ×${fmt(cur(id).value)}</span>`}
          <button class="btn sm" type="submit">Speichern</button>
        </form>`).join('')}
    </section>
    <div class="grid" style="align-content:start">
      <section class="card">
        <h2>📈 Wert-Vergleich</h2>
        ${ids.map((id) => {
          const v = cur(id).value;
          const w = (Math.abs(v) / maxAbs) * span;
          const left = v >= 0 ? zero : zero - w;
          return `<div class="scale-row"><span>${esc(person(id).emoji)} ${esc(person(id).name)}</span>
            <div class="scale">${hasNeg ? `<div class="zero" style="left:calc(${zero}% - 1px)"></div>` : ''}
              <div class="fill" style="left:${left.toFixed(1)}%;width:${w.toFixed(1)}%;background:${v < 0 ? 'var(--bad)' : esc(person(id).color)}"></div></div>
            <span class="num ${cls(v)}">×${fmt(v)}</span></div>`;
        }).join('')}
        ${(() => {
          const pos = ids.filter((id) => cur(id).value > 0);
          if (pos.length < 2) return '';
          const baseId = pos[pos.length - 1];
          const base = cur(baseId).value;
          return `<p class="small muted">Umrechnung: ${pos.slice(0, -1)
            .map((id) => `1 ${esc(cur(id).name)} = ${fmt(cur(id).value / base)} ${esc(cur(baseId).name)}`).join(' · ')}</p>`;
        })()}
      </section>
      <section class="card">
        <h2>🗂️ Änderungen</h2>
        ${hist.length ? `<ul class="feed">${hist.slice(0, 30).map((h) => `<li>${avatar(h.by, 'sm')}<div class="body">
          <div><b>${esc(person(h.by).name)}</b> hat ${esc(h.oldName)} geändert:</div>
          <div class="small">${h.oldValue !== h.newValue ? `Wert ×${fmt(h.oldValue)} → <b class="${cls(h.newValue)}">×${fmt(h.newValue)}</b>` : ''}
            ${h.oldName !== h.newName ? ` Name → „${esc(h.newName)}“` : ''}</div>
          <div class="meta" title="${esc(fullDate(h.ts))}">${esc(timeAgo(h.ts))}</div></div></li>`).join('')}</ul>`
          : '<div class="empty">Noch keine Änderungen.</div>'}
      </section>
    </div>
  </div>`;
}

async function submitRate(form) {
  const id = form.dataset.id;
  const name = form.elements.name.value.trim();
  const body = { name };
  if (form.elements.value) {
    const raw = form.elements.value.value.trim().replace(',', '.');
    if (raw === '' || !Number.isFinite(Number(raw))) { toast('Wert muss eine Zahl sein', true); return; }
    body.value = Number(raw);
  }
  try {
    const r = await api('POST', '/api/currencies/' + encodeURIComponent(id), body);
    toast(r.unchanged ? 'Nichts geändert' : `✅ ${name} gespeichert`);
    await loadState();
    render();
  } catch (ex) {
    toast(ex.message, true);
  }
}

// ---------------------------------------------------------------- Personen-Profil
function badgesFor(s) {
  const b = [];
  const st = S.state.standings;
  if (s.rank === 1 && s.score > 0) b.push('👑 Platz 1');
  const mvp = st.slice().sort((a, c) => c.weekScore - a.weekScore)[0];
  if (mvp && mvp.id === s.id && s.weekScore > 0) b.push('🔥 MVP der Woche');
  if (s.receivedCount > 0) b.push('🌱 Erste Punkte bekommen');
  if (s.givenCount >= 10) b.push('🎁 Spendabel (10+ Vergaben)');
  if (s.givenPoints >= 50) b.push('💸 Großzügig (50+ Punkte verteilt)');
  const best = Object.keys(S.state.currencies).sort((a, c) => cur(c).value - cur(a).value)[0];
  if (best && s.holdings[best] > 0) b.push(`✨ Hat ${cur(best).name}`);
  const neg = Object.keys(S.state.currencies).filter((id) => cur(id).value < 0);
  const negCount = neg.reduce((n, id) => n + s.holdings[id], 0);
  if (negCount >= 10) b.push('💀 Minuspunkte-Magnet');
  if (s.receivedCount > 0 && negCount === 0 && neg.length) b.push('😇 Weiße Weste');
  const collected = Object.keys(s.holdings).filter((id) => s.holdings[id] > 0).length;
  if (collected >= 6) b.push('🧩 Sammler (6 Sorten)');
  return b;
}

function pagePerson(id) {
  const p = person(id);
  const s = standing(id);
  const isMe = id === me();
  const ids = Object.keys(S.state.currencies).sort((a, b) => cur(b).value - cur(a).value);
  const received = S.state.transactions.filter((t) => t.to === id);
  const given = S.state.transactions.filter((t) => t.from === id);
  const badges = badgesFor(s);
  return `
  <div class="profile-head">${avatar(id, 'lg')}<div>
    <div class="big">${esc(p.name)} ${isMe ? '<span class="small muted">(du)</span>' : ''}</div>
    <div class="muted">Platz ${s.rank} · Score <b class="${cls(s.score)}">${fmt(s.score)}</b> · Woche <span class="${cls(s.weekScore)}">${fmtSigned(s.weekScore)}</span></div>
    <div class="small muted">Vergibt: ${esc(cur(id).name)} (×${fmt(cur(id).value)})</div>
  </div></div>
  ${badges.length ? `<div class="badges" style="margin-bottom:16px">${badges.map((x) => `<span class="badge">${esc(x)}</span>`).join('')}</div>` : ''}
  <div class="grid grid-2">
    <section class="card">
      <h2>🧮 Score-Aufschlüsselung</h2>
      <table class="breakdown"><thead><tr><th>Punktesorte</th><th>Anzahl</th><th>Wert</th><th>Score</th></tr></thead>
        <tbody>${ids.map((cid) => `<tr><td>${esc(person(cid).emoji)} ${esc(cur(cid).name)}</td><td>${s.holdings[cid]}</td>
          <td class="${cls(cur(cid).value)}">×${fmt(cur(cid).value)}</td><td class="${cls(s.holdings[cid] * cur(cid).value)}">${fmt(s.holdings[cid] * cur(cid).value)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td>Gesamt</td><td>${ids.reduce((n, cid) => n + s.holdings[cid], 0)}</td><td></td><td class="${cls(s.score)}">${fmt(s.score)}</td></tr></tfoot>
      </table>
    </section>
    <section class="card">
      <h2>📥 Bekommen (${received.length})</h2>
      ${received.length ? `<ul class="feed">${received.slice(0, 15).map(feedItem).join('')}</ul>` : '<div class="empty">Noch nichts bekommen.</div>'}
    </section>
    <section class="card">
      <h2>📤 Vergeben (${given.length})</h2>
      ${given.length ? `<ul class="feed">${given.slice(0, 15).map(feedItem).join('')}</ul>` : '<div class="empty">Noch nichts vergeben.</div>'}
    </section>
    ${isMe ? pageSettings() : ''}
  </div>`;
}

function pageSettings() {
  const admin = S.state.me.isAdmin;
  return `<section class="card">
    <h2>🔑 Passwort ändern</h2>
    <form id="pw-form" autocomplete="on">
      <input type="text" name="username" autocomplete="username" value="${esc(me())}" class="hidden" readonly>
      <label for="pw-old">Aktuelles Passwort</label>
      <input type="password" id="pw-old" autocomplete="current-password" required>
      <label for="pw-new">Neues Passwort (mind. 6 Zeichen)</label>
      <input type="password" id="pw-new" autocomplete="new-password" minlength="6" required>
      <label for="pw-new2">Neues Passwort wiederholen</label>
      <input type="password" id="pw-new2" autocomplete="new-password" minlength="6" required>
      <button class="btn primary block" type="submit">Passwort ändern</button>
      <div class="error" id="pw-err"></div>
    </form>
    ${admin ? `<h2 style="margin-top:24px">🛠️ Admin: Passwort zurücksetzen</h2>
      <p class="small muted" style="margin-top:0">Falls jemand sein Passwort vergessen hat. Es wird ein neues Start-Passwort erzeugt.</p>
      <div class="amount-row"><select id="reset-user" style="flex:1">${S.state.people.filter((x) => x.id !== me())
        .map((x) => `<option value="${esc(x.id)}">${esc(x.emoji + ' ' + x.name)}</option>`).join('')}</select>
        <button class="btn" data-action="admin-reset">Zurücksetzen</button></div>
      <div id="reset-out"></div>` : ''}
  </section>`;
}

async function submitPassword(e) {
  e.preventDefault();
  const err = document.getElementById('pw-err');
  const oldPassword = document.getElementById('pw-old').value;
  const newPassword = document.getElementById('pw-new').value;
  const again = document.getElementById('pw-new2').value;
  if (newPassword !== again) { err.textContent = 'Die neuen Passwörter stimmen nicht überein.'; return; }
  if (newPassword.length < 6) { err.textContent = 'Mindestens 6 Zeichen.'; return; }
  try {
    await api('POST', '/api/password', { oldPassword, newPassword });
    toast('✅ Passwort geändert');
    await loadState();
    render();
  } catch (ex) {
    err.textContent = ex.message;
  }
}

// ---------------------------------------------------------------- Events
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.id === 'login-form') return doLogin(e);
  if (f.id === 'give-form') return submitGive(e);
  if (f.id === 'pw-form') return submitPassword(e);
  if (f.classList.contains('rate-row')) { e.preventDefault(); return submitRate(f); }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'give-amount') { S.give.amount = t.value; updateGivePreview(); }
  if (t.id === 'give-reason') S.give.reason = t.value;
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'f-person') { S.filter.person = t.value; if (!t.value) S.filter.dir = 'all'; render(); }
  if (t.id === 'f-dir') { S.filter.dir = t.value; render(); }
});

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'pick-login') {
    S.loginUser = el.dataset.id;
    document.querySelectorAll('.who').forEach((w) => w.classList.toggle('sel', w === el));
    document.getElementById('login-user').value = S.loginUser;
    document.getElementById('login-pass').focus();
  } else if (a === 'pick-to') {
    S.give.to = el.dataset.id;
    document.querySelectorAll('.pick').forEach((w) => w.classList.toggle('sel', w === el));
    document.getElementById('give-err').textContent = '';
    updateGivePreview();
  } else if (a === 'amount-step' || a === 'amount-set') {
    const input = document.getElementById('give-amount');
    let n = a === 'amount-set' ? Number(el.dataset.n) : (parseInt(input.value, 10) || 0) + Number(el.dataset.step);
    n = Math.min(Math.max(1, S.state.me.remainingToday), Math.max(1, n));
    input.value = n;
    S.give.amount = n;
    updateGivePreview();
  } else if (a === 'undo') {
    const t = S.state.transactions.find((x) => x.id === el.dataset.id);
    if (!t) return;
    if (!confirm(`${t.amount} ${cur(t.from).name} an ${person(t.to).name} wirklich zurücknehmen?`)) return;
    try {
      await api('DELETE', '/api/transactions/' + encodeURIComponent(t.id));
      toast('↩️ Zurückgenommen');
      await loadState();
      render();
    } catch (ex) { toast(ex.message, true); }
  } else if (a === 'logout') {
    try { await api('POST', '/api/logout'); } catch { /* egal */ }
    S.state = null;
    S.loginUser = '';
    renderLogin();
  } else if (a === 'admin-reset') {
    const u = document.getElementById('reset-user').value;
    if (!confirm(`Passwort von ${person(u).name} wirklich zurücksetzen?`)) return;
    try {
      const r = await api('POST', '/api/admin/reset-password', { user: u });
      document.getElementById('reset-out').innerHTML =
        `<p class="small">Neues Passwort für <b>${esc(person(r.user).name)}</b> (Benutzername <b>${esc(r.user)}</b>):</p><div class="pwbox">${esc(r.password)}</div>`;
    } catch (ex) { toast(ex.message, true); }
  }
});

// ---------------------------------------------------------------- Auto-Aktualisierung
async function poll() {
  if (!S.state || document.hidden) return;
  const active = document.activeElement;
  const typing = active && ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName);
  const hasForm = S.route === 'kurse' || (S.route === 'person' && S.param === me());
  if (typing || hasForm) return;
  try {
    await loadState();
    render();
  } catch { /* nächster Versuch */ }
}
setInterval(poll, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

// ---------------------------------------------------------------- Start
(async function init() {
  try {
    const { user } = await api('GET', '/api/session');
    if (!user) return renderLogin();
    await loadState();
    parseRoute();
    render();
  } catch {
    if (!S.state) renderLogin();
  }
})();
