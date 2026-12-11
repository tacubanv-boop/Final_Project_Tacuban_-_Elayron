'use strict';
const $ = (s, r = document) => r.querySelector(s);
const peso = n => '₱' + Number(n).toLocaleString('en-PH');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

/* Demo admin account. A real site must check this on a server. */
const ADMIN = { user: 'admin', pw: 'admin123' };
const STATUSES = ['Pending', 'Preparing', 'Completed', 'Cancelled'];
const statusOf = o => (o.status === 'Delivered' || o.done) ? 'Completed' : (o.status || 'Pending');
/* Minutes a drink or pastry stays at its best after the order is placed. */
const FRESH = { coffee: 10, tea: 10, pastry: 15 };
const freshOf = i => i.fresh || FRESH[i.cat] || null;
const fmt = t => t ? new Date(t).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' }) : '—';
const fmtMs = ms => { const x = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; };
const when = (o, st) => ((o.log || []).find(x => x.s === st) || {}).t;
const dueOf = o => o.fresh && o.placedAt ? o.placedAt + o.fresh * 60000 : 0;
const active = o => ['Pending', 'Preparing'].includes(statusOf(o));
const rushAt = o => Math.min(180000, o.fresh * 30000);
function setStatus(o, st) { o.log = o.log || [{ s: 'Pending', t: o.placedAt }]; o.status = st; o.log.push({ s: st, t: Date.now() }); delete o.done; }
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = .08; o.start(); o.stop(c.currentTime + .3); } catch (e) {} }
const badge = s => `<span class="st s-${s.toLowerCase()}">${s}</span>`;
/* Delivery is only offered in these barangays (14 in Banaybanay, 21 in Lupon; Davao Oriental). */
const AREAS = {
  Banaybanay: ['Cabangcalan', 'Caganganan', 'Calubihan', 'Causwagan', 'Mahayag', 'Maputi', 'Mogbongcogon', 'Panikian', 'Pintatagan', 'Piso Proper', 'Poblacion', 'Punta Linao', 'Rang-ay', 'San Vicente'],
  Lupon: ['Bagumbayan', 'Cabadiangan', 'Calapagan', 'Cocornon', 'Corporacion', 'Don Mariano Marcos', 'Ilangay', 'Langka', 'Lantawan', 'Limbahan', 'Macangao', 'Magsaysay', 'Mahayahay', 'Maragatas', 'Marayag', 'New Visayas', 'Poblacion', 'San Isidro', 'San Jose', 'Tagboa', 'Tagugpo']
};
const ALLOWED = new Set(Object.entries(AREAS).flatMap(([m, l]) => l.map(b => `${b}, ${m}`)));
const DELIVERY_EXTRA = 15; /* extra minutes added to the freshness window for delivery */
const typeLine = o => o.type === 'Delivery' && o.addr
  ? `Delivery to ${esc(o.addr.street)}, ${esc(o.addr.area)} · ${esc(o.addr.name)}, ${esc(o.addr.phone)}${o.addr.note ? ' · Note: ' + esc(o.addr.note) : ''}` : esc(o.type || '');
const ICONS = { coffee: '☕', pastry: '🥐', tea: '🍵' };

const MENU = [
  { id: 'esp', fresh: 5, name: 'Espresso', cat: 'coffee', price: 95, icon: '☕', desc: 'Short, bold and syrupy with a hazelnut finish.' },
  { id: 'cap', name: 'Cappuccino', cat: 'coffee', price: 125, icon: '☕', desc: 'Equal parts espresso, steamed milk and silky foam.' },
  { id: 'lat', name: 'Latte', cat: 'coffee', price: 120, icon: '🥛', desc: 'Smooth espresso with steamed milk and latte art.' },
  { id: 'ame', name: 'Americano', cat: 'coffee', price: 90, icon: '☕', desc: 'Espresso stretched with hot water for a clean cup.' },
  { id: 'cold', fresh: 15, name: 'Cold Brew', cat: 'coffee', price: 135, icon: '🧊', desc: 'Steeped for 18 hours, served over ice.' },
  { id: 'mat', name: 'Matcha', cat: 'tea', price: 145, icon: '🍵', desc: 'Ceremonial-grade matcha whisked to order.' },
  { id: 'grn', name: 'Green Tea', cat: 'tea', price: 85, icon: '🍃', desc: 'Light, grassy and freshly steeped.' },
  { id: 'ice', fresh: 15, name: 'Iced Tea', cat: 'tea', price: 95, icon: '🍋', desc: 'Black tea with orange, lemon and mint.' },
  { id: 'cro', name: 'Croissant', cat: 'pastry', price: 110, icon: '🥐', desc: 'Buttery layers, baked every morning.' },
  { id: 'cho', name: 'Chocolate Chip', cat: 'pastry', price: 75, icon: '🍪', desc: 'Crisp edges, soft middle, dark chocolate chunks.' },
  { id: 'ber', name: 'Berry Danish', cat: 'pastry', price: 130, icon: '🫐', desc: 'Artisan baked goods made fresh daily.' }
];
const PLANS = [
  { id: 'normal', name: 'Normal', m: 199, y: 1999, d: 10, r: 1.1, prio: 0 },
  { id: 'pro', name: 'Pro', m: 299, y: 2999, d: 15, r: 1.25, prio: 1 },
  { id: 'premium', name: 'Premium', m: 499, y: 4999, d: 20, r: 1.5, prio: 2 },
  { id: 'gold', name: 'Gold', m: 699, y: 6999, d: 25, r: 2, prio: 3, early: 1 }
];
const perks = p => ['1 free coffee a day', `${p.d}% off all other items`, `Rewards ${p.r}× faster`, p.prio ? `Priority ordering (level ${p.prio})` : 'Standard queue', ...(p.early ? ['Early access to new drinks'] : [])];
const EARLY = [{ id: 'sps', name: 'Spanish Latte (new)', cat: 'coffee', price: 150, icon: '🥛', desc: 'Gold early access.' }];

const state = { cat: 'all', q: '', cycle: 'month', tab: 'overview', per: 'day', view: null, type: null, role: 'customer',
  cart: load('bc-cart', []), menu: load('bc-menu', MENU), user: load('bc-session', null) };
