'use strict';
const $ = (s, r = document) => r.querySelector(s);
const peso = n => '₱' + Number(n).toLocaleString('en-PH');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

/* Demo admin account. A real site must check this on a server. */
const ADMIN = { user: 'admin', pw: 'admin123' };
const STATUSES = ['Pending', 'Preparing', 'Delivered', 'Completed', 'Cancelled'];
const statusOf = o => o.status || (o.done ? 'Completed' : 'Pending');
const ICONS = { coffee: '☕', pastry: '🥐', tea: '🍵' };

const MENU = [
  { id: 'esp', name: 'Espresso', cat: 'coffee', price: 95, icon: '☕', desc: 'Short, bold and syrupy with a hazelnut finish.' },
  { id: 'cap', name: 'Cappuccino', cat: 'coffee', price: 125, icon: '☕', desc: 'Equal parts espresso, steamed milk and silky foam.' },
  { id: 'lat', name: 'Latte', cat: 'coffee', price: 120, icon: '🥛', desc: 'Smooth espresso with steamed milk and latte art.' },
  { id: 'ame', name: 'Americano', cat: 'coffee', price: 90, icon: '☕', desc: 'Espresso stretched with hot water for a clean cup.' },
  { id: 'cold', name: 'Cold Brew', cat: 'coffee', price: 135, icon: '🧊', desc: 'Steeped for 18 hours, served over ice.' },
  { id: 'mat', name: 'Matcha', cat: 'tea', price: 145, icon: '🍵', desc: 'Ceremonial-grade matcha whisked to order.' },
  { id: 'grn', name: 'Green Tea', cat: 'tea', price: 85, icon: '🍃', desc: 'Light, grassy and freshly steeped.' },
  { id: 'ice', name: 'Iced Tea', cat: 'tea', price: 95, icon: '🍋', desc: 'Black tea with orange, lemon and mint.' },
  { id: 'cro', name: 'Croissant', cat: 'pastry', price: 110, icon: '🥐', desc: 'Buttery layers, baked every morning.' },
  { id: 'cho', name: 'Chocolate Chip', cat: 'pastry', price: 75, icon: '🍪', desc: 'Crisp edges, soft middle, dark chocolate chunks.' },
  { id: 'ber', name: 'Berry Danish', cat: 'pastry', price: 130, icon: '🫐', desc: 'Artisan baked goods made fresh daily.' }
];
const PLANS = [
  { id: 'normal', name: 'Normal', m: 199, y: 1999, perks: ['1 coffee a day', '10% discount', 'Basic rewards', 'Member promos'] },
  { id: 'pro', name: 'Pro', m: 299, y: 2999, perks: ['1 coffee a day', '15% discount', 'Priority ordering', 'Member promos'] },
  { id: 'premium', name: 'Premium', m: 499, y: 4999, perks: ['1 coffee a day', '20% discount', 'Priority ordering', 'Member promos'] },
  { id: 'gold', name: 'Gold', m: 699, y: 6999, perks: ['1 coffee a day', '25% discount', 'Priority ordering', 'Early access to new drinks'] }
];

const state = { cat: 'all', q: '', cycle: 'month', tab: 'overview', role: 'customer',
  cart: load('bc-cart', []), menu: load('bc-menu', MENU), user: load('bc-session', null) };
const save = () => put('bc-cart', state.cart);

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
  const list = state.menu.filter(i => (state.cat === 'all' || i.cat === state.cat) && ((i.name + (i.desc || '')).toLowerCase().includes(q)));
  $('#grid').innerHTML = list.length ? list.map(i => `
    <article class="card ${i.cat}"><div class="art" aria-hidden="true">${i.icon}</div>
      <div class="in"><h3>${esc(i.name)}</h3><p>${esc(i.desc || 'Made fresh to order.')}</p>
      <div class="buy"><b>${peso(i.price)}</b><button data-add="${i.id}" aria-label="Add ${esc(i.name)} to order">Add</button></div></div></article>`).join('')
    : `<p class="none">No matches for “${esc(q)}”. Try a different word, or clear the search.</p>`;
}

