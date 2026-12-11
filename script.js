'use strict';
const $ = (s, r = document) => r.querySelector(s);
const peso = n => '₱' + n.toLocaleString('en-PH');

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

const state = { cat: 'all', q: '', cycle: 'month', cart: [], user: null };
try { Object.assign(state, { cart: JSON.parse(localStorage.getItem('bc-cart')) || [], user: localStorage.getItem('bc-user') }); } catch (e) {}
const save = () => { try { localStorage.setItem('bc-cart', JSON.stringify(state.cart)); } catch (e) {} };

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove('show'), 2600);
}

/* Menu */
function renderChips() {
  $('#chips').innerHTML = ['all', 'coffee', 'pastry', 'tea'].map(c =>
    `<button data-cat="${c}" class="${c === state.cat ? 'on' : ''}" aria-pressed="${c === state.cat}">${c === 'all' ? 'All products' : c[0].toUpperCase() + c.slice(1)}</button>`).join('');
}
function renderMenu() {
  const q = state.q.trim().toLowerCase();
  const list = MENU.filter(i => (state.cat === 'all' || i.cat === state.cat) && (i.name + i.desc).toLowerCase().includes(q));
  $('#grid').innerHTML = list.length ? list.map(i => `
    <article class="card ${i.cat}"><div class="art" aria-hidden="true">${i.icon}</div>
      <div class="in"><h3>${i.name}</h3><p>${i.desc}</p>
      <div class="buy"><b>${peso(i.price)}</b><button data-add="${i.id}" aria-label="Add ${i.name} to order">Add</button></div></div></article>`).join('')
    : `<p class="none">No matches for “${q.replace(/</g, '&lt;')}”. Try a different word, or clear the search.</p>`;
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
    <li class="li"><span>${i.name}<br><small>${peso(i.price)}</small></span>
    <button data-dec="${i.id}" aria-label="Remove one ${i.name}">−</button><b>${i.qty}</b>
    <button data-inc="${i.id}" aria-label="Add one ${i.name}">+</button></li>`).join('');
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

/* Account */
let signUp = false;
function renderAuth() {
  $('#authTitle').textContent = signUp ? 'Create account' : 'Sign in';
  $('#authGo').textContent = signUp ? 'Sign up' : 'Sign in';
  $('#authSwap').textContent = signUp ? 'Have an account? Sign in' : 'New here? Create an account';
  $('#mailRow').hidden = !signUp;
  $('#mailRow input').required = signUp;
  $('#authErr').textContent = '';
}
function renderUser() { $('#signInBtn').textContent = state.user ? `Hi, ${state.user} · Sign out` : 'Sign in'; }

/* Opening hours (Philippine time) */
function renderOpen() {
  const h = +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Manila' }).format(new Date());
  const open = h >= 7 && h < 21;
  const el = $('#openNow'); el.classList.toggle('closed', !open);
  el.textContent = open ? 'Open now until 9pm' : 'Closed now, back at 7am';
}

/* Events */
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.cat) { state.cat = d.cat; renderChips(); renderMenu(); }
  else if (d.add) { const i = MENU.find(m => m.id === d.add); addItem(i.id, i.name, i.price); }
  else if (d.plan) {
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
});
$('#search').addEventListener('input', e => { state.q = e.target.value; renderMenu(); });
$('#cartBtn').onclick = () => toggleDrawer(true);
$('#closeCart').onclick = () => toggleDrawer(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleDrawer(false); });
$('#checkout').onclick = () => {
  const how = document.querySelector('input[name=pay]:checked').value;
  const total = $('#total').textContent;
  state.cart = []; renderCart(); toggleDrawer(false);
  toast(`Order placed: ${total} via ${how}. See you soon!`);
};
$('#signInBtn').onclick = () => {
  if (state.user) {
    state.user = null; try { localStorage.removeItem('bc-user'); } catch (e) {}
    renderUser(); return toast('You are signed out');
  }
  renderAuth(); $('#auth').showModal();
};
$('#authSwap').onclick = () => { signUp = !signUp; renderAuth(); };
$('#authForm').addEventListener('submit', e => {
  if (e.submitter && e.submitter.value === 'cancel') return;
  const f = new FormData(e.target), name = f.get('user').trim();
  if (name.length < 3) { e.preventDefault(); $('#authErr').textContent = 'User name needs at least 3 characters.'; return; }
  state.user = name; try { localStorage.setItem('bc-user', name); } catch (err) {}
  renderUser(); toast(signUp ? `Welcome to Blissful Coffee, ${name}!` : 'Successfully logged in'); e.target.reset();
});
$('#newsForm').addEventListener('submit', e => {
  e.preventDefault(); toast(`Thanks! Specials are on the way to ${$('#email').value}`); e.target.reset();
});

$('#yr').textContent = new Date().getFullYear();
renderChips(); renderMenu(); renderPlans(); renderCart(); renderUser(); renderOpen();