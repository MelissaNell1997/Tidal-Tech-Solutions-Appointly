// ═══════════════════════════════════════════════════════════════
// Supabase Edge Function: send-email
// Tidal Tech Solutions · Appointly
//
// Sends booking emails for FREE from your Gmail (appointly.software@gmail.com),
// with a calendar invite attached that adds the meeting to the client's phone
// calendar with a reminder 1 hour before.
//
// It only emails about a REAL booking, and only when the signed-in person owns
// that booking (or is the admin), so nobody can misuse it to send spam.
//
// Secrets to set (Supabase → Edge Functions → Secrets):
//   GMAIL_USER          appointly.software@gmail.com
//   GMAIL_APP_PASSWORD  the 16-letter Google App Password (NOT your normal password)
//   ADMIN_EMAIL         melissanell1234@gmail.com   (optional; the staff login)
//   ADMIN_NOTIFY_EMAIL  appointly.software@gmail.com (optional; copy of every new booking)
// Optional instead of Gmail: RESEND_API_KEY + FROM_EMAIL (needs your own domain).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
// ═══════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6.9.16'

const GMAIL_USER     = Deno.env.get('GMAIL_USER') ?? ''
const GMAIL_PASS     = (Deno.env.get('GMAIL_APP_PASSWORD') ?? '').replace(/\s/g, '')
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
const FROM_EMAIL     = Deno.env.get('FROM_EMAIL') ?? 'onboarding@resend.dev'
const FROM_NAME      = Deno.env.get('FROM_NAME') ?? 'Tidal Tech Solutions – Appointly (no-reply)'
const SENDER_EMAIL   = Deno.env.get('SENDER_EMAIL') ?? 'appointly@tidaltech.co.za'   // must be a verified 'Send mail as' address in Gmail
const REPLY_TO       = Deno.env.get('REPLY_TO') ?? ''   // empty = no-reply
const NOREPLY_FOOTER = `<div style="max-width:560px;margin:24px auto 0;padding:14px 16px;border-top:1px solid rgba(255,255,255,0.08);font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8a8a8a;text-align:center">This is an automated message from a no-reply address, so please don't reply to this email.<br>Questions? WhatsApp us on <a href="https://wa.me/27815189577" style="color:#00c9b1">081 518 9577</a> or email <a href="mailto:melissa@tidaltech.co.za" style="color:#00c9b1">melissa@tidaltech.co.za</a>.</div>`
const withFooter = (h: string) => h.includes('</body>') ? h.replace('</body>', NOREPLY_FOOTER + '</body>') : h + NOREPLY_FOOTER
const ADMIN_EMAIL    = (Deno.env.get('ADMIN_EMAIL') ?? 'melissanell1234@gmail.com').toLowerCase()
const ADMIN_NOTIFY   = Deno.env.get('ADMIN_NOTIFY_EMAIL') ?? ''
const SUPABASE_URL   = Deno.env.get('SUPABASE_URL')!
const ANON_KEY       = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_KEY    = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const PHONE    = '+27 81 518 9577'
const PORTAL   = 'https://appointly.tidaltech.co.za/'
const LOCATION = 'Durban, KwaZulu-Natal, South Africa'
const MINUTES  = 30