const save = () => put('bc-cart', state.cart);
const dayKey = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
const endOf = (t, cy) => { const d = new Date(t); cy === 'year' ? d.setFullYear(d.getFullYear() + 1) : d.setMonth(d.getMonth() + 1); return d.getTime(); };
/* A plan record is one paid period. `end` is set when it stops early (cancelled or upgraded). */
const recEnd = o => o.end ?? o.to;
const subKey = o => o.sid || o.user + '|' + o.at;
const subsOf = u => load('bc-subs', []).filter(o => o.user === u);
const lastIn = (subs, u) => subs.filter(o => o.user === u && recEnd(o) > o.from).reduce((a, b) => !a || recEnd(b) >= recEnd(a) ? b : a, null);
const lastOf = u => lastIn(load('bc-subs', []), u);
const planOf = () => {
  if (!(state.user && state.user.role === 'customer')) return null;
  const now = Date.now(), o = subsOf(state.user.name).filter(o => o.from <= now && recEnd(o) > now).pop();
  return o ? { ...PLANS.find(p => p.id === o.id), ...o } : null;
};
const planHistoryHtml = () => {
  const l = subsOf(state.user.name).slice().reverse();
  return l.length ? l.map(o => { const p = PLANS.find(x => x.id === o.id) || { name: o.id };
    return `<div class="li"><span>${esc(p.name)} plan · ${o.cycle === 'year' ? 'yearly' : 'monthly'}${o.kind ? ' · ' + o.kind.toLowerCase() : ''}<br><small>${fmt(o.at)}${o.credit ? ' · credit −' + peso(o.credit) : ''}${o.refund ? ' · refunded ' + peso(o.refund) : ''}${o.cancelled ? ' · cancelled' : o.upgradedTo ? ' · upgraded' : ''}</small></span><b>${peso(o.price)}</b></div>`; }).join('') : '<p>No plan payments yet.</p>';
};
/* Orders keep product ids in `lines`, so ratings and stats survive a product rename. Older orders are filled in once at start-up. */
const parseItems = s => String(s || '').split(/, (?=\d+× )/).map(x => { const m = x.match(/^(\d+)× (.+)$/); if (!m) return null;
  const p = state.menu.concat(MENU, EARLY).find(i => i.name === m[2]); return { id: p ? p.id : 'n:' + m[2], name: m[2], qty: +m[1] }; }).filter(Boolean);
const linesOf = o => o.lines || parseItems(o.items);
function calc() {
  const sub = state.cart.reduce((t, i) => t + i.price * i.qty, 0), p = planOf(), food = state.cart;
  let free = 0, pct = 0;
  if (p && food.length) {
    const cof = Math.min(...food.filter(i => i.cat === 'coffee').map(i => i.price));
    const used = load('bc-orders', []).some(o => o.user === state.user.name && o.free && statusOf(o) !== 'Cancelled' && dayKey(o.placedAt) === dayKey(Date.now()));
    if (cof < Infinity && !used) free = cof;
    pct = Math.round((food.reduce((t, i) => t + i.price * i.qty, 0) - free) * p.d / 100);
  }
  const v = disc(sub - free - pct);
  return { sub, p, free, pct, v, total: sub - free - pct - v };
}
const myAddrs = () => state.user ? (load('bc-addr', {})[state.user.name] || []) : [];
const putAddrs = l => { const all = load('bc-addr', {}); all[state.user.name] = l; put('bc-addr', all); };
const pick = () => { const l = myAddrs(); return state.pick === 'new' || l.some(a => a.id === state.pick) ? state.pick : (l.find(a => a.def) || { id: 'new' }).id; };
const renderAddrs = () => $('#addrList').innerHTML = myAddrs().map(a => `<article class="ord"><div class="oh"><b>${esc(a.label)}</b>${a.def ? '<span class="st s-completed">Default</span>' : ''}</div>
  <small>${esc(a.name)}, ${esc(a.phone)}<br>${esc(a.street)}, ${esc(a.area)}</small>  <div>${a.def ? '' : `<button class="mini" data-adef="${a.id}">Make default</button> `}<button class="mini del" data-adel="${a.id}">Delete</button></div></article>`).join('') || '<p>None yet.</p>';
/* Loyalty: every ₱1,000 spent on completed orders earns one ₱50 voucher */
const VOUCHER = 50, EVERY = 1000;
function loyalty() {
  const mine = load('bc-orders', []).filter(o => o.user === state.user.name);
  const done = mine.filter(o => statusOf(o) === 'Completed'), spent = done.reduce((t, o) => t + o.total, 0), pts = done.reduce((t, o) => t + o.total * (o.rw || 1), 0);
  const used = mine.filter(o => o.voucher && statusOf(o) !== 'Cancelled').length;
  return { mine, spent, pts, have: Math.max(0, Math.floor(pts / EVERY) - used) };
}
const disc = sub => state.user && state.user.role === 'customer' && sub > VOUCHER && loyalty().have && $('#useV').checked ? VOUCHER : 0;
function renderProfile() {
  const u = load('bc-users', {})[state.user.name] || {}, { mine, spent, pts, have } = loyalty(), l = myAddrs(), a = l.find(x => x.def) || l[0], into = pts % EVERY, pl = planOf();
  $('#profBody').innerHTML = `<div class="ord"><b>${esc(state.user.name)}</b><small>Email: ${esc(u.mail || '—')}<br>Member since: ${u.since ? new Date(u.since).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' }) : '—'}<br>Plan: ${pl ? `${pl.name} until ${fmt(recEnd(lastOf(state.user.name)))}, ${lastOf(state.user.name).renew ? 'renews automatically' : 'not renewing'}` : 'none'}<br>Address: ${a ? `${esc(a.label)}, ${esc(a.street)}, ${esc(a.area)}` : 'none saved yet'}</small></div>
    <div class="stats"><div class="stat">Orders<b>${mine.length}</b></div><div class="stat">Total spent<b>${peso(spent)}</b><small>completed orders</small></div><div class="stat">Vouchers<b>${have}</b><small>${peso(VOUCHER)} each</small></div></div>
    <div class="ord"><b>Rewards</b><progress value="${into}" max="${EVERY}"></progress><small>Spend ${peso(Math.ceil(EVERY - into))} more on completed orders to earn a ${peso(VOUCHER)} voucher. ${have ? `You have ${have} to use at checkout.` : ''}</small></div>
    <h3>Purchase history</h3>${mine.length ? mine.slice().reverse().map(o => `<div class="li"><span>${o.id} · ${fmt(o.placedAt)}<br><small>${esc(o.items)}${o.voucher ? ' · voucher −' + peso(o.voucher) : ''}</small></span><span>${badge(statusOf(o))} <b>${peso(o.total)}</b></span></div>`).join('') : '<p>No purchases yet.</p>'}<h3>Plan payments</h3>${planHistoryHtml()}`;
}
function saveAddr(e) {
  e.preventDefault();
  const f = new FormData(e.target), g = n => f.get(n).trim(), phone = g('phone').replace(/[\s-]/g, '');
  const m = g('name').length < 2 ? 'Enter a name.' : !/^(09|\+639)\d{9}$/.test(phone) ? 'Enter a valid mobile no.'
    : !ALLOWED.has(g('area')) ? 'Choose your barangay.' : g('street').length < 3 ? 'Enter your street.' : '';
  $('#addrErr').textContent = m; if (m) return;
  const l = myAddrs(), id = 'a' + Date.now();
  l.push({ id, label: g('label'), name: g('name'), phone, area: g('area'), street: g('street'), def: !!f.get('def') || !l.length });
  if (f.get('def')) l.forEach(x => x.def = x.id === id);
  putAddrs(l); e.target.reset(); renderAddrs(); renderCart();
}

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove('show'), 2800);
}

