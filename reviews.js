'use strict';
/* Ratings: customers rate items from completed orders. Names are masked everywhere. */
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
].map(([user, item, stars, text, d]) => ({ user, item, stars, text, at: RB - d * D }));
const revAll = () => RSEED.concat(load('bc-reviews', [])).sort((a, b) => b.at - a.at);
const starsOf = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const maskName = n => n.length < 3 ? n[0] + '*' : n[0] + '*'.repeat(Math.min(n.length - 2, 5)) + n[n.length - 1];
const revDate = t => new Date(t).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' });
const stars = n => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${starsOf(n)}</span>`;
function renderRevs() {
  const all = revAll(), avg = all.reduce((t, r) => t + r.stars, 0) / all.length;
  $('#revSum').innerHTML = `<span class="stars">★</span> ${avg.toFixed(1)} out of 5 · ${all.length} reviews`;
  $('#revGrid').innerHTML = all.slice(0, 6).map(r => `<article class="card"><div class="in">${stars(r.stars)}<h3>${esc(r.item)}</h3><p>${esc(r.text || 'No comment left.')}</p><small>${esc(maskName(r.user))} · ${revDate(r.at)}</small></div></article>`).join('');
  $('#revTop').innerHTML = `<div class="stats"><div class="stat">Average rating<b>${avg.toFixed(1)} ★</b></div><div class="stat">Reviews<b>${all.length}</b></div></div>
    <div class="ord">${[5, 4, 3, 2, 1].map(n => { const k = all.filter(r => r.stars === n).length; return `<div class="oh"><span>${n} ★</span><progress value="${k}" max="${all.length}"></progress><b>${k}</b></div>`; }).join('')}</div>`;
  $('#revList').innerHTML = all.map(r => `<article class="ord"><div class="oh"><b>${esc(r.item)}</b>${stars(r.stars)}</div><p>${esc(r.text || 'No comment left.')}</p><small>${esc(maskName(r.user))} · ${revDate(r.at)}</small></article>`).join('');
}
/* Menu cards show each product's average rating */
const _menu = renderMenu;
renderMenu = function () {
  _menu();
  document.querySelectorAll('#grid .card h3').forEach(h => {
    const l = revAll().filter(r => r.item === h.textContent);
    if (l.length) h.insertAdjacentHTML('afterend', `<small><span class="stars">★ ${(l.reduce((t, r) => t + r.stars, 0) / l.length).toFixed(1)}</span> (${l.length})</small>`);
  });
};
/* My orders: completed orders get a Rate button for each item */
const _mine = renderMine;
renderMine = function () {
  _mine();
  const orders = load('bc-orders', []), done = revAll();
  document.querySelectorAll('#mineList .ord').forEach(a => {
    const id = a.querySelector('.oh b').textContent, o = orders.find(x => x.id === id);
    if (!o || statusOf(o) !== 'Completed') return;
    const rows = [...new Set(o.items.split(/, (?=\d+× )/).map(s => s.replace(/^\d+× /, '')))].map(i => {
      const r = done.find(x => x.user === state.user.name && x.order === id && x.item === i);
      return `<div class="oh"><span>${esc(i)}</span>${r ? stars(r.stars) : `<button class="mini" data-rate="${esc(id)}|${esc(i)}">★ Rate</button>`}</div>`;
    }).join('');
    a.insertAdjacentHTML('beforeend', `<b>Rate your items</b>${rows}`);
  });
};
let rt;
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-rate]'); if (!b) return;
  const k = b.dataset.rate.indexOf('|'); rt = { o: b.dataset.rate.slice(0, k), i: b.dataset.rate.slice(k + 1) };
  $('#rateForm').reset(); $('#rateErr').textContent = ''; $('#rateTitle').textContent = `Rate ${rt.i}`; $('#rate').showModal();
});
$('#rateForm').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target), n = +f.get('stars'), err = $('#rateErr');
  const o = state.user && load('bc-orders', []).find(x => x.id === rt.o && x.user === state.user.name && statusOf(x) === 'Completed' && x.items.includes(rt.i));
  if (!o) return err.textContent = 'You can rate items from your completed orders.';
  if (!n) return err.textContent = 'Choose 1 to 5 stars.';
  const all = load('bc-reviews', []);
  if (!all.some(r => r.user === state.user.name && r.order === rt.o && r.item === rt.i)) all.push({ user: state.user.name, order: rt.o, item: rt.i, stars: n, text: f.get('text').trim(), at: Date.now() });
  put('bc-reviews', all); $('#rate').close(); renderRevs(); renderMenu(); if ($('#mine').open) renderMine();
  toast(`Thanks for rating ${rt.i}!`);
});
$('#revBtn').onclick = $('#seeRevs').onclick = () => $('#revs').showModal();
renderRevs(); renderMenu();
