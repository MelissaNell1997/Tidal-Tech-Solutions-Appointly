/* ═══════════════════════════════════════════════════════════════
   Appointly ↔ Office Buddy
   - Admin: "Quotes & invoices" tab runs Office Buddy (same login, same database)
   - Admin: Quote / Invoice buttons on every booking, and on every client
   - Client: "Documents" tab shows their quotes and invoices, with a PDF download
   ═══════════════════════════════════════════════════════════════ */

/* ───────── Admin: Office Buddy tab ───────── */
const OB_URL = 'office/?v=16';
let _obLoaded = false, _obQueue = [];

function _obFrame(){ return document.getElementById('ob-frame'); }
function openOffice(){
  const f = _obFrame(); if (!f) return;
  if (!f.getAttribute('src')) f.setAttribute('src', OB_URL + (_obView && _obView !== 'dashboard' ? '#go=' + _obView : ''));
}
function _obSend(msg){
  openOffice();
  if (_obLoaded) _obFrame().contentWindow.postMessage(msg, location.origin);
  else _obQueue.push(msg);
}
window.addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.ob === 'route') { if (!document.body.classList.contains('ob-on')) return; if (e.data.v === 'dash') { admGo('dashboard'); return; } admMark(OB_SIDE[e.data.v] || null); return; }
  if (e.data.ob !== 'loaded') return;
  _obLoaded = true;
  const q = _obQueue.splice(0); q.forEach(m => _obFrame().contentWindow.postMessage(m, location.origin));
});

// One tap on a booking → a quote or invoice for that client, already filled in
function obFromBooking(id, kind){
  const a = (S.appointments || []).find(x => String(x.id) === String(id)); if (!a) return;
  const dept = (typeof deptById === 'function') ? deptById(a.departmentId).name : '';
  const desc = [a.reason, dept ? `Meeting with ${dept} on ${fmtDate(a.date)}` : ''].filter(Boolean).join(' · ');
  showTab('admin-office');
  _obSend({ ob:'doc', kind, user_id:a.user_id || null, email:a.email || '', name:a.name || '', phone:a.phone || '', company:a.company || '', description:desc });
  toast(kind === 'quote' ? 'Opening a new quote…' : 'Opening a new invoice…', 'success');
}
function obOpenClient(c){
  showTab('admin-office');
  _obSend({ ob:'client', user_id:c.user_id || null, email:c.email || '', name:c.name || '', phone:c.phone || '', company:c.company || '' });
}

/* ───────── One admin menu for Appointly + Office Buddy ───────── */
const OB_SIDE = { agreements:'agreements', agreement:'agreements', dash:'dashboard', quotes:'quotes', quote:'quotes', invoices:'invoices', invoice:'invoices', clients:'clients', client:'clients', payments:'payments', sales:'sales', profile:'profile' };
let _obView = 'dash';
function admMark(key){
  document.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('on', b.dataset.side === key));
  const more = ['agreements','clients','payments','sales','profile'].includes(key);
  document.querySelectorAll('#bottom-nav-admin [data-side="more"]').forEach(b => b.classList.toggle('on', more));
}
function admGo(key){
  if (key === 'dashboard') { showTab('admin-home'); admMark('dashboard'); return; }
  if (key === 'team')      { showTab('admin-team'); admMark('team'); return; }
  if (key === 'bookings')  { showTab('admin-schedule'); admMark('bookings'); return; }
  _obView = key;
  showTab('admin-office'); admMark(key);
  _obSend({ ob:'go', v:key });
}

/* Money summary on the Dashboard (from Office Buddy) */
async function renderAdminMoney(){
  const el = id => document.getElementById(id); if (!el('adm-m-out')) return;
  try {
    const [i, l, p, q] = await Promise.all([
      _supa.from('ob_invoices').select('id,invoice_date,vat_enabled,vat_rate'),
      _supa.from('ob_line_items').select('invoice_id,quote_id,qty,unit_price'),
      _supa.from('ob_payments').select('invoice_id,amount,payment_date'),
      _supa.from('ob_quotes').select('id,status'),
    ]);
    if ([i, l, p, q].some(r => r.error)) return;
    const month = todayStr().slice(0, 7), lines = l.data || [], pays = p.data || [];
    let out = 0, billed = 0;
    (i.data || []).forEach(inv => {
      const sub = lines.filter(x => x.invoice_id === inv.id).reduce((t, x) => t + (+x.qty || 0) * (+x.unit_price || 0), 0);
      const tot = sub + (inv.vat_enabled ? Math.round(sub * (+inv.vat_rate || 15)) / 100 : 0);
      const paid = pays.filter(x => x.invoice_id === inv.id).reduce((t, x) => t + (+x.amount || 0), 0);
      out += Math.max(tot - paid, 0); if (String(inv.invoice_date).slice(0, 7) === month) billed += tot;
    });
    el('adm-m-out').textContent = money(out);
    el('adm-m-billed').textContent = money(billed);
    el('adm-m-paid').textContent = money(pays.filter(x => String(x.payment_date).slice(0, 7) === month).reduce((t, x) => t + (+x.amount || 0), 0));
    el('adm-m-quotes').textContent = (q.data || []).filter(x => x.status === 'sent' || x.status === 'draft').length;
  } catch (e) { console.warn('money summary', e); }
}

