'use strict';
/* Payment accounts and plan payment. Only masked details are kept, never the security code.
   Plans: upgrade credit, cancellation with a pro-rated refund, auto-renew and live expiry.
   Money rule: revenue = every plan payment − every refund (see `price` and `refund` on each record). */
const conns = () => state.user ? load('bc-pay', {})[state.user.name] || {} : {};
const pm = () => $('#planPay input[name=ppay]:checked').value;
const METHODS = ['Card', 'Bank', 'E-wallet'];
const sid = () => 'SUB-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let pp, pcq = null, watch = null;

function paySync() {
  const c = conns();
  document.querySelectorAll('[data-st]').forEach(el => el.textContent = c[el.dataset.st] ? '✓ ' + c[el.dataset.st] : 'Not connected');
  if (!$('#planPay').open) return;
  $('#ppSlot').replaceChildren(...(c[pm()] ? [] : [$(`#pays form[data-m="${pm()}"]`).cloneNode(true)]));
  $('#ppGo').disabled = !!pp && (pp.price > 0 || $('#ppRenew').checked) && !c[pm()];
}
function connect(e) {
  e.preventDefault();
  const f = e.target, m = f.dataset.m, g = n => (f.elements[n] || { value: '' }).value.trim(), [mm, yy] = g('exp').split('/');
  if (m === 'Card' && new Date(2000 + +yy, +mm) <= new Date()) return toast('That card has expired.');
  const all = load('bc-pay', {});
  (all[state.user.name] ||= {})[m] = `${g('bank')} •••• ${g('num').replace(/\D/g, '').slice(-4)}`.trim(); put('bc-pay', all);
  f.reset(); paySync(); toast(`${g('bank') || 'Card'} connected`);
}

/* What cancelling or upgrading right now would do for this customer */
const worth = o => o.price + (o.credit || 0);
function quote(u, now = Date.now()) {
  const subs = load('bc-subs', []).filter(o => o.user === u);
  const cur = subs.filter(o => o.from <= now && recEnd(o) > now).pop();
  if (!cur) return null;
  const next = subs.filter(o => o.from > now && recEnd(o) > o.from);
  const unused = Math.floor(worth(cur) * (cur.to - now) / (cur.to - cur.from));
  const used = load('bc-orders', []).filter(o => o.user === u && o.placedAt >= cur.from && statusOf(o) !== 'Cancelled').reduce((t, o) => t + (o.free || 0) + (o.pct || 0), 0);
  const nextPaid = next.reduce((t, o) => t + o.price, 0);
  const curRefund = Math.max(0, Math.min(cur.price, unused - used));
  return { cur, next, unused, used, nextPaid, curRefund, refund: curRefund + nextPaid, credit: unused + nextPaid };
}
function buildPurchase(p, cycle) {
  const u = state.user.name, cur = planOf(), same = !!cur && cur.id === p.id, up = !!cur && !same, now = Date.now();
  const list = cycle === 'year' ? p.y : p.m, q = up ? quote(u, now) : null;
  const credit = q ? Math.min(list, q.credit) : 0, extra = q ? Math.max(0, q.credit - list) : 0;
  const from = same ? recEnd(lastOf(u)) : now;
  return { p, cycle, list, credit, extra, price: list - credit, from, to: endOf(from, cycle), up, same, base: cur ? subKey(cur) : '', curName: cur ? cur.name : '', curPay: cur ? `${cur.pay} ${cur.acct}` : '' };
}
function showPay() {
  const y = pp.cycle === 'year';
  $('#ppTitle').textContent = `${pp.p.name} plan`;
  $('#ppInfo').textContent = [`${peso(pp.list)} per ${y ? 'year' : 'month'}`, pp.credit ? `−${peso(pp.credit)} credit for unused time on ${pp.curName}` : '',
    pp.extra ? `${peso(pp.extra)} of extra credit goes back to ${pp.curPay}` : '', `${pp.same ? 'renews' : 'starts'} ${fmt(pp.from)}`, `valid until ${fmt(pp.to)}`].filter(Boolean).join(' · ');
  $('#ppGo').textContent = pp.price ? `Pay ${peso(pp.price)}` : 'Upgrade at no charge';
}
function payPlan(p) {
  pp = buildPurchase(p, state.cycle);
  const c = conns(); $(`#planPay input[name=ppay][value="${METHODS.find(m => c[m]) || 'Card'}"]`).checked = true;
  $('#ppRenew').checked = true;
  $('#planPay').showModal(); showPay(); paySync();
}
$('#ppGo').onclick = () => {
  const u = state.user && state.user.name; if (!u) return;
  const fresh = buildPurchase(pp.p, pp.cycle), m = pm(), c = conns(), renew = $('#ppRenew').checked;
  if (fresh.base !== pp.base || fresh.same !== pp.same || fresh.up !== pp.up || (pp.same && fresh.from !== pp.from)) {
    pp = fresh; showPay(); paySync(); return toast('Your plan changed in the meantime. Check the updated amount.');
  }
  if ((pp.price > 0 || renew) && !c[m]) return;
  const subs = load('bc-subs', []), now = Date.now(), from = pp.same ? pp.from : now;
  if (pp.up) subs.forEach(o => {
    if (o.user !== u) return;
    if (o.from <= now && recEnd(o) > now) {                 /* running period: stop it now, its unused value became the credit */
      o.end = now; o.upgradedTo = pp.p.id;
      if (pp.extra) { o.refund = (o.refund || 0) + pp.extra; o.refundAt = now; }
    } else if (o.from > now && recEnd(o) > o.from) { o.end = o.from; o.credited = true; }   /* paid-ahead period: voided, its price became credit */
  });
  subs.push({ sid: sid(), user: u, id: pp.p.id, cycle: pp.cycle, price: pp.price, list: pp.list, credit: pp.credit || undefined, pay: c[m] ? m : '—', acct: c[m] || '—',
    kind: pp.up ? 'Upgrade' : pp.same ? 'Renewal' : 'New', renew, at: now, from, to: endOf(from, pp.cycle) });
  put('bc-subs', subs); $('#planPay').close(); watch = null; refreshPlans();
  toast(`${pp.up ? 'Upgraded to' : pp.same ? 'Renewed' : 'Started'} ${pp.p.name}: ${pp.price ? `paid ${peso(pp.price)} via ${m}` : 'no charge'}${pp.credit ? ` after ${peso(pp.credit)} credit` : ''}. Active until ${fmt(endOf(from, pp.cycle))}.`);
};