/* Menu */
function renderChips() {
  $('#chips').innerHTML = ['all', 'coffee', 'pastry', 'tea'].map(c =>
    `<button data-cat="${c}" class="${c === state.cat ? 'on' : ''}" aria-pressed="${c === state.cat}">${c === 'all' ? 'All products' : c[0].toUpperCase() + c.slice(1)}</button>`).join('');
}
function renderMenu() {
  const q = state.q.trim().toLowerCase();
  const list = state.menu.concat((planOf() || {}).early ? EARLY : []).filter(i => (state.cat === 'all' || i.cat === state.cat) && ((i.name + (i.desc || '')).toLowerCase().includes(q)));
  $('#grid').innerHTML = list.length ? list.map(i => `
    <article class="card ${i.cat}" data-pid="${esc(i.id)}"><div class="art"><span class="ico" aria-hidden="true">${i.icon}</span><img src="images/${esc(i.id)}.png" alt="${esc(i.name)}" loading="lazy" onerror="this.remove()"></div>
      <div class="in"><h3>${esc(i.name)}</h3><p>${esc(i.desc || 'Made fresh to order.')}</p>
      <div class="buy"><b>${peso(i.price)}</b><button data-add="${i.id}" aria-label="Add ${esc(i.name)} to order">Add</button></div></div></article>`).join('')
    : `<p class="none">No matches for “${esc(q)}”. Try a different word, or clear the search.</p>`;
}

/* Plans */
function renderPlans() {
  const yearly = state.cycle === 'year', cur = planOf(), ci = cur ? PLANS.findIndex(x => x.id === cur.id) : -1, last = cur ? lastOf(state.user.name) : null, end = last ? recEnd(last) : 0;
  $('#myPlan').innerHTML = cur ? `<div><b>Your ${cur.name} plan</b><br><small>${last.renew ? `Renews automatically on ${fmt(end)} for ${peso(last.cycle === 'year' ? cur.y : cur.m)}.` : `Active until ${fmt(end)}. It will not renew.`}${last.renewFailed ? ' Auto-renew stopped because no payment account was available.' : ''}</small></div>
    <div class="row"><label class="sw"><input type="checkbox" id="autoRenew"${last.renew ? ' checked' : ''}> Auto-renew</label><button class="btn alt" data-pcancel="1">Cancel plan…</button></div>` : '';
  $('#planGrid').innerHTML = PLANS.map((p, i) => `
    <article class="plan ${p.id}"><h3>${p.name} plan${i === ci ? ' · Yours' : ''}</h3>
      <div class="price">${peso(yearly ? p.y : p.m)}<small> / ${yearly ? 'year' : 'month'}</small></div>
      <ul>${perks(p).map(x => `<li>${x}</li>`).join('')}</ul>${i === ci ? `<small>Active until ${fmt(end)}</small>` : ''}
      <button class="btn" data-plan="${p.id}"${i < ci || (i === ci && last.renew) ? ' disabled' : ''}>${i < ci ? 'Lower plan' : i === ci ? (last.renew ? 'Auto-renews' : `Renew ${p.name}`) : cur ? `Upgrade to ${p.name}` : `Choose ${p.name}`}</button></article>`).join('');
}

