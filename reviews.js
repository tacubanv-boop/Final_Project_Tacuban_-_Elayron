'use strict';
/* Ratings: customers rate items from completed orders. Names are masked everywhere.
   A rating belongs to the product (by id), so renaming a product keeps its ratings.
   Customers can edit or delete their own rating. The admin can remove and restore any rating. */
const D = 864e5, RB = Date.UTC(2026, 11, 10);
const RSEED = [
  ['maria_santos', 'Latte', 5, 'Silky and the latte art was perfect. My morning ritual now.', 2],
  ['jdelacruz', 'Espresso', 5, 'Bold and syrupy, the hazelnut finish is real.', 4],
  ['kenneth_r', 'Cold Brew', 4, 'Smooth and not bitter. I would love a bigger size.', 6],
  ['angelica', 'Croissant', 5, 'Buttery layers and still warm when it arrived.', 8],
  ['rommel23', 'Cappuccino', 4, 'Great foam, balanced and not too milky.', 11],
  ['liza_m', 'Matcha', 5, 'Whisked properly, earthy and not too sweet.', 13],
  ['carlosv', 'Americano', 4, 'Clean cup that is easy to drink all morning.', 16],
  ['bea_lopez', 'Berry Danish', 5, 'Fresh berries and flaky pastry. Gone in two minutes.', 19],
  ['dennis_t', 'Chocolate Chip', 4, 'Crisp edges, soft middle and generous chocolate chunks.', 22],
  ['aileen', 'Iced Tea', 4, 'Refreshing with orange and mint. Perfect for hot afternoons.', 26],
  ['paolo_g', 'Green Tea', 3, 'Nice and light, a little weak for my taste.', 30],
  ['nina_c', 'Latte', 5, 'Delivered to Lupon still hot. Fast and friendly!', 34]
].map(([user, item, stars, text, d], i) => ({ id: 's' + i, pid: (MENU.find(m => m.name === item) || {}).id, user, item, stars, text, at: RB - d * D }));

const mineRevs = () => load('bc-reviews', []);
const hidden = () => load('bc-rev-hide', {});            /* review id -> time the admin removed it */
const revAll = all => { const h = hidden(); return RSEED.concat(mineRevs()).filter(r => all || !h[r.id]).sort((a, b) => b.at - a.at); };
const prodName = (pid, fallback) => (state.menu.concat(EARLY).find(m => m.id === pid) || {}).name || fallback;
const nameOf = r => prodName(r.pid, r.item);
const meName = () => state.user && state.user.role === 'customer' ? state.user.name : null;
const isAdmin = () => !!state.user && state.user.role === 'admin';

/* Older saved ratings have no id or product id: fill them in once, while the product names still match */
(function () {
  const rs = mineRevs();
  if (!rs.some(r => !r.id || !r.pid)) return;
  rs.forEach((r, i) => { r.id ||= 'r' + r.at + '-' + i; r.pid ||= (state.menu.concat(MENU, EARLY).find(m => m.name === r.item) || {}).id || 'n:' + r.item; });
  put('bc-reviews', rs);
})();