/* Cancel, refund and auto-renew */
function openCancel() {
  const u = state.user.name; pcq = quote(u); if (!pcq) return refreshPlans();
  const { cur, unused, used, nextPaid, refund } = pcq, last = lastOf(u), end = recEnd(last);
  $('#pcTitle').textContent = `Cancel your ${(PLANS.find(p => p.id === cur.id) || {}).name} plan`;
  $('#pcBody').innerHTML = `<p>You have paid until ${fmt(end)}.${last.renew ? ' It renews automatically on that date.' : ''}</p>
    <div class="ord"><b>If you cancel now</b><small>Unused time: ${peso(unused)}<br>Free coffees and discounts already used: −${peso(used)}<br>${nextPaid ? `Paid-ahead renewal: +${peso(nextPaid)}<br>` : ''}Refund: <b>${peso(refund)}</b>${refund ? ` to ${esc(cur.pay)} ${esc(cur.acct)}` : ''}<br>Plan benefits stop right away.</small></div>`;
  $('#pcStop').hidden = !last.renew; $('#pcStop').textContent = `Stop renewing, keep my plan until ${fmt(end)}`;
  $('#pcNow').textContent = refund ? `Cancel now and refund ${peso(refund)}` : 'Cancel now (no refund due)';
  $('#planCancel').showModal();
}
function setRenew(on) {
  const subs = load('bc-subs', []), last = lastIn(subs, state.user.name);
  if (!last || last.end != null) return false;
  if (on) {
    const c = conns(), m = c[last.pay] ? last.pay : METHODS.find(x => c[x]);
    if (!m) { toast('Connect a payment account first (payments icon), then turn auto-renew on.'); return false; }
    last.pay = m; last.acct = c[m]; delete last.renewFailed;
  }
  last.renew = on; put('bc-subs', subs); watch = null; refreshPlans();
  toast(on ? `Auto-renew is on. We will charge ${last.pay} ${last.acct} on ${fmt(last.to)}.` : `Auto-renew is off. Your plan ends on ${fmt(last.to)}.`);
  return true;
}
$('#pcStop').onclick = () => { $('#planCancel').close(); setRenew(false); };
$('#pcNow').onclick = () => {
  const u = state.user.name, now = Date.now(), fresh = quote(u, now);
  $('#planCancel').close();
  if (!fresh) return refreshPlans();
  const q = pcq && subKey(pcq.cur) === subKey(fresh.cur) ? pcq : fresh;   /* keep the amount the customer was shown */
  const subs = load('bc-subs', []);
  subs.forEach(o => {
    if (o.user !== u) return;
    if (o.from <= now && recEnd(o) > now) {
      o.end = now; o.cancelled = now; o.renew = false;
      if (q.curRefund) { o.refund = (o.refund || 0) + q.curRefund; o.refundAt = now; }
    } else if (o.from > now && recEnd(o) > o.from) { o.end = o.from; o.cancelled = now; o.renew = false; o.refund = (o.refund || 0) + o.price; o.refundAt = now; }
  });
  put('bc-subs', subs); watch = null; refreshPlans();
  toast(q.refund ? `Plan cancelled. ${peso(q.refund)} refunded to ${q.cur.pay} ${q.cur.acct}.` : 'Plan cancelled. No refund was due.');
};