/* Cart */
function renderCart() {
  if (!(planOf() || {}).early) state.cart = state.cart.filter(i => !EARLY.some(e => e.id === i.id));
  const n = state.cart.reduce((s, i) => s + i.qty, 0);
  const total = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  $('#cartCount').textContent = n;
  $('#vBox').hidden = !(state.user && state.user.role === 'customer' && total > VOUCHER && loyalty().have);
  $('#vTxt').textContent = `Use a ${peso(VOUCHER)} voucher${state.user && state.user.role === 'customer' ? ` (${loyalty().have} available)` : ''}`;
  const c = calc(); $('#total').textContent = peso(c.total);
  $('#emptyMsg').hidden = n > 0;
  $('#checkout').disabled = n === 0;
  const fr = Math.min(...state.cart.map(i => i.fresh || 999)), food = fr < 999, del = food && state.type === 'Delivery';
  const L = myAddrs(), pk = pick();
  $('#codRow').hidden = !del; if (!del && $('#codRow input').checked) $('input[name=pay][value=Card]').checked = true;
  $('#typeBox').hidden = !food; $('#savedBox').hidden = !del || !L.length; $('#addrBox').hidden = !del || pk !== 'new';
  const R = (v, t) => `<label><input type="radio" name="apick" value="${v}"${pk === v ? ' checked' : ''}> ${t}</label>`;
  $('#savedBox').innerHTML = '<legend>Deliver to</legend>' + L.map(a => R(a.id, `<b>${esc(a.label)}</b>${a.def ? ' (default)' : ''} · ${esc(a.street)}, ${esc(a.area)}`)).join('') + R('new', 'New address');
  $('#freshNote').textContent = food ? `Drinks and pastries are made right away and served within ${fr + (del ? DELIVERY_EXTRA : 0)} minutes${del ? ` (includes ${DELIVERY_EXTRA} minutes for delivery)` : ''} so they stay hot and fresh.` : '';
  $('#cartList').innerHTML = state.cart.map(i => `
    <li class="li"><span>${esc(i.name)}<br><small>${peso(i.price)}</small></span>
    <button data-dec="${i.id}" aria-label="Remove one ${esc(i.name)}">−</button><b>${i.qty}</b>
    <button data-inc="${i.id}" aria-label="Add one ${esc(i.name)}">+</button></li>`).join('') + [['Free coffee', c.free], ['Plan discount', c.pct]].filter(x => x[1]).map(x => `<li class="li"><span>${x[0]}</span><b>−${peso(x[1])}</b></li>`).join('');
  save();
}
function addItem(id, name, price, cat, fresh) {
  const found = state.cart.find(i => i.id === id);
  found ? found.qty++ : state.cart.push({ id, name, price, cat, fresh, qty: 1 });
  renderCart(); toast(`${name} added to your order`);
  const b = $('#cartBtn'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}
const toggleDrawer = open => {
  const d = $('#drawer'); d.hidden = false;
  requestAnimationFrame(() => d.classList.toggle('open', open));
};

function renderAreas() {
  $('#darea').innerHTML = $('#aarea').innerHTML = '<option value="">Select your barangay</option>' + Object.entries(AREAS).map(([m, l]) =>
    `<optgroup label="${m}">${l.map(b => `<option value="${b}, ${m}">${b}</option>`).join('')}</optgroup>`).join('');
}

/* Gate: only signed-in customers can order */
function requireCustomer() {
  if (state.user && state.user.role === 'customer') return true;
  if (state.user) toast('Admins manage the shop. Sign in as a customer to order.');
  else openAuth('customer', 'Sign in or create an account to place an order.');
  return false;
}

/* Sign in / sign up */
let signUp = false, authNote = '';
function openAuth(role, note = '') {
  state.role = role; authNote = note; signUp = false;
  document.querySelector(`input[name=role][value=${role}]`).checked = true;
  renderAuth(); $('#auth').showModal();
}
function renderAuth() {
  const admin = state.role === 'admin';
  $('#authTitle').textContent = admin ? 'Admin sign in' : signUp ? 'Create customer account' : 'Customer sign in';
  $('#authGo').textContent = admin || !signUp ? 'Sign in' : 'Sign up';
  $('#authSwap').hidden = admin;
  $('#authSwap').textContent = signUp ? 'Have an account? Sign in' : 'New here? Create an account';
  $('#mailRow').hidden = admin || !signUp;
  $('#mailRow input').required = !admin && signUp;
  $('#authHint').textContent = admin ? `Demo admin login: ${ADMIN.user} / ${ADMIN.pw}` : authNote;
  $('#authErr').textContent = '';
}
function renderRole() {
  const u = state.user;
  document.body.dataset.role = u ? u.role : 'guest'; renderCart(); renderPlans(); renderMenu();
  $('#signInBtn').textContent = u ? `${u.role === 'admin' ? 'Admin' : 'Hi, ' + u.name} · Sign out` : 'Sign in';
  if (u && u.role === 'admin') renderAdmin();
}

/* Admin dashboard */
const timerCell = o => {
  const st = statusOf(o);
  if (!o.fresh) return '<small>No rush</small>';
  if (active(o)) return `<small>${esc(o.tag)}</small><br><span class="due" data-due="${dueOf(o)}" data-win="${o.fresh * 60000}"></span>`;
  if (st === 'Completed') { const m = Math.round((when(o, 'Completed') - o.placedAt) / 60000); return `<small>Completed in ${m} min<br>${m <= o.fresh ? 'On time' : 'Late'}</small>`; }
  return '—';
};
const tableRows = (list, edit) => list.length ? `<table><thead><tr><th>Customer</th><th>Order</th><th>Items</th><th>Total</th><th>Placed</th><th>Freshness timer</th><th>Status</th></tr></thead><tbody>${list.map(o => {
  const st = statusOf(o), last = (o.log || []).slice(-1)[0];
  return `<tr><td>${esc(o.user)}</td><td>${o.id}</td><td>${esc(o.items)}${o.type ? `<br><small>${typeLine(o)}</small>` : ''}</td><td>${peso(o.total)}<br><small>${esc(o.pay)}${o.voucher ? ' · voucher −' + peso(o.voucher) : ''}${o.free || o.pct ? ' · plan −' + peso((o.free || 0) + o.pct) : ''}</small></td><td>${fmt(o.placedAt)}</td><td>${timerCell(o)}</td>
  <td>${edit ? `<select class="st s-${st.toLowerCase()}" data-status="${o.id}" aria-label="Status of ${o.id}">${STATUSES.map(x => `<option${x === st ? ' selected' : ''}>${x}</option>`).join('')}</select>` : badge(st)}${last && last.s !== 'Pending' ? `<br><small>since ${fmt(last.t)}</small>` : ''}</td></tr>`;
}).join('')}</tbody></table>`
  : '<p>No orders yet. Orders placed by customers will appear here.</p>';
function statusPanel(orders) {
  const v = state.view; if (!v) return '';
  const list = orders.filter(o => statusOf(o) === v).reverse();
  const people = new Set(list.map(o => o.user)).size;
  return `<div class="tw"><h3>${v}: ${people} customer${people === 1 ? '' : 's'}</h3>${list.length
    ? tableRows(list, true) : `<p>No customers have ${v.toLowerCase()} orders right now.</p>`}</div>`;
}
/* Statistics: earnings by day, week, month or year (Philippine time, UTC+8) */
const PER = { day: ['Daily', 'Today', 7], week: ['Weekly', 'This week', 8], month: ['Monthly', 'This month', 12], year: ['Yearly', 'This year', 5] };
const bucket = (t, p) => {
  const d = new Date(t + 288e5), y = d.getUTCFullYear(), m = d.getUTCMonth();
  return p === 'year' ? Date.UTC(y, 0, 1) : p === 'month' ? Date.UTC(y, m, 1) : Date.UTC(y, m, d.getUTCDate()) - (p === 'week' ? (d.getUTCDay() + 6) % 7 * 864e5 : 0);
};
const back = (k, i, p) => {
  const d = new Date(k);
  return p === 'year' ? Date.UTC(d.getUTCFullYear() - i, 0, 1) : p === 'month' ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1) : k - i * (p === 'week' ? 7 : 1) * 864e5;
};
const lab = (k, p) => new Date(k).toLocaleDateString('en-PH', { timeZone: 'UTC', ...(p === 'year' ? { year: 'numeric' } : p === 'month' ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' }) });
function statsHtml(orders) {
  const per = state.per, [name, now, N] = PER[per], cur = bucket(Date.now(), per);
  const live = orders.filter(o => o.placedAt && statusOf(o) !== 'Cancelled'), subs = load('bc-subs', []), sum = {};
  const cell = k => sum[k] ||= { rev: 0, n: 0, plan: 0, pn: 0, ref: 0 };
  live.forEach(o => { const s = cell(bucket(o.placedAt, per)); s.rev += o.total; s.n++; });
  subs.forEach(o => {
    const s = cell(bucket(o.at, per)); s.plan += o.price; if (o.price) s.pn++;
    if (o.refund) cell(bucket(o.refundAt || o.end || o.at, per)).ref += o.refund;
  });
  const zero = { rev: 0, n: 0, plan: 0, pn: 0, ref: 0 }, val = k => sum[k] || zero, net = v => v.rev + v.plan - v.ref;
  const keys = Array.from({ length: N }, (_, i) => back(cur, N - 1 - i, per));
  const max = Math.max(1, ...keys.map(k => val(k).rev + val(k).plan)), c = val(cur);
  const cancelled = orders.filter(o => o.placedAt && statusOf(o) === 'Cancelled' && bucket(o.placedAt, per) === cur).length;
  const tally = {};
  live.filter(o => bucket(o.placedAt, per) === cur).forEach(o => linesOf(o).forEach(l => { const n = (state.menu.concat(EARLY).find(m => m.id === l.id) || {}).name || l.name; tally[n] = (tally[n] || 0) + l.qty; }));
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const ps = {}, row = id => ps[id] ||= { n: 0, amt: 0, ref: 0 };
  subs.forEach(o => {
    if (o.price && bucket(o.at, per) === cur) { const x = row(o.id); x.n++; x.amt += o.price; }
    if (o.refund && bucket(o.refundAt || o.end || o.at, per) === cur) row(o.id).ref += o.refund;
  });
  const stat = (t, v, extra) => `<div class="stat">${t}<b>${v}</b><small>${now}${extra ? ' · ' + extra : ''}</small></div>`;
  return `<p class="tip">Revenue = orders (excluding cancelled) + plan payments − refunds. Plan payments count on the day they were charged and refunds on the day they were given. Days and weeks follow Philippine time; weeks start on Monday.</p>
    <div class="tabs" role="group" aria-label="Period">${Object.entries(PER).map(([k, v]) => `<button data-per="${k}" class="${k === per ? 'on' : ''}" aria-pressed="${k === per}">${v[0]}</button>`).join('')}</div>
    <div class="stats">${stat('Revenue', peso(net(c)))}${stat('Orders', c.n)}${stat('Average order', peso(c.n ? Math.round(c.rev / c.n) : 0))}${stat('Cancelled orders', cancelled)}${stat('Plan payments', peso(c.plan), `${c.pn} payment${c.pn === 1 ? '' : 's'}`)}${stat('Refunds', peso(c.ref))}</div>
    <div class="tw"><h3>${name} revenue</h3><p class="key"><span><i></i>Orders</span><span><i class="pl"></i>Plan payments</span></p><div class="chart" role="img" aria-label="${name} revenue bar chart, details in the table below">${keys.map(k => { const v = val(k); return `<div class="bar${k === cur ? ' cur' : ''}" title="${lab(k, per)}: orders ${peso(v.rev)}, plans ${peso(v.plan)}, refunds ${peso(v.ref)}"><div class="fill"><i style="height:${v.rev / max * 100}%"></i>${v.plan ? `<i class="pl" style="bottom:${v.rev / max * 100}%;height:${v.plan / max * 100}%"></i>` : ''}</div><small>${lab(k, per)}</small></div>`; }).join('')}</div></div>
    <div class="tw gap"><table><thead><tr><th>Period</th><th>Orders</th><th>Order revenue</th><th>Plan payments</th><th>Refunds</th><th>Net revenue</th></tr></thead><tbody>${keys.slice().reverse().map(k => { const v = val(k); return `<tr><td>${per === 'week' ? 'Week of ' : ''}${lab(k, per)}</td><td>${v.n}</td><td>${peso(v.rev)}</td><td>${peso(v.plan)}</td><td>${v.ref ? '−' + peso(v.ref) : peso(0)}</td><td><b>${peso(net(v))}</b></td></tr>`; }).join('')}</tbody></table></div>
    <div class="tw gap"><h3>Plans: ${now.toLowerCase()}</h3>${Object.keys(ps).length ? `<table><thead><tr><th>Plan</th><th>Payments</th><th>Collected</th><th>Refunded</th></tr></thead><tbody>${PLANS.filter(p => ps[p.id]).map(p => `<tr><td>${p.name}</td><td>${ps[p.id].n}</td><td>${peso(ps[p.id].amt)}</td><td>${peso(ps[p.id].ref)}</td></tr>`).join('')}</tbody></table>` : '<p>No plan payments or refunds in this period yet.</p>'}</div>
    <div class="tw gap"><h3>Best sellers: ${now.toLowerCase()}</h3>${top.length ? `<table><thead><tr><th>Item</th><th>Sold</th></tr></thead><tbody>${top.map(([n, q]) => `<tr><td>${esc(n)}</td><td>${q}</td></tr>`).join('')}</tbody></table>` : '<p>No sales in this period yet.</p>'}</div>`;
}
function renderAdmin() {
  const orders = load('bc-orders', []), users = load('bc-users', {}), subs = load('bc-subs', []), at = Date.now();
  const rev = orders.filter(o => statusOf(o) !== 'Cancelled').reduce((t, o) => t + o.total, 0) + subs.reduce((t, o) => t + o.price - (o.refund || 0), 0);
  const activeSubs = subs.filter(o => o.from <= at && recEnd(o) > at).length;
  const count = st => orders.filter(o => statusOf(o) === st).length;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === state.tab));
  let html = '';
  if (state.tab === 'overview') {
    const rush = orders.filter(o => active(o) && o.fresh).sort((a, b) => (b.prio || 0) - (a.prio || 0) || dueOf(a) - dueOf(b));
    html = `<div class="stats">
      <div class="stat">Revenue<b>${peso(rev)}</b><small>excl. cancelled orders, net of refunds</small></div>
      <div class="stat">Orders<b>${orders.length}</b></div>
      <div class="stat">Active products<b>${state.menu.length}</b></div>
      <div class="stat">Customers<b>${Object.keys(users).length}</b></div>
      <div class="stat">Active plans<b>${activeSubs}</b></div></div>
      <p class="tip">Select a status to see which customers have orders in it. Delivered goes up each time an order is marked Completed.</p>
      <div class="stats">${STATUSES.map(st => `<button class="stat statBtn ${state.view === st ? 'sel' : ''}" data-view="${st}" aria-pressed="${state.view === st}">${badge(st)}<b>${count(st)}</b></button>`).join('')}
      <div class="stat">${badge('Delivered')}<b>${count('Completed')}</b></div></div>
      ${statusPanel(orders)}
      ${rush.length ? `<div class="tw"><h3>Serve first: these are still in progress</h3>${tableRows(rush, true)}</div>` : ''}
      <div class="tw"><h3>Recent orders</h3>${tableRows(orders.slice(-5).reverse(), false)}</div>`;
  } else if (state.tab === 'products') {
    html = `<form class="addForm" id="addForm"><input name="name" placeholder="Product name" required aria-label="Product name">
      <select name="cat" aria-label="Category"><option value="coffee">Coffee</option><option value="pastry">Pastry</option><option value="tea">Tea</option></select>
      <input name="price" type="number" min="1" step="1" placeholder="Price in ₱" required aria-label="Price in pesos"><button class="btn" type="submit">Add product</button></form>
      <div class="tw"><table><thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Serve within</th><th></th></tr></thead><tbody>${state.menu.map(p => `
      <tr><td>${esc(p.name)}</td><td>${p.cat}</td><td>${peso(p.price)}</td><td>${freshOf(p)} min</td><td><button class="mini" data-rename="${esc(p.id)}">Rename</button> <button class="mini del" data-del="${p.id}">Delete</button></td></tr>`).join('')}</tbody></table></div>`;
  } else if (state.tab === 'stats') {
    html = statsHtml(orders);
  } else if (state.tab === 'subs') {
    html = subsHtml();
  } else if (state.tab === 'reviews') {
    html = revAdminHtml();
  } else {
    const key = o => active(o) ? (dueOf(o) || 9e15) : 9e15 + 1;
    const sorted = orders.slice().sort((a, b) => (active(a) && active(b) && (b.prio || 0) - (a.prio || 0)) || key(a) - key(b) || (b.placedAt || 0) - (a.placedAt || 0));
    html = `<p class="tip">In-progress orders with a freshness timer are listed first, soonest deadline on top.</p><div class="tw">${tableRows(sorted, true)}</div>`;
  }
  $('#aBody').innerHTML = html;
  document.querySelectorAll('#aBody .chart').forEach(c => { const w = c.closest('.tw'); if (w) w.scrollLeft = w.scrollWidth; });   /* open on the latest period */
  tick();
}
function renameProduct(id) {
  const p = state.menu.find(m => m.id === id); if (!p) return;
  const n = (prompt('New name for this product', p.name) || '').trim();
  if (!n || n === p.name) return;
  if (state.menu.some(m => m !== p && m.name.toLowerCase() === n.toLowerCase())) return toast('Another product already uses that name.');
  const old = p.name; p.name = n; state.cart.forEach(i => { if (i.id === id) i.name = n; });
  put('bc-menu', state.menu); renderAdmin(); renderMenu(); renderRevs(); renderCart();
  toast(`${old} is now ${n}. Its ratings stay with it.`);
}
/* Live clock, freshness countdowns and the urgent-delivery banner */
function tick() {
  if (!state.user || state.user.role !== 'admin') { document.title = 'Blissful Coffee – every cup tells a story'; return; }
  const now = Date.now(); $('#aClock').textContent = new Date(now).toLocaleString('en-PH', { dateStyle: 'full', timeStyle: 'medium', timeZone: 'Asia/Manila' });
  document.querySelectorAll('.due').forEach(el => {
    const left = +el.dataset.due - now, warn = Math.min(180000, +el.dataset.win / 2);
    el.className = 'due ' + (left <= 0 ? 'late' : left <= warn ? 'warn' : 'ok');
    el.textContent = left > 0 ? `${fmtMs(left)} left` : `Overdue ${fmtMs(-left)}`;
  });
  const live = load('bc-orders', []).filter(o => active(o) && o.fresh).sort((a, b) => dueOf(a) - dueOf(b));
  const urgent = live.filter(o => dueOf(o) - now <= rushAt(o)), bar = $('#rushBar');
  bar.hidden = !live.length;
  bar.className = 'alert ' + (urgent.length ? 'urgent' : 'calm');
  bar.textContent = !live.length ? '' : urgent.length
    ? `Serve or deliver now: ${urgent.map(o => `${o.id} for ${o.user} (${dueOf(o) < now ? 'overdue' : 'due in ' + fmtMs(dueOf(o) - now)})`).join(', ')}. Drinks go cold and pastries lose their warmth.`
    : `${live.length} fresh order${live.length === 1 ? '' : 's'} in progress. Next deadline in ${fmtMs(dueOf(live[0]) - now)}.`;
  document.title = (urgent.length ? `(${urgent.length}) ` : '') + 'Blissful Coffee – every cup tells a story';
}

/* Customer: track and cancel orders */
const FLOW = ['Pending', 'Preparing', 'Completed'];
function renderMine() {
  const mine = load('bc-orders', []).filter(o => o.user === state.user.name).reverse();
  $('#mineList').innerHTML = mine.length ? mine.map(o => {
    const st = statusOf(o), at = FLOW.indexOf(st);
    const track = st === 'Cancelled' ? `<p><small>Cancelled on ${fmt(when(o, 'Cancelled'))}</small></p>`
      : `<ol class="track" aria-label="Order progress">${FLOW.map((f, i) => `<li class="${i <= at ? 'on' : ''}">${f}<small>${i <= at ? fmt(f === 'Pending' ? o.placedAt : when(o, f)) : ''}</small></li>`).join('')}</ol>`;
    const note = o.fresh && active(o) ? `<small>We aim to serve this within ${o.fresh} minutes${o.extra ? ` (includes ${o.extra} minutes for delivery)` : ''} of ${fmt(o.placedAt)} so it stays hot and fresh.</small>`
      : st === 'Completed' && o.fresh ? `<small>Completed ${fmt(when(o, 'Completed'))}, ${Math.round((when(o, 'Completed') - o.placedAt) / 60000)} minutes after you ordered.</small>` : '';
    const act = st === 'Pending' ? `<button class="mini del" data-cancel="${o.id}">Cancel order</button>`
      : st === 'Preparing' ? '<small>This order can’t be cancelled any more because it is already being prepared.</small>' : '';
    return `<article class="ord"><div class="oh"><b>${o.id}</b>${badge(st)}<b>${peso(o.total)}</b></div><small>Placed ${fmt(o.placedAt)}</small><p>${esc(o.items)}</p>${o.type ? `<small>${typeLine(o)}</small>` : ''}${track}${note}<div>${act}</div></article>`;
  }).join('') : '<p>You have no orders yet. Add a drink or a pastry from the menu.</p>';
}
function cancelOrder(id) {
  const orders = load('bc-orders', []), o = orders.find(x => x.id === id);
  if (!o || o.user !== state.user.name) return;
  if (statusOf(o) !== 'Pending') { renderMine(); return toast('Too late: this order is already being prepared and can’t be cancelled.'); }
  if (!confirm(`Cancel order ${id}?`)) return;
  setStatus(o, 'Cancelled'); put('bc-orders', orders);
  renderMine(); toast(`${id} cancelled`);
}

/* Opening hours (Philippine time) */
function renderOpen() {
  const h = +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Manila' }).format(new Date());
  const open = h >= 7 && h < 21, el = $('#openNow');
  el.classList.toggle('closed', !open);
  el.textContent = open ? 'Open now until 9pm' : 'Closed now, back at 7am';
}

/* Events */
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.cat) { state.cat = d.cat; renderChips(); renderMenu(); }
  else if (d.add) { if (!requireCustomer()) return; const i = state.menu.concat(EARLY).find(m => m.id === d.add); addItem(i.id, i.name, i.price, i.cat, freshOf(i)); }
  else if (d.plan) {
    if (!requireCustomer()) return;
    payPlan(PLANS.find(x => x.id === d.plan));
  }
  else if (d.cycle) {
    state.cycle = d.cycle; renderPlans();
    document.querySelectorAll('.toggle button').forEach(b => b.classList.toggle('on', b === t));
  }
  else if (d.inc || d.dec) {
    const it = state.cart.find(i => i.id === (d.inc || d.dec));
    it.qty += d.inc ? 1 : -1;
    if (it.qty < 1) state.cart = state.cart.filter(i => i !== it);
    renderCart();
  }
  else if (d.tab) { state.tab = d.tab; state.view = null; renderAdmin(); }
  else if (d.view) { state.view = state.view === d.view ? null : d.view; renderAdmin(); }
  else if (d.per) { state.per = d.per; renderAdmin(); }
  else if (d.cancel) cancelOrder(d.cancel);
  else if (d.rename) renameProduct(d.rename);
  else if (d.adef || d.adel) {
    const id = d.adef || d.adel, n = myAddrs().filter(x => x.id !== d.adel);
    if (d.adel && !confirm('Delete?')) return;
    n.forEach(x => x.def = d.adef ? x.id === id : x.def); if (n.length && !n.some(x => x.def)) n[0].def = true;
    putAddrs(n); renderAddrs(); renderCart();
  }
  else if (d.del) {
    const p = state.menu.find(m => m.id === d.del);
    if (confirm(`Delete “${p.name}”? This cannot be undone.`)) {
      state.menu = state.menu.filter(m => m !== p); put('bc-menu', state.menu);
      renderAdmin(); renderMenu(); toast(`${p.name} deleted`);
    }
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'useV') return renderCart();
  if (e.target.name === 'apick') { state.pick = e.target.value; renderCart(); return; }
  if (e.target.name === 'otype') { state.type = e.target.value; $('#orderErr').textContent = ''; renderCart(); return; }
  const id = e.target.dataset.status; if (!id) return;
  const orders = load('bc-orders', []), o = orders.find(x => x.id === id);
  setStatus(o, e.target.value); put('bc-orders', orders);
  renderAdmin(); toast(`${id} is now ${o.status}`);
});
document.addEventListener('submit', e => {
  if (e.target.id === 'addrForm') return saveAddr(e);
  if (e.target.id !== 'addForm') return;
  e.preventDefault();
  const f = new FormData(e.target), cat = f.get('cat'), name = f.get('name').trim();
  state.menu.push({ id: 'p' + Date.now(), name, cat, price: +f.get('price'), icon: ICONS[cat], desc: '' });
  put('bc-menu', state.menu); renderAdmin(); renderMenu(); toast(`${name} added to the menu`);
});
$('#search').addEventListener('input', e => { state.q = e.target.value; renderMenu(); });
$('#cartBtn').onclick = () => requireCustomer() && toggleDrawer(true);
$('#myOrdersBtn').onclick = () => { renderMine(); $('#mine').showModal(); };
$('#closeMine').onclick = () => $('#mine').close();
$('#profileBtn').onclick = () => { renderProfile(); $('#prof').showModal(); };
$('#myAddrBtn').onclick = () => { renderAddrs(); $('#addrs').showModal(); };
$('#closeCart').onclick = () => toggleDrawer(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleDrawer(false); });
$('#checkout').onclick = () => {
  if (!requireCustomer()) return;
  const err = $('#orderErr'), g = n => $(`#drawer [name=${n}]`).value.trim();
  const bad = (m, n) => { err.textContent = m; const el = $(n ? `#drawer [name=${n}]` : '#drawer [name=otype]'); if (el) el.focus(); };
  const food = state.cart.some(i => i.fresh);
  let type = null, addr = null;
  if (food) {
    type = state.type;
    if (!type) return bad('Choose dine-in, take-out or delivery.');
    const sv = myAddrs().find(a => a.id === pick());
    if (type === 'Delivery' && sv) addr = sv;
    else if (type === 'Delivery') {
      const phone = g('dphone').replace(/[\s-]/g, '');
      if (g('dname').length < 2) return bad('Enter the name of the person receiving the order.', 'dname');
      if (!/^(09|\+639)\d{9}$/.test(phone)) return bad('Enter a valid mobile number, like 09123456789.', 'dphone');
      if (!ALLOWED.has(g('darea'))) return bad('Choose your barangay. We deliver only in Banaybanay and Lupon.', 'darea');
      if (g('dstreet').length < 3) return bad('Enter your house number, street, purok or sitio.', 'dstreet');
      addr = { name: g('dname'), phone, area: g('darea'), street: g('dstreet'), note: g('dnote') };
    }
  }
  err.textContent = '';
  const how = document.querySelector('input[name=pay]:checked').value;
  if (how !== 'Cash on delivery' && !conns()[how]) return bad(`Connect your ${how} account first (payments icon).`);
  const c = calc(), off = c.v, total = c.total;
  const orders = load('bc-orders', []);
  const cats = new Set(state.cart.map(i => i.cat)), base = Math.min(...state.cart.map(i => i.fresh || 999));
  const extra = type === 'Delivery' ? DELIVERY_EXTRA : 0;
  const tag = [c.p && c.p.prio ? `Priority level ${c.p.prio}` : '', cats.has('coffee') || cats.has('tea') ? 'Drinks: serve or deliver immediately' : '', cats.has('pastry') ? 'Pastry: keep hot and fresh' : '', extra ? `Delivery: +${extra} min travel` : ''].filter(Boolean).join(' · ');
  const now = Date.now();
  orders.push({ id: 'ORD-' + (orders.length + 101), user: state.user.name, total, voucher: off, free: c.free, pct: c.pct, prio: c.p ? c.p.prio : 0, rw: c.p ? c.p.r : 1, pay: how, status: 'Pending',
    placedAt: now, log: [{ s: 'Pending', t: now }], fresh: base < 999 ? base + extra : null, extra, tag,
    type: food ? type : 'Plan only', addr, items: state.cart.map(i => `${i.qty}× ${i.name}`).join(', '), lines: state.cart.map(i => ({ id: i.id, name: i.name, qty: i.qty })) });
  put('bc-orders', orders);
  state.cart = []; state.type = null; $('#useV').checked = false;
  document.querySelectorAll('#drawer input[name=otype]').forEach(r => r.checked = false);
  document.querySelectorAll('#addrBox input,#addrBox select').forEach(f => f.value = '');
  renderCart(); toggleDrawer(false);
  toast(`Order placed: ${peso(total)} via ${how}. Track it in My orders.`);
};
$('#signInBtn').onclick = () => {
  if (state.user) {
    state.user = null; put('bc-session', null); toggleDrawer(false); if ($('#mine').open) $('#mine').close();
    renderRole(); return toast('You are signed out');
  }
  openAuth('customer');
};
$('#authSwap').onclick = () => { signUp = !signUp; renderAuth(); };
document.querySelectorAll('input[name=role]').forEach(r => r.addEventListener('change', () => {
  state.role = r.value; signUp = false; renderAuth();
}));
$('#authForm').addEventListener('submit', e => {
  if (e.submitter && e.submitter.value === 'cancel') return;
  const f = new FormData(e.target), role = f.get('role'), name = f.get('user').trim(), pw = f.get('pw');
  const fail = m => { e.preventDefault(); $('#authErr').textContent = m; };
  if (role === 'admin') {
    if (name !== ADMIN.user || pw !== ADMIN.pw) return fail('Wrong admin user name or password.');
  } else {
    const users = load('bc-users', {});
    if (signUp) {
      if (name.length < 3) return fail('User name needs at least 3 characters.');
      if (users[name] || name === ADMIN.user) return fail('That user name is taken. Choose another or sign in.');
      users[name] = { pw, mail: f.get('mail'), since: Date.now() }; put('bc-users', users);
    } else if (!users[name] || users[name].pw !== pw) {
      return fail('User name or password is incorrect. New here? Create an account.');
    }
  }
  state.user = { name, role }; put('bc-session', state.user);
  e.target.reset(); renderRole();
  toast(role === 'admin' ? 'Welcome back, admin' : signUp ? `Welcome to Blissful Coffee, ${name}!` : 'Successfully logged in');
  window.scrollTo(0, 0);
});
$('#newsForm').addEventListener('submit', e => {
  e.preventDefault(); toast(`Thanks! Specials are on the way to ${$('#email').value}`); e.target.reset();
});