const starsOf = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const maskName = n => n.length < 3 ? n[0] + '*' : n[0] + '*'.repeat(Math.min(n.length - 2, 5)) + n[n.length - 1];
const revDate = t => new Date(t).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' });
const stars = n => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${starsOf(n)}</span>`;
const tail = r => `${esc(maskName(r.user))} · ${revDate(r.at)}${r.edited ? ' · edited' : ''}`;

function renderRevs() {
  const all = revAll(), n = all.length, avg = n ? all.reduce((t, r) => t + r.stars, 0) / n : 0;
  const own = new Set(mineRevs().filter(r => r.user === meName()).map(r => r.id));
  $('#revSum').innerHTML = n ? `<span class="stars">★</span> ${avg.toFixed(1)} out of 5 · ${n} review${n === 1 ? '' : 's'}` : 'No reviews yet. Order something and be the first to rate it.';
  $('#revGrid').innerHTML = all.slice(0, 6).map(r => `<article class="card"><div class="in">${stars(r.stars)}<h3>${esc(nameOf(r))}</h3><p>${esc(r.text || 'No comment left.')}</p><small>${tail(r)}</small></div></article>`).join('');
  $('#revTop').innerHTML = n ? `<div class="stats"><div class="stat">Average rating<b>${avg.toFixed(1)} ★</b></div><div class="stat">Reviews<b>${n}</b></div></div>
    <div class="ord">${[5, 4, 3, 2, 1].map(s => { const k = all.filter(r => r.stars === s).length; return `<div class="oh"><span>${s} ★</span><progress value="${k}" max="${n}"></progress><b>${k}</b></div>`; }).join('')}</div>` : '';
  $('#revList').innerHTML = all.map(r => `<article class="ord"><div class="oh"><b>${esc(nameOf(r))}</b>${stars(r.stars)}</div><p>${esc(r.text || 'No comment left.')}</p><small>${tail(r)}</small>${own.has(r.id) ? `<div><button class="mini" data-redit="${r.id}">Edit</button> <button class="mini del" data-rdel="${r.id}">Delete</button></div>` : ''}</article>`).join('') || '<p>No reviews yet.</p>';
}
function afterRev() {
  renderRevs(); renderMenu();
  if ($('#mine').open && meName()) renderMine();
  if (isAdmin() && state.tab === 'reviews') renderAdmin();
}

/* Menu cards show each product's average rating, matched by product id */
const _menu = renderMenu;
renderMenu = function () {
  _menu();
  const all = revAll();
  document.querySelectorAll('#grid .card').forEach(c => {
    const l = all.filter(r => r.pid === c.dataset.pid);
    if (l.length) c.querySelector('h3').insertAdjacentHTML('afterend', `<small><span class="stars">★ ${(l.reduce((t, r) => t + r.stars, 0) / l.length).toFixed(1)}</span> (${l.length})</small>`);
  });
};
/* My orders: completed orders get Rate, or Edit and Delete once rated, for each item */
const _mine = renderMine;
renderMine = function () {
  _mine();
  const orders = load('bc-orders', []), mine = mineRevs(), h = hidden();
  document.querySelectorAll('#mineList .ord').forEach(a => {
    const id = a.querySelector('.oh b').textContent, o = orders.find(x => x.id === id);
    if (!o || statusOf(o) !== 'Completed') return;
    const rows = [...new Map(linesOf(o).map(l => [l.id, l])).values()].map(l => {
      const r = mine.find(x => x.user === state.user.name && x.order === id && x.pid === l.id), nm = esc(prodName(l.id, l.name));
      const act = !r ? `<button class="mini" data-rate="${esc(id)}|${esc(l.id)}">★ Rate</button>`
        : h[r.id] ? '<small>Removed by the shop</small>'
        : `${stars(r.stars)} <button class="mini" data-redit="${r.id}">Edit</button> <button class="mini del" data-rdel="${r.id}">Delete</button>`;
      return `<div class="oh"><span>${nm}</span><span>${act}</span></div>`;
    }).join('');
    a.insertAdjacentHTML('beforeend', `<b>Rate your items</b>${rows}`);
  });
};

let rt;
function openRate(order, pid, r) {
  const o = load('bc-orders', []).find(x => x.id === order), l = o && linesOf(o).find(x => x.id === pid);
  const name = prodName(pid, (r && r.item) || (l && l.name) || 'this item');
  rt = { o: order, pid, name, edit: r && r.id };
  const f = $('#rateForm'); f.reset(); $('#rateErr').textContent = '';
  if (r) { f.elements.stars.value = r.stars; f.elements.text.value = r.text || ''; }
  $('#rateTitle').textContent = r ? `Edit your rating for ${name}` : `Rate ${name}`;
  $('#rateGo').textContent = r ? 'Save changes' : 'Submit rating';
  $('#rate').showModal();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, me = meName();
  if (d.rate && me) { const k = d.rate.indexOf('|'); openRate(d.rate.slice(0, k), d.rate.slice(k + 1)); }
  else if (d.redit && me) { const r = mineRevs().find(x => x.id === d.redit && x.user === me); if (r && !hidden()[r.id]) openRate(r.order, r.pid, r); }
  else if (d.rdel && me) {
    const r = mineRevs().find(x => x.id === d.rdel && x.user === me); if (!r || !confirm('Delete your rating? You can rate this item again afterwards.')) return;
    put('bc-reviews', mineRevs().filter(x => x !== r && x.id !== r.id)); afterRev(); toast('Your rating was deleted');
  }
  else if (d.rhide && isAdmin()) {
    if (!confirm('Remove this review from the shop? You can restore it later.')) return;
    const h = hidden(); h[d.rhide] = Date.now(); put('bc-rev-hide', h); afterRev(); toast('Review removed');
  }
  else if (d.rshow && isAdmin()) { const h = hidden(); delete h[d.rshow]; put('bc-rev-hide', h); afterRev(); toast('Review restored'); }
  else if (d.rf && isAdmin()) { state.rf = d.rf; renderAdmin(); }
});
$('#rateForm').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target), n = +f.get('stars'), err = $('#rateErr'), me = meName(), text = f.get('text').trim();
  if (!me) return err.textContent = 'Sign in as a customer to rate.';
  if (!n) return err.textContent = 'Choose 1 to 5 stars.';
  const all = mineRevs();
  if (rt.edit) {
    const r = all.find(x => x.id === rt.edit && x.user === me);
    if (!r || hidden()[r.id]) return err.textContent = 'This rating is no longer available to edit.';
    r.stars = n; r.text = text; r.edited = Date.now();
  } else {
    const o = load('bc-orders', []).find(x => x.id === rt.o && x.user === me && statusOf(x) === 'Completed' && linesOf(x).some(l => l.id === rt.pid));
    if (!o) return err.textContent = 'You can rate items from your completed orders.';
    if (all.some(r => r.user === me && r.order === rt.o && r.pid === rt.pid)) return err.textContent = 'You already rated this item for this order.';
    all.push({ id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), pid: rt.pid, item: rt.name, user: me, order: rt.o, stars: n, text, at: Date.now() });
  }
  put('bc-reviews', all); $('#rate').close(); afterRev();
  toast(rt.edit ? `Your rating for ${rt.name} was updated` : `Thanks for rating ${rt.name}!`);
});

/* Admin: moderation list */
function revAdminHtml() {
  const h = hidden(), all = revAll(true), live = all.filter(r => !h[r.id]), gone = all.filter(r => h[r.id]), low = live.filter(r => r.stars <= 2);
  const f = state.rf || 'live', list = f === 'low' ? low : f === 'removed' ? gone : live;
  const avg = live.length ? (live.reduce((t, r) => t + r.stars, 0) / live.length).toFixed(1) : '—';
  const chip = (k, t, n) => `<button data-rf="${k}" class="${k === f ? 'on' : ''}" aria-pressed="${k === f}">${t} (${n})</button>`;
  return `<p class="tip">Removing a review hides it on the menu, the home page and the reviews list. The customer cannot post it again for the same item. You can restore it any time.</p>
    <div class="stats"><div class="stat">Average rating<b>${avg} ★</b></div><div class="stat">Published<b>${live.length}</b></div><div class="stat">Low ratings<b>${low.length}</b><small>1 or 2 stars</small></div><div class="stat">Removed<b>${gone.length}</b></div></div>
    <div class="tabs" role="group" aria-label="Review filter">${chip('live', 'Published', live.length)}${chip('low', 'Low ratings', low.length)}${chip('removed', 'Removed', gone.length)}</div>
    <div class="tw">${list.length ? `<table><thead><tr><th>Date</th><th>Product</th><th>Rating</th><th>Comment</th><th>Customer</th><th>Order</th><th></th></tr></thead><tbody>${list.map(r => `<tr><td>${revDate(r.at)}</td><td>${esc(nameOf(r))}</td><td>${stars(r.stars)}</td><td>${esc(r.text || '—')}${r.edited ? ' <small>(edited)</small>' : ''}</td><td>${esc(maskName(r.user))}</td><td>${r.order ? esc(r.order) : '—'}</td><td>${h[r.id] ? `<small>Removed ${fmt(h[r.id])}</small><br><button class="mini" data-rshow="${r.id}">Restore</button>` : `<button class="mini del" data-rhide="${r.id}">Remove</button>`}</td></tr>`).join('')}</tbody></table>` : '<p>Nothing in this list.</p>'}</div>`;
}

window.addEventListener('storage', e => { if (e.key === 'bc-reviews' || e.key === 'bc-rev-hide') afterRev(); });
$('#revBtn').onclick = $('#seeRevs').onclick = () => { renderRevs(); $('#revs').showModal(); };
renderRevs(); renderMenu();