/* Charge due renewals. Runs for every customer, as a server would, so a plan renews even if its owner is not on the site. */
function renewDue(now = Date.now()) {
  const subs = load('bc-subs', []), pays = load('bc-pay', {}); let changed = false;
  [...new Set(subs.map(o => o.user))].forEach(u => {
    for (let k = 0; k < 36; k++) {
      const last = lastIn(subs, u), p = last && PLANS.find(x => x.id === last.id);
      if (!last || !last.renew || last.end != null || last.to > now || !p) break;
      const acct = (pays[u] || {})[last.pay];
      if (!acct) { last.renew = false; last.renewFailed = last.to; changed = true; break; }
      const price = last.cycle === 'year' ? p.y : p.m;
      subs.push({ sid: sid(), user: u, id: p.id, cycle: last.cycle, price, list: price, pay: last.pay, acct, kind: 'Auto-renewal', renew: true, at: last.to, from: last.to, to: endOf(last.to, last.cycle) });
      changed = true;
    }
  });
  if (changed) put('bc-subs', subs);
  return changed;
}
/* Redraw everything that depends on the plan */
function refreshPlans() {
  const n = state.cart.length, u = state.user;
  renderPlans(); renderMenu(); renderCart();
  if (state.cart.length < n) toast('Your plan ended, so early-access items were removed from your order.');
  if (u && u.role === 'customer' && $('#prof').open) renderProfile();
  if (u && u.role === 'admin' && state.tab !== 'products') renderAdmin();
}
/* Every second: charge renewals, and notice plans that start, renew, end or change, in any tab */
function planWatch() {
  const now = Date.now(); renewDue(now);
  const subs = load('bc-subs', []), mine = planOf(), who = state.user ? state.user.name : '';
  const key = who + '|' + subs.length + '|' + subs.filter(o => o.from <= now && recEnd(o) > now).map(subKey).sort().join();
  if (watch && watch.key !== key) {
    if (watch.who === who && watch.plan && !mine) toast(`Your ${watch.plan} plan has ended.`);
    refreshPlans();
  }
  watch = { key, who, plan: mine && mine.name };
}