/* Plans */
function renderPlans() {
  const yearly = state.cycle === 'year';
  $('#planGrid').innerHTML = PLANS.map(p => `
    <article class="plan ${p.id}"><h3>${p.name} plan</h3>
      <div class="price">${peso(yearly ? p.y : p.m)}<small> / ${yearly ? 'year' : 'month'}</small></div>
      <ul>${p.perks.map(x => `<li>${x}</li>`).join('')}</ul>
      <button class="btn" data-plan="${p.id}">Choose ${p.name}</button></article>`).join('');
}

/* Cart */
function renderCart() {
  const n = state.cart.reduce((s, i) => s + i.qty, 0);
  const total = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  $('#cartCount').textContent = n;
  $('#total').textContent = peso(total);
  $('#emptyMsg').hidden = n > 0;
  $('#checkout').disabled = n === 0;
  $('#cartList').innerHTML = state.cart.map(i => `
    <li class="li"><span>${esc(i.name)}<br><small>${peso(i.price)}</small></span>
    <button data-dec="${i.id}" aria-label="Remove one ${esc(i.name)}">−</button><b>${i.qty}</b>
    <button data-inc="${i.id}" aria-label="Add one ${esc(i.name)}">+</button></li>`).join('');
  save();
}
function addItem(id, name, price) {
  const found = state.cart.find(i => i.id === id);
  found ? found.qty++ : state.cart.push({ id, name, price, qty: 1 });
  renderCart(); toast(`${name} added to your order`);
  const b = $('#cartBtn'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}
const toggleDrawer = open => {
  const d = $('#drawer'); d.hidden = false;
  requestAnimationFrame(() => d.classList.toggle('open', open));
};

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
  document.body.dataset.role = u ? u.role : 'guest';
  $('#signInBtn').textContent = u ? `${u.role === 'admin' ? 'Admin' : 'Hi, ' + u.name} · Sign out` : 'Sign in';
  if (u && u.role === 'admin') renderAdmin();
}