/* ───────── Client: Documents tab ───────── */
const DOCS = { filter:'invoices', loaded:false, biz:null, client:null, invoices:[], quotes:[], lines:[], payments:[] };
const money = n => 'R ' + (Math.round((+n || 0) * 100) / 100).toLocaleString('en-ZA', { minimumFractionDigits:2, maximumFractionDigits:2 });
const dShort = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-ZA', { day:'numeric', month:'short', year:'numeric' }) : '';

function setDocFilter(f){
  DOCS.filter = f;
  document.querySelectorAll('[data-docfilter]').forEach(b => b.classList.toggle('active', b.dataset.docfilter === f));
  _drawDocs();
}
async function renderDocs(){
  const list = document.getElementById('doc-list');
  if (!DOCS.loaded) list.innerHTML = '<p class="fine">Loading your documents…</p>';
  try {
    const [b, c, i, q, l, p] = await Promise.all([
      _supa.from('ob_business').select('*').limit(1).maybeSingle(),
      _supa.from('ob_clients').select('*'),
      _supa.from('ob_invoices').select('*').order('invoice_date', { ascending:false }),
      _supa.from('ob_quotes').select('*').order('quote_date', { ascending:false }),
      _supa.from('ob_line_items').select('*').order('sort_order'),
      _supa.from('ob_payments').select('*'),
    ]);
    const err = [b, c, i, q, l, p].find(r => r.error); if (err) throw err.error;
    Object.assign(DOCS, { loaded:true, biz:b.data || {}, client:(c.data || [])[0] || null, invoices:i.data || [], quotes:q.data || [], lines:l.data || [], payments:p.data || [] });
    _drawDocs();
  } catch (e) {
    console.error(e);
    list.innerHTML = `<div class="card"><p class="fine">We couldn't load your documents right now. Please try again in a moment.</p></div>`;
  }
}
function _totals(doc, kind){
  const fk = kind === 'invoice' ? 'invoice_id' : 'quote_id';
  const lines = DOCS.lines.filter(x => x[fk] === doc.id);
  const sub = lines.reduce((t, x) => t + (+x.qty || 0) * (+x.unit_price || 0), 0);
  const vat = doc.vat_enabled ? Math.round(sub * (+doc.vat_rate || 15)) / 100 : 0;
  const total = sub + vat;
  const paid = kind === 'invoice' ? DOCS.payments.filter(x => x.invoice_id === doc.id).reduce((t, x) => t + (+x.amount || 0), 0) : 0;
  return { lines, sub, vat, total, paid, bal:Math.max(total - paid, 0) };
}
const invNo = i => (DOCS.biz && DOCS.biz.invoice_prefix || '') + i.invoice_no;
function _drawDocs(){
  const list = document.getElementById('doc-list'), sum = document.getElementById('doc-summary');
  const inv = DOCS.invoices.map(i => ({ i, t:_totals(i, 'invoice') }));
  const owed = inv.reduce((s, x) => s + x.t.bal, 0);
  const openQ = DOCS.quotes.filter(q => q.status === 'sent' || q.status === 'draft').length;
  sum.innerHTML = (DOCS.invoices.length || DOCS.quotes.length) ? `<div class="doc-sum">
    <div><span>Outstanding</span><b style="color:${owed > 0 ? 'var(--sun3)' : '#4ade80'}">${money(owed)}</b></div>
    <div><span>Invoices</span><b>${DOCS.invoices.length}</b></div>
    <div><span>Quotes waiting</span><b>${openQ}</b></div></div>` : '';
  if (DOCS.filter === 'invoices') {
    list.innerHTML = inv.length ? inv.map(({ i, t }) => {
      const st = t.total > 0 && t.bal <= 0 ? ['Paid', 'chip-green'] : t.paid > 0 ? ['Part paid', 'chip-gold'] : ['Outstanding', 'chip-gold'];
      return `<div class="doc-card" onclick="openDoc('invoice','${i.id}')"><div><div class="doc-t">Invoice ${esc(invNo(i))}</div>
        <div class="doc-m">${esc(dShort(i.invoice_date))}${i.description ? ' · ' + esc(i.description) : ''}</div></div>
        <div><div class="doc-amt">${money(t.total)}</div><span class="chip ${st[1]}">${st[0]}</span></div></div>`;
    }).join('') : `<div class="card"><p class="fine">No invoices yet. When Tidal Tech Solutions bills you, your invoices will show up here.</p></div>`;
  } else {
    const qs = DOCS.quotes;
    const lab = { draft:['Waiting', 'chip-gold'], sent:['Waiting for you', 'chip-gold'], accepted:['Accepted', 'chip-green'], declined:['Declined', 'chip-navy'] };
    list.innerHTML = qs.length ? qs.map(q => {
      const t = _totals(q, 'quote'), st = lab[q.status] || lab.sent;
      return `<div class="doc-card" onclick="openDoc('quote','${q.id}')"><div><div class="doc-t">Quote Q${esc(q.quote_no)}</div>
        <div class="doc-m">${esc(dShort(q.quote_date))}${q.valid_until ? ' · valid until ' + esc(dShort(q.valid_until)) : ''}${q.description ? ' · ' + esc(q.description) : ''}</div></div>
        <div><div class="doc-amt">${money(t.total)}</div><span class="chip ${st[1]}">${st[0]}</span></div></div>`;
    }).join('') : `<div class="card"><p class="fine">No quotes yet.</p></div>`;
  }
}