/* Admin: subscribers and every plan payment */
function subsHtml() {
  const subs = load('bc-subs', []), now = Date.now(), f = state.sf || 'all', WEEK = 7 * 864e5;
  const rows = [...new Set(subs.map(o => o.user))].map(u => {
    const mine = subs.filter(o => o.user === u), cur = mine.filter(o => o.from <= now && recEnd(o) > now).pop(), last = lastIn(subs, u) || mine[mine.length - 1];
    return { u, last, cur, st: cur ? 'Active' : last.end != null ? 'Cancelled' : 'Expired', p: PLANS.find(x => x.id === (cur || last).id) || { name: (cur || last).id },
      since: Math.min(...mine.map(o => o.at)), net: mine.reduce((t, o) => t + o.price - (o.refund || 0), 0) };
  }).sort((a, b) => (a.st === 'Active' ? 0 : 1) - (b.st === 'Active' ? 0 : 1) || b.since - a.since);
  const act = rows.filter(r => r.st === 'Active'), shown = rows.filter(r => f === 'all' || r.st === f);
  const stat = (t, v, s) => `<div class="stat">${t}<b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const chip = (k, t, n) => `<button data-sf="${k}" class="${k === f ? 'on' : ''}" aria-pressed="${k === f}">${t} (${n})</button>`;
  const endTxt = r => r.st === 'Active' ? (r.last.renew ? `Renews ${fmt(r.last.to)}` : `Ends ${fmt(r.last.to)}`) : `Ended ${fmt(recEnd(r.last))}`;
  const hist = subs.slice().sort((a, b) => b.at - a.at).slice(0, 100);
  return `<div class="stats">${stat('Active subscribers', act.length)}${stat('Auto-renewing', act.filter(r => r.last.renew).length)}${stat('Ending within 7 days', act.filter(r => !r.last.renew && r.last.to - now <= WEEK).length, 'not renewing')}${stat('Net plan revenue', peso(rows.reduce((t, r) => t + r.net, 0)), 'after refunds')}</div>
    <div class="tabs" role="group" aria-label="Subscriber filter">${chip('all', 'All', rows.length)}${chip('Active', 'Active', act.length)}${chip('Expired', 'Expired', rows.filter(r => r.st === 'Expired').length)}${chip('Cancelled', 'Cancelled', rows.filter(r => r.st === 'Cancelled').length)}</div>
    <div class="tw">${shown.length ? `<table><thead><tr><th>Customer</th><th>Plan</th><th>Billing</th><th>Status</th><th>Subscribed</th><th>Period</th><th>Auto-renew</th><th>Paid (net)</th><th>Account</th></tr></thead><tbody>${shown.map(r => `<tr><td>${esc(r.u)}</td><td>${esc(r.p.name)}</td><td>${r.last.cycle === 'year' ? 'Yearly' : 'Monthly'}</td><td>${badge(r.st)}</td><td>${fmt(r.since)}</td><td>${endTxt(r)}${r.st === 'Cancelled' && r.last.refund ? `<br><small>refunded ${peso(r.last.refund)}</small>` : ''}</td><td>${r.st === 'Active' ? (r.last.renew ? 'On' : 'Off') : '—'}${r.last.renewFailed ? '<br><small>renewal failed</small>' : ''}</td><td>${peso(r.net)}</td><td>${esc(r.last.pay)} ${esc(r.last.acct || '')}</td></tr>`).join('')}</tbody></table>` : '<p>No subscribers in this list yet. Customers appear here after they buy a plan.</p>'}</div>
    <div class="tw gap"><h3>Plan payments</h3>${hist.length ? `<table><thead><tr><th>Date</th><th>Customer</th><th>Plan</th><th>Type</th><th>Billing</th><th>Charged</th><th>Credit used</th><th>Refunded</th><th>Account</th></tr></thead><tbody>${hist.map(o => `<tr><td>${fmt(o.at)}</td><td>${esc(o.user)}</td><td>${esc((PLANS.find(x => x.id === o.id) || { name: o.id }).name)}</td><td>${esc(o.kind || 'New')}</td><td>${o.cycle === 'year' ? 'Yearly' : 'Monthly'}</td><td>${peso(o.price)}</td><td>${o.credit ? peso(o.credit) : '—'}</td><td>${o.refund ? peso(o.refund) + `<br><small>${fmt(o.refundAt)}</small>` : '—'}</td><td>${esc(o.pay)} ${esc(o.acct || '')}</td></tr>`).join('')}</tbody></table>` : '<p>No plan payments yet.</p>'}</div>`;
}

$('#payBtn').onclick = () => { paySync(); $('#pays').showModal(); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.pcancel) openCancel();
  else if (b.dataset.sf) { state.sf = b.dataset.sf; renderAdmin(); }
});
document.addEventListener('change', e => {
  if (e.target.name === 'ppay' || e.target.id === 'ppRenew') paySync();
  else if (e.target.id === 'autoRenew' && !setRenew(e.target.checked)) e.target.checked = !e.target.checked;
});
document.addEventListener('submit', e => { if (e.target.dataset.m) connect(e); });
window.addEventListener('storage', e => { if (e.key === 'bc-subs' || e.key === 'bc-pay') { watch = null; refreshPlans(); } });
if (renewDue()) refreshPlans();
planWatch();
setInterval(planWatch, 1000);
