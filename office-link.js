/* ═══════════════════════════════════════════════════════════════
   Appointly ↔ Office Buddy
   - Admin: "Quotes & invoices" tab runs Office Buddy (same login, same database)
   - Admin: Quote / Invoice buttons on every booking, and on every client
   - Client: "Documents" tab shows their quotes and invoices, with a PDF download
   ═══════════════════════════════════════════════════════════════ */

/* ───────── Admin: Office Buddy tab ───────── */
const OB_URL = 'office/?v=5';
let _obLoaded = false, _obQueue = [];

function _obFrame(){ return document.getElementById('ob-frame'); }
function openOffice(){
  const f = _obFrame(); if (!f) return;
  if (!f.getAttribute('src')) f.setAttribute('src', OB_URL);
}
function _obSend(msg){
  openOffice();
  if (_obLoaded) _obFrame().contentWindow.postMessage(msg, location.origin);
  else _obQueue.push(msg);
}
window.addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.ob === 'route') { if (document.body.classList.contains('ob-on')) admMark(OB_SIDE[e.data.v] || null); return; }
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
const OB_SIDE = { dash:'dashboard', quotes:'quotes', quote:'quotes', invoices:'invoices', invoice:'invoices', clients:'clients', client:'clients', payments:'payments', sales:'sales', profile:'profile' };
let _obView = 'dash';
function admMark(key){
  document.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('on', b.dataset.side === key));
  const more = ['clients','payments','sales','profile'].includes(key);
  document.querySelectorAll('#bottom-nav-admin [data-side="more"]').forEach(b => b.classList.toggle('on', more));
}
function admGo(key){
  if (key === 'dashboard') { showTab('admin-home'); admMark('dashboard'); return; }
  if (key === 'bookings')  { showTab('admin-schedule'); admMark('bookings'); return; }
  showTab('admin-office'); admMark(key);
  _obView = key; _obSend({ ob:'go', v:key });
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
  _docHTML = `<div class="doc">
    <div class="bar"></div>
    <div class="hd"><div><img src="https://tidaltech.co.za/email/tidaltech-emblem.png?v=3" alt="" width="64" height="64"><div class="biz"><b>${esc(B.business_name || 'Tidal Tech Solutions')}</b><br>${esc(B.phone || '')}${B.email ? ' · ' + esc(B.email) : ''}${B.vat_number ? '<br>VAT No: ' + esc(B.vat_number) : ''}</div></div>
      <div class="ttl"><h1>${title}</h1><table class="meta"><tr><td>${kind === 'invoice' ? 'Invoice no.' : 'Quote no.'}</td><td>${esc(no)}</td></tr><tr><td>Date</td><td>${esc(dShort(date))}</td></tr>${kind === 'quote' && d.valid_until ? `<tr><td>Valid until</td><td>${esc(dShort(d.valid_until))}</td></tr>` : ''}</table></div></div>
    <div class="to"><span>${kind === 'invoice' ? 'BILL TO' : 'QUOTE FOR'}</span><b>${esc(C.name || '')}</b>${C.contact_person ? '<br>' + esc(C.contact_person) : ''}${C.email ? '<br>' + esc(C.email) : ''}${C.phone ? '<br>' + esc(C.phone) : ''}${C.customer_code ? '<br>Account: ' + esc(C.customer_code) : ''}</div>
    ${d.description ? `<p class="desc">${esc(d.description)}</p>` : ''}
    <table class="lines"><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>${rows || '<tr><td colspan="4">—</td></tr>'}</tbody></table>
    <table class="tots">${d.vat_enabled ? `<tr><td>Subtotal</td><td>${money(t.sub)}</td></tr><tr><td>VAT ${+d.vat_rate || 15}%</td><td>${money(t.vat)}</td></tr>` : ''}
      <tr class="big"><td>${kind === 'invoice' ? 'Total' : 'Quote total'}</td><td>${money(t.total)}</td></tr>
      ${pays.map(p => `<tr><td>Paid ${esc(dShort(p.payment_date))}${p.reference ? ' (' + esc(p.reference) + ')' : ''}</td><td>-${money(p.amount)}</td></tr>`).join('')}
      ${kind === 'invoice' ? `<tr class="big"><td>Balance due</td><td>${money(t.bal)}</td></tr>` : ''}</table>
    ${d.notes ? `<p class="notes">${esc(d.notes).replace(/\n/g, '<br>')}</p>` : ''}
    ${bank}${terms ? `<p class="terms">${esc(terms).replace(/\n/g, '<br>')}</p>` : ''}
    <p class="foot">Thank you for your business · Tidal Tech Solutions – Appointly</p></div>`;
  document.getElementById('doc-view').innerHTML = `<style>${DOC_CSS}</style>` + _docHTML;
  openModal('doc-modal');
}
const DOC_CSS = `.doc{font-family:Arial,Helvetica,sans-serif;color:#141414;padding:28px 30px;font-size:14px;line-height:1.45}
.doc .bar{height:5px;margin:-28px -30px 22px;background:linear-gradient(90deg,#e85d04,#f5a623,#f5c842,#00c9b1,#00b4d8)}
.doc .hd{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;align-items:flex-start}
.doc .hd img{border-radius:50%;display:block;margin-bottom:8px}.doc .biz{color:#444;font-size:13px}.doc .biz b{color:#141414;font-size:16px}
.doc h1{margin:0 0 8px;font-size:24px;letter-spacing:2px;color:#d9480f;text-align:right}
.doc .meta td{padding:2px 0 2px 14px;font-size:13px}.doc .meta td:first-child{color:#777}
.doc .to{margin:22px 0 14px;padding:12px 14px;background:#fff3e6;border-radius:10px}.doc .to span{display:block;font-size:11px;letter-spacing:1.5px;color:#d9480f;font-weight:700;margin-bottom:4px}
.doc .desc{font-weight:700;margin:6px 0 10px}
.doc table.lines{width:100%;border-collapse:collapse;margin-top:6px}.doc .lines th{background:#141414;color:#fff;text-align:left;padding:8px 10px;font-size:12px}
.doc .lines td{padding:8px 10px;border-bottom:1px solid #eee}.doc .r,.doc .lines th.r{text-align:right}
.doc table.tots{margin:12px 0 0 auto;min-width:260px;border-collapse:collapse}.doc .tots td{padding:5px 10px}.doc .tots td:last-child{text-align:right;white-space:nowrap}
.doc .tots .big td{font-weight:800;font-size:15px;border-top:2px solid #141414}
.doc .box{margin-top:18px;padding:12px 14px;border:1px solid #eadfd3;border-radius:10px;font-size:13px}
.doc .notes,.doc .terms{font-size:12.5px;color:#555;margin-top:14px}.doc .foot{margin-top:22px;text-align:center;color:#999;font-size:11.5px}
@media print{.doc{padding:0}.doc .bar{margin:0 0 22px}}`;
function printDoc(){
  const w = window.open('', '_blank'); if (!w) { toast('Please allow pop-ups to download the PDF.', 'error'); return; }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${esc(_docTitle)}</title><style>${DOC_CSS}@page{margin:16mm}</style></head><body>${_docHTML}<script>window.onload=()=>{setTimeout(()=>window.print(),300)}<\/script></body></html>`);
  w.document.close();
}