/* Admin dashboard */
function renderAdmin() {
  const orders = load('bc-orders', []), users = load('bc-users', {});
  const rev = orders.filter(o => statusOf(o) !== 'Cancelled').reduce((s, o) => s + o.total, 0);
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === state.tab));
  const badge = s => `<span class="st s-${s.toLowerCase()}">${s}</span>`;
  const rows = (list, edit) => list.length ? `<table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>${list.map(o => {
    const s = statusOf(o);
    return `<tr><td>${o.id}</td><td>${esc(o.user)}</td><td>${esc(o.items)}</td><td>${peso(o.total)}</td><td>${esc(o.pay)}</td>
    <td>${edit ? `<select class="st s-${s.toLowerCase()}" data-status="${o.id}" aria-label="Status of ${o.id}">${STATUSES.map(x => `<option${x === s ? ' selected' : ''}>${x}</option>`).join('')}</select>` : badge(s)}</td></tr>`;
  }).join('')}</tbody></table>`
    : '<p>No orders yet. Orders placed by customers will appear here.</p>';
  let html = '';
  if (state.tab === 'overview') {
    html = `<div class="stats">
      <div class="stat">Revenue (excl. cancelled)<b>${peso(rev)}</b></div>
      <div class="stat">Orders<b>${orders.length}</b></div>
      <div class="stat">Active products<b>${state.menu.length}</b></div>
      <div class="stat">Customers<b>${Object.keys(users).length}</b></div></div>
      <div class="stats">${STATUSES.map(s => `<div class="stat">${badge(s)}<b>${orders.filter(o => statusOf(o) === s).length}</b></div>`).join('')}</div>
      <div class="tw"><h3>Recent orders</h3>${rows(orders.slice(-5).reverse(), false)}</div>`;
  } else if (state.tab === 'products') {
    html = `<form class="addForm" id="addForm"><input name="name" placeholder="Product name" required aria-label="Product name">
      <select name="cat" aria-label="Category"><option value="coffee">Coffee</option><option value="pastry">Pastry</option><option value="tea">Tea</option></select>
      <input name="price" type="number" min="1" step="1" placeholder="Price in ₱" required aria-label="Price in pesos"><button class="btn" type="submit">Add product</button></form>
      <div class="tw"><table><thead><tr><th>Name</th><th>Category</th><th>Price</th><th></th></tr></thead><tbody>${state.menu.map(p => `
      <tr><td>${esc(p.name)}</td><td>${p.cat}</td><td>${peso(p.price)}</td><td><button class="mini del" data-del="${p.id}">Delete</button></td></tr>`).join('')}</tbody></table></div>`;
  } else {
    html = `<div class="tw">${rows(orders.slice().reverse(), true)}</div>`;
  }
  $('#aBody').innerHTML = html;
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
  else if (d.add) { if (!requireCustomer()) return; const i = state.menu.find(m => m.id === d.add); addItem(i.id, i.name, i.price); }
  else if (d.plan) {
    if (!requireCustomer()) return;
    const p = PLANS.find(x => x.id === d.plan), y = state.cycle === 'year';
    addItem(`${p.id}-${state.cycle}`, `${p.name} plan (${y ? 'yearly' : 'monthly'})`, y ? p.y : p.m);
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
  else if (d.tab) { state.tab = d.tab; renderAdmin(); }
  else if (d.del) {
    const p = state.menu.find(m => m.id === d.del);
    if (confirm(`Delete “${p.name}”? This cannot be undone.`)) {
      state.menu = state.menu.filter(m => m !== p); put('bc-menu', state.menu);
      renderAdmin(); renderMenu(); toast(`${p.name} deleted`);
    }
  }
});
document.addEventListener('change', e => {
  const id = e.target.dataset.status; if (!id) return;
  const orders = load('bc-orders', []), o = orders.find(x => x.id === id);
  o.status = e.target.value; delete o.done; put('bc-orders', orders);
  renderAdmin(); toast(`${id} is now ${o.status}`);
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'addForm') return;
  e.preventDefault();
  const f = new FormData(e.target), cat = f.get('cat'), name = f.get('name').trim();
  state.menu.push({ id: 'p' + Date.now(), name, cat, price: +f.get('price'), icon: ICONS[cat], desc: '' });
  put('bc-menu', state.menu); renderAdmin(); renderMenu(); toast(`${name} added to the menu`);
});
$('#search').addEventListener('input', e => { state.q = e.target.value; renderMenu(); });
$('#cartBtn').onclick = () => requireCustomer() && toggleDrawer(true);
$('#closeCart').onclick = () => toggleDrawer(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleDrawer(false); });
$('#checkout').onclick = () => {
  if (!requireCustomer()) return;
  const how = document.querySelector('input[name=pay]:checked').value;
  const total = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  const orders = load('bc-orders', []);
  orders.push({ id: 'ORD-' + (orders.length + 101), user: state.user.name, total, pay: how, status: 'Pending',
    items: state.cart.map(i => `${i.qty}× ${i.name}`).join(', ') });
  put('bc-orders', orders);
  state.cart = []; renderCart(); toggleDrawer(false);
  toast(`Order placed: ${peso(total)} via ${how}. See you soon!`);
};
$('#signInBtn').onclick = () => {
  if (state.user) {
    state.user = null; put('bc-session', null); toggleDrawer(false);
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
      users[name] = { pw, mail: f.get('mail') }; put('bc-users', users);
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

$('#yr').textContent = new Date().getFullYear();
renderChips(); renderMenu(); renderPlans(); renderCart(); renderRole(); renderOpen();