const cors = {
  'Access-Control-Allow-Origin' : '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]!))
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const DAYS   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
function fmtDate(ds: string) {
  const [y, m, d] = String(ds).slice(0, 10).split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return `${DAYS[dt.getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`
}

type Booking = { id: string; name: string; email: string; phone: string; date: string; slot: string; department_name: string; reason: string; company: string; user_id: string | null; status: string }

// ── Calendar invite (.ics) with a 1-hour reminder. South Africa is UTC+2 all year. ──
function icsTime(dt: Date) { return dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '') }
function icsText(s: string) { return String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n') }
function buildICS(b: Booking, type: string) {
  const [y, m, d] = String(b.date).slice(0, 10).split('-').map(Number)
  const [h, mi]   = String(b.slot).slice(0, 5).split(':').map(Number)
  const start = new Date(Date.UTC(y, m - 1, d, h - 2, mi))
  const end   = new Date(start.getTime() + MINUTES * 60000)
  const cancel = type === 'cancel'
  const method = cancel ? 'CANCEL' : 'PUBLISH'
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tidal Tech Solutions//Appointly//EN', 'CALSCALE:GREGORIAN', `METHOD:${method}`,
    'BEGIN:VEVENT',
    `UID:${b.id}@appointly.tidaltech`,
    `SEQUENCE:${Math.floor(Date.now() / 1000)}`,           // newer versions replace older ones when moved
    `DTSTAMP:${icsTime(new Date())}`,
    `DTSTART:${icsTime(start)}`, `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText('Meeting with Tidal Tech Solutions')}`,
    `DESCRIPTION:${icsText(`With ${b.department_name}.${b.reason ? ' About: ' + b.reason + '.' : ''} Questions? Call or WhatsApp ${PHONE}. Manage your booking: ${PORTAL}`)}`,
    `LOCATION:${icsText(LOCATION)}`,
    `STATUS:${cancel ? 'CANCELLED' : 'CONFIRMED'}`,
  ]
  if (!cancel) lines.push('BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${icsText('Your meeting with Tidal Tech Solutions starts in 1 hour')}`, 'END:VALARM')
  lines.push('END:VEVENT', 'END:VCALENDAR')
  return { ics: lines.join('\r\n'), method }
}

function buildEmail(b: Booking, type: string) {
  const first = esc((b.name || '').split(' ')[0] || 'there')
  const when = `${esc(fmtDate(b.date))} at ${esc(String(b.slot).slice(0, 5))}`
  const titles: Record<string, [string, string, string]> = {
    booking   : ['Your meeting is confirmed', '#22c55e', `We look forward to seeing you on <b>${when}</b>.`],
    reschedule: ['Your meeting has moved',    '#f5a623', `Your meeting is now on <b>${when}</b>.`],
    cancel    : ['Your meeting is cancelled', '#ef4444', `Your meeting on <b>${when}</b> has been cancelled. You're welcome to book a new time any time.`],
  }
  const [heading, colour, line] = titles[type] ?? titles.booking
  const row = (k: string, v: string) => v ? `<tr><td style="padding:7px 16px 7px 0;color:rgba(255,255,255,0.5);font-family:Arial,Helvetica,sans-serif;font-size:13px;width:70px">${k}</td><td style="padding:7px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff">${v}</td></tr>` : ''
  const calNote = type === 'cancel'
    ? `<p style="margin:18px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:rgba(255,255,255,0.65);line-height:1.6">If you added it to your calendar, open the attached file to remove it.</p>`
    : `<p style="margin:18px 0 0;padding:14px 16px;background:rgba(0,201,177,0.08);border:1px solid rgba(0,201,177,0.35);border-radius:12px;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:rgba(255,255,255,0.8);line-height:1.6">&#128197; <b style="color:#00c9b1">Add it to your phone calendar:</b> tap the attached <b style="color:#ffffff">invite.ics</b> (or "Add to calendar" in Gmail). You'll get a reminder <b style="color:#ffffff">1 hour before</b>.</p>`
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background-color:#111111;font-family:Georgia,serif">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#111111"><tr><td align="center" style="padding:40px 16px">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#000000;border-radius:20px;border:1px solid rgba(255,165,0,0.35);overflow:hidden">
  <tr><td style="height:5px;background:linear-gradient(90deg,#e85d04,#f5a623,#f5c842,#00c9b1,#00b4d8)"></td></tr>
  <tr><td align="center" style="padding:40px 40px 24px">
    <a href="https://tidaltech.co.za/"><img src="https://tidaltech.co.za/email/tidaltech-emblem.png?v=3" width="88" height="88" alt="Tidal Tech Solutions" style="display:block;border:0;border-radius:44px;margin:0 auto"></a>
    <div style="margin-top:18px;font-family:Georgia,serif;font-size:22px;font-weight:bold;letter-spacing:4px;color:#ffffff">TIDAL TECH SOLUTIONS</div>
    <div style="margin-top:6px;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:4px;color:#f5c842">CREATING WAVES OF INNOVATION</div>
    <div style="height:1px;margin:24px auto 0;max-width:440px;background:linear-gradient(90deg,transparent,rgba(245,166,35,0.55),transparent)"></div>
  </td></tr>
  <tr><td style="padding:8px 40px 0">
    <div style="font-family:Georgia,serif;font-size:26px;font-weight:bold;color:${colour};line-height:1.3">${heading}</div>
    <p style="margin:14px 0 20px;font-family:Arial,Helvetica,sans-serif;font-size:15px;color:rgba(255,255,255,0.75);line-height:1.7">Hi ${first},<br>${line}</p>
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:12px"><tr><td style="padding:12px 18px"><table cellpadding="0" cellspacing="0" border="0" width="100%">
      ${row('With', esc(b.department_name))}${row('Day', esc(fmtDate(b.date)))}${row('Time', esc(String(b.slot).slice(0, 5)) + ' (' + MINUTES + ' min)')}${row('About', esc(b.reason))}
    </table></td></tr></table>
    ${calNote}
  </td></tr>
  <tr><td align="center" style="padding:28px 40px 8px">
    ${type !== 'cancel'
      ? `<a href="${PORTAL}" style="display:inline-block;background:linear-gradient(135deg,#e85d04,#f5a623);color:#000000;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:14px 32px;border-radius:12px">Manage my booking &rarr;</a><p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:rgba(255,255,255,0.5)">Need to move or cancel? Use the button above or call/WhatsApp ${PHONE}.</p>`
      : `<a href="${PORTAL}" style="display:inline-block;background:linear-gradient(135deg,#e85d04,#f5a623);color:#000000;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:14px 32px;border-radius:12px">Book a new time &rarr;</a>`}
  </td></tr>
  <tr><td style="padding:22px 40px 0"><p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:rgba(255,255,255,0.75)">Kind regards,<br><b style="color:#ffffff">Tidal Tech Solutions &ndash; Appointly</b></p></td></tr>
  <tr><td style="padding:28px 40px 34px"><div style="height:1px;background:rgba(255,255,255,0.08);margin-bottom:18px"></div>
    <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:19px;color:#7a7a7a;text-align:center">Tidal Tech Solutions &middot; Durban, KwaZulu-Natal &middot; ${PHONE}<br>&copy; 2026 Tidal Tech Solutions &middot; Powered by Appointly</p></td></tr>
  <tr><td style="height:5px;background:linear-gradient(90deg,#00b4d8,#00c9b1,#f5c842,#f5a623,#e85d04)"></td></tr>
</table></td></tr></table></body></html>`
  const subject = `Tidal Tech Solutions – Appointly: ${heading} — ${fmtDate(b.date)} at ${String(b.slot).slice(0, 5)}`
  return { subject, html }
}

// ── Sending: Gmail (free) first, Resend as a fallback ──
async function send(to: string, subject: string, html: string, invite?: { ics: string; method: string }) {
  if (GMAIL_USER && GMAIL_PASS) {
    const transport = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: GMAIL_USER, pass: GMAIL_PASS } })
    const info = await transport.sendMail({
      from: `${FROM_NAME} <${SENDER_EMAIL}>`, to, subject, html: withFooter(html), ...(REPLY_TO ? { replyTo: REPLY_TO } : {}),
      ...(invite ? { icalEvent: { filename: 'invite.ics', method: invite.method, content: invite.ics } } : {}),
    })
    return { id: info.messageId }
  }
  if (RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `${FROM_NAME} <${FROM_EMAIL}>`, to: [to], subject, html,
        ...(invite ? { attachments: [{ filename: 'invite.ics', content: btoa(unescape(encodeURIComponent(invite.ics))), content_type: 'text/calendar' }] } : {}),
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(`Resend ${res.status}: ${JSON.stringify(data)}`)
    return data
  }
  throw new Error('No email sender set up. Add GMAIL_USER and GMAIL_APP_PASSWORD secrets.')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    // 1. Who is asking?
    const authHeader = req.headers.get('Authorization') ?? ''
    const asUser = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } })
    const { data: { user } } = await asUser.auth.getUser()
    if (!user) return json({ error: 'Please sign in' }, 401)

    // 2. Which booking, and is it theirs?
    const { booking_id, type = 'booking' } = await req.json()
    if (!booking_id || !['booking', 'reschedule', 'cancel'].includes(type)) return json({ error: 'booking_id and a valid type are required' }, 400)

    const admin = createClient(SUPABASE_URL, SERVICE_KEY)
    const { data: b, error } = await admin.from('bookings').select('*').eq('id', booking_id).single()
    if (error || !b) return json({ error: 'Booking not found' }, 404)

    const email = (user.email ?? '').toLowerCase()
    const isAdmin = email === ADMIN_EMAIL
    const isOwner = (b.user_id && b.user_id === user.id) || (b.email ?? '').toLowerCase() === email
    if (!isAdmin && !isOwner) return json({ error: 'Not allowed' }, 403)
    if (!b.email) return json({ success: true, skipped: 'no client email' })

    // 3. Email the client, with the calendar invite
    const { subject, html } = buildEmail(b as Booking, type)
    const result = await send(b.email, subject, html, buildICS(b as Booking, type))

    // 4. Let the business know about new online bookings and cancellations
    if (ADMIN_NOTIFY && !isAdmin && (type === 'booking' || type === 'cancel')) {
      const what = type === 'booking' ? 'New booking' : 'Cancelled'
      const note = `<p><b>${what}</b>: ${esc(b.name)} (${esc(b.phone)}, ${esc(b.email)})<br>${esc(fmtDate(b.date))} at ${esc(String(b.slot).slice(0, 5))} with ${esc(b.department_name)}<br>${esc(b.company)} ${esc(b.reason)}</p>`
      await send(ADMIN_NOTIFY, `${what}: ${b.name} · ${fmtDate(b.date)} ${String(b.slot).slice(0, 5)}`, note).catch(e => console.error('notify failed', e))
    }
    return json({ success: true, id: result.id })
  } catch (err) {
    console.error('send-email error:', err)
    return json({ error: (err as Error).message }, 500)
  }
})