(function () {
  const os = load('bc-orders', []);
  if (!os.some(o => !o.lines && o.items)) return;
  os.forEach(o => { if (!o.lines && o.items) o.lines = parseItems(o.items); });
  put('bc-orders', os);
})();
$('#yr').textContent = new Date().getFullYear();
renderAreas(); renderChips(); renderMenu(); renderPlans(); renderCart(); renderRole(); renderOpen();

/* Notify the admin of new orders, and customers of status changes, as they happen */
window.addEventListener('storage', e => {
  if (e.key !== 'bc-orders' || !state.user) return;
  const was = JSON.parse(e.oldValue || '[]'), now = JSON.parse(e.newValue || '[]');
  if (state.user.role === 'admin') {
    renderAdmin();
    if (now.length > was.length) {
      const o = now[now.length - 1];
      toast(`New order ${o.id} from ${o.user}${o.fresh ? `. ${o.tag}, within ${o.fresh} min.` : ''}`); beep();
    }
  } else {
    const o = now.find(x => x.user === state.user.name && was.some(w => w.id === x.id && statusOf(w) !== statusOf(x)));
    if (o) toast(`${o.id} is now ${statusOf(o)}`);
    if ($('#mine').open) renderMine();
    renderCart(); if ($('#prof').open) renderProfile();
  }
});
setInterval(tick, 1000);