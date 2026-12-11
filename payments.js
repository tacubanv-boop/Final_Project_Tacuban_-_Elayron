'use strict';
/* Payment accounts and plan payment. Only masked details are kept, never the security code. */
const conns = () => state.user ? load('bc-pay', {})[state.user.name] || {} : {};
const pm = () => $('#planPay input:checked').value;
let pp;
function paySync() {
  const c = conns();
  document.querySelectorAll('[data-st]').forEach(el => el.textContent = c[el.dataset.st] ? '✓ ' + c[el.dataset.st] : 'Not connected');
  if (!$('#planPay').open) return;
  $('#ppSlot').replaceChildren(...(c[pm()] ? [] : [$(`#pays form[data-m="${pm()}"]`).cloneNode(true)]));
  $('#ppGo').disabled = !c[pm()];
}
function connect(e) {
  e.preventDefault();
  const f = e.target, m = f.dataset.m, g = n => (f.elements[n] || { value: '' }).value.trim(), [mm, yy] = g('exp').split('/');
  if (m === 'Card' && new Date(2000 + +yy, +mm) <= new Date()) return toast('That card has expired.');
  const all = load('bc-pay', {});
  (all[state.user.name] ||= {})[m] = `${g('bank')} •••• ${g('num').replace(/\D/g, '').slice(-4)}`.trim(); put('bc-pay', all);
  f.reset(); paySync(); toast(`${g('bank') || 'Card'} connected`);
}
function payPlan(p) {
  const y = state.cycle === 'year', price = y ? p.y : p.m, cur = planOf(), same = cur && cur.id === p.id;
  const from = same ? Math.max(...load('bc-subs', []).filter(o => o.user === state.user.name).map(o => o.to)) : Date.now(), to = endOf(from, state.cycle);
  pp = { p, price, from, to, cycle: state.cycle };
  $('#ppTitle').textContent = `${p.name} plan`;
  $('#ppInfo').textContent = `${peso(price)} per ${y ? 'year' : 'month'} · ${same ? 'renews' : 'starts'} ${fmt(from)} · valid until ${fmt(to)}`;
  $('#ppGo').textContent = `Pay ${peso(price)}`;
  const c = conns(); $(`#planPay input[value="${['Card', 'Bank', 'E-wallet'].find(m => c[m]) || 'Card'}"]`).checked = true;
  $('#planPay').showModal(); paySync();
}
$('#ppGo').onclick = () => {
  const m = pm(), subs = load('bc-subs', []);
  subs.push({ user: state.user.name, id: pp.p.id, cycle: pp.cycle, price: pp.price, pay: m, acct: conns()[m], at: Date.now(), from: pp.from, to: pp.to });
  put('bc-subs', subs); $('#planPay').close(); renderPlans(); renderMenu(); renderCart();
  toast(`Paid ${peso(pp.price)} via ${m}. ${pp.p.name} plan active until ${fmt(pp.to)}.`);
};
$('#payBtn').onclick = () => { paySync(); $('#pays').showModal(); };
document.addEventListener('change', e => { if (e.target.name === 'ppay') paySync(); });
document.addEventListener('submit', e => { if (e.target.dataset.m) connect(e); });