let _docHTML = '', _docTitle = '';
function openDoc(kind, id){
  const d = (kind === 'invoice' ? DOCS.invoices : DOCS.quotes).find(x => x.id === id); if (!d) return;
  const t = _totals(d, kind), B = DOCS.biz || {}, C = DOCS.client || {};
  const title = kind === 'invoice' ? (d.vat_enabled ? 'TAX INVOICE' : 'INVOICE') : 'QUOTATION';
  const no = kind === 'invoice' ? invNo(d) : 'Q' + d.quote_no;
  const date = kind === 'invoice' ? d.invoice_date : d.quote_date;
  const pays = kind === 'invoice' ? DOCS.payments.filter(x => x.invoice_id === d.id) : [];
  const rows = t.lines.map(x => `<tr><td>${esc(x.description || '')}</td><td class="r">${+x.qty}</td><td class="r">${money(x.unit_price)}</td><td class="r">${money((+x.qty || 0) * (+x.unit_price || 0))}</td></tr>`).join('');
  const bank = kind === 'invoice' && B.bank_name ? `<div class="box"><b>Banking details</b><br>${esc(B.bank_name)} · ${esc(B.account_name || B.business_name || '')}<br>Account ${esc(B.account_no || '')}${B.branch_code ? ' · Branch ' + esc(B.branch_code) : ''}<br>Reference: ${esc(no)}</div>` : '';
  const terms = kind === 'invoice' ? B.terms : B.quote_terms;
  _docTitle = `${title} ${no} – ${B.business_name || 'Tidal Tech Solutions'}`;
  const L = s => s ? esc(s) + '<br>' : '';
  const kv = (k, v, b) => v ? `<dt>${k}</dt><dd>${b ? '<b>' + esc(v) + '</b>' : esc(v)}</dd>` : '';
  const bankBox = kind === 'invoice' && (B.bank_name || B.account_no)
    ? `<div class="pp-bank"><span class="pp-lbl">Banking details</span><dl>${kv('Account name', B.account_name || B.business_name)}${kv('Bank', B.bank_name)}${kv('Account no.', B.account_no)}${kv('Branch code', B.branch_code)}${kv('Reference', no, true)}</dl></div>`
    : `<div class="pp-bank"><span class="pp-lbl">Payment</span><p>${kind === 'invoice' ? 'Please use this reference when you pay' : 'Banking details are supplied with your invoice.'}<br>Reference: <b>${esc(no)}</b></p></div>`;
  let n = 0;
  const items = t.lines.map(x => `<tr><td class="pp-n">${++n}</td><td>${esc(x.description || '') || '<span class="pp-mute">—</span>'}</td><td class="num">${+x.qty}</td><td class="num">${money(x.unit_price)}</td><td class="num">${money((+x.qty || 0) * (+x.unit_price || 0))}</td></tr>`).join('');
  const tots = [
    ...(d.vat_enabled ? [`<tr><td>Subtotal (excl. VAT)</td><td>${money(t.sub)}</td></tr>`, `<tr><td>VAT ${+d.vat_rate || 15}%</td><td>${money(t.vat)}</td></tr>`] : []),
    kind === 'invoice' ? `<tr class="${pays.length ? 'tot' : 'bal'}"><td>${pays.length ? 'TOTAL' : 'BALANCE DUE'}</td><td>${money(t.total)}</td></tr>` : `<tr class="bal"><td>QUOTE TOTAL</td><td>${money(t.total)}</td></tr>`,
    ...pays.map(p => `<tr class="pd"><td>Less: ${esc(p.reference || 'Payment')} (${esc(dShort(p.payment_date))})</td><td>-${money(p.amount)}</td></tr>`),
    ...(kind === 'invoice' && pays.length ? [`<tr class="bal"><td>BALANCE DUE</td><td>${money(t.bal)}</td></tr>`] : []),
  ].join('');
  _docHTML = `<div class="paper pp">
    <div class="pp-hd"><img class="pp-logo" src="${location.origin}/office/logo-full.png?v=2" alt="Tidal Tech Solutions"><div class="pp-ttl"><div class="pp-kind">${title}</div><div class="pp-no">No. ${esc(no)}</div></div></div><div class="pp-rule"></div>
    <div class="pp-body"><div class="pp-info">
      <div><span class="pp-lbl">From</span><b>${esc(B.business_name || 'Tidal Tech Solutions')}</b><p>${L(B.owner_name)}${L(B.phone)}${L(B.email)}tidaltech.co.za${B.vat_number ? '<br>VAT No: ' + esc(B.vat_number) : ''}</p></div>
      <div><span class="pp-lbl">${kind === 'invoice' ? 'Bill to' : 'Quote for'}</span><b>${esc(C.name || '')}</b><p>${C.contact_person ? 'Attn: ' + esc(C.contact_person) + '<br>' : ''}${L(C.phone)}${L(C.email)}${C.customer_code ? 'Account: ' + esc(C.customer_code) : ''}</p></div>
      <div class="pp-meta"><span class="pp-lbl">Details</span><dl><dt>${kind === 'invoice' ? 'Invoice no.' : 'Quote no.'}</dt><dd>${esc(no)}</dd><dt>Date</dt><dd>${esc(dShort(date))}</dd>${kind === 'quote' && d.valid_until ? `<dt>Valid until</dt><dd>${esc(dShort(d.valid_until))}</dd>` : ''}</dl></div>
    </div>
    ${d.description || d.notes ? `<div class="pp-desc"><span class="pp-lbl">Description</span>${d.description ? `<p class="pp-dt">${esc(d.description)}</p>` : ''}${d.notes ? `<p>${esc(d.notes).replace(/\n/g, '<br>')}</p>` : ''}</div>` : ''}
    <table class="pp-items"><thead><tr><th class="pp-n">#</th><th>Service</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead><tbody>${items || '<tr><td colspan="5" class="pp-mute">—</td></tr>'}</tbody></table>
    <div class="pp-sum">${bankBox}<table class="pp-tot">${tots}</table></div>
    ${terms ? `<div class="pp-terms"><span class="pp-lbl">Terms &amp; conditions</span><p>${esc(terms).replace(/\n/g, '<br>')}</p></div>` : ''}
    </div><div class="pp-foot"><b>Thank you for your business</b><span>tidaltech.co.za · Creating waves of innovation</span></div></div>`;
  document.getElementById('doc-view').innerHTML = `<style>${DOC_CSS}</style>` + _docHTML;
  openModal('doc-modal');
}
const DOC_CSS = `/* ═══ Tidal Tech document design (quotes, invoices, statements) ═══ */
.paper.pp{padding:0!important;overflow:hidden;border-top:0!important;border-radius:10px;font-family:Helvetica,Arial,sans-serif;color:#141414;font-size:13px;line-height:1.5;background:#fff}
.pp-hd{background:#000;display:flex;align-items:center;justify-content:space-between;gap:18px;padding:16px 34px}
.pp-logo{height:128px;width:auto;display:block;margin-left:-8px}
.pp-ttl{text-align:right}
.pp-kind{color:#fff;font-size:clamp(22px,3.6vw,32px);font-weight:800;letter-spacing:.14em;line-height:1}
.pp-no{color:#ff8a1f;font-weight:700;font-size:14px;margin-top:10px;letter-spacing:.04em}
.pp-rule{height:5px;background:linear-gradient(90deg,#e85d04,#f5a623,#f5c842,#00c9b1,#00b4d8)}
.pp-body{padding:30px 34px 8px}
.pp-lbl{display:block;color:#d9480f;font-size:10.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;margin-bottom:7px}
.pp-info{display:grid;grid-template-columns:1fr 1fr 1fr;gap:24px;padding-bottom:22px;border-bottom:1px solid #ebe6df}
.pp-info b{font-size:15px;display:block;margin-bottom:3px}.pp-info p{margin:0;color:#666;font-size:12.5px;line-height:1.6}
.pp-meta dl,.pp-bank dl{display:grid;grid-template-columns:auto 1fr;gap:5px 14px;margin:0;font-size:12.5px}
.pp-meta dt,.pp-bank dt{color:#777}.pp-meta dd,.pp-bank dd{margin:0;text-align:right;font-weight:700}
.pp-bank dd{text-align:left;font-weight:500}
.pp-desc{padding:20px 0 4px}.pp-desc p{margin:0 0 4px;color:#555}.pp-desc .pp-dt{color:#141414;font-weight:700;font-size:14px}
.pp-items{width:100%;border-collapse:collapse;margin-top:22px;font-size:13px}
.pp-items th{background:#111;color:#fff;text-align:left;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;padding:10px 12px;font-weight:700}
.pp-items th:first-child{border-radius:6px 0 0 6px}.pp-items th:last-child{border-radius:0 6px 6px 0}
.pp-items td{padding:11px 12px;border-bottom:1px solid #eee}.pp-items tbody tr:nth-child(even) td{background:#fcfaf7}
.pp-items .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.pp-items td.num:last-child{font-weight:700}
.pp-items .pp-n{width:28px;color:#999}.pp-items .grp td{background:#f8f5f1;color:#d9480f;font-weight:700;font-size:11px;letter-spacing:.08em}
.pp-mute{color:#aaa}
.pp-sum{display:flex;justify-content:space-between;align-items:flex-start;gap:24px;margin-top:20px}
.pp-bank{flex:1;max-width:340px;background:#f8f5f1;border-radius:10px;padding:14px 16px}.pp-bank p{margin:0;color:#666;font-size:12.5px;line-height:1.6}
.pp-tot{min-width:290px;border-collapse:collapse;font-size:13px}
.pp-tot td{vertical-align:middle;padding:8px 12px;border-bottom:1px solid #eee}.pp-tot td:last-child{text-align:right;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.pp-tot tr.tot td{font-weight:800;font-size:14px}.pp-tot tr.pd td{color:#1d8a55}
.pp-tot tr.bal td{background:#000;color:#fff;border:0;padding:14px 16px;font-weight:800;letter-spacing:.06em;font-size:12.5px}
.pp-tot tr.bal td:first-child{border-radius:8px 0 0 8px}.pp-tot tr.bal td:last-child{border-radius:0 8px 8px 0;color:#ff8a1f;font-size:20px;letter-spacing:0}
.pp-terms{margin-top:26px;padding-top:18px;border-top:1px solid #ebe6df}.pp-terms p{margin:0;color:#666;font-size:12px}
.pp-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:22px}
.pp-tiles div{background:#f8f5f1;border-radius:10px;padding:12px 14px}.pp-tiles small{display:block;color:#777;font-size:11.5px}.pp-tiles b{font-size:18px}
.pp-tiles .due{background:#000}.pp-tiles .due small{color:#bbb}.pp-tiles .due b{color:#ff8a1f}
.pp-age th{background:#f8f5f1;color:#777;text-align:center}.pp-age td{text-align:center}
.pp-foot{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:26px;padding:16px 34px;border-top:3px solid transparent;border-image:linear-gradient(90deg,#e85d04,#f5a623,#f5c842,#00c9b1,#00b4d8) 1;font-size:12px;color:#777}
.pp-foot b{color:#141414}
@media(max-width:640px){.pp-hd{padding:16px 18px}.pp-logo{height:70px}.pp-body{padding:20px 18px 6px}.pp-info{grid-template-columns:1fr;gap:16px}
 .pp-sum{flex-direction:column-reverse;align-items:stretch}.pp-bank{max-width:none}.pp-tot{min-width:0;width:100%}.pp-items{font-size:12px}.pp-items td,.pp-items th{padding:8px 7px}.pp-foot{padding:14px 18px}.paper.pp{margin:0!important;border-radius:8px}}

#doc-view .paper.pp{border-radius:0}
@media print{body{margin:0}.paper.pp{border-radius:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
function printDoc(){
  const w = window.open('', '_blank'); if (!w) { toast('Please allow pop-ups to download the PDF.', 'error'); return; }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${esc(_docTitle)}</title><style>${DOC_CSS}@page{size:A4;margin:0}</style></head><body>${_docHTML}<script>window.onload=()=>{setTimeout(()=>window.print(),300)}<\/script></body></html>`);
  w.document.close();
}
