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
const NOREPLY_FOOTER = `<div class="gm-screen"><div class="gm-diff"><div style="max-width:560px;margin:0 auto;padding:18px 16px 30px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8a8a8a;text-align:center">This is an automated message from a no-reply address, so please don't reply to this email.<br>Questions? WhatsApp us on <a href="https://wa.me/27815189577" style="color:#00c9b1">081 518 9577</a> or email <a href="mailto:melissa@tidaltech.co.za" style="color:#00c9b1">melissa@tidaltech.co.za</a>.</div></div></div>`
const withFooter = (h: string) => h.includes('<!--NOREPLY-->') ? h.replace('<!--NOREPLY-->', NOREPLY_FOOTER) : h.includes('</body>') ? h.replace('</body>', NOREPLY_FOOTER + '</body>') : h + NOREPLY_FOOTER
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

const keep = (h: string) => `<div class="gm-screen"><div class="gm-diff">${h}</div></div>`
function emailShell(title: string, inner: string) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><meta name="color-scheme" content="dark"/><meta name="supported-color-schemes" content="dark"/>
<style>
:root{color-scheme:dark;supported-color-schemes:dark}
@media only screen and (max-width:600px){
 .outer{padding:14px 8px !important}
 .px{padding-left:22px !important;padding-right:22px !important}
 .hd{padding:32px 22px 22px !important}
 .brand{font-size:19px !important;letter-spacing:2px !important}
 .tag{font-size:8px !important;letter-spacing:3px !important}
 .h1{font-size:22px !important}
 .btn{display:block !important;padding:15px 18px !important}
 .lbl{width:64px !important}
}
u + .body .gm-screen{background:#000;mix-blend-mode:screen}
u + .body .gm-diff{background:#000;mix-blend-mode:difference}
</style><title>${title}</title></head>
<body class="body" style="margin:0;padding:0;background-color:#111111;background-image:linear-gradient(#111111,#111111);font-family:Georgia,serif;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#111111" style="background-color:#111111;background-image:linear-gradient(#111111,#111111);"><tr><td class="outer" align="center" style="padding:40px 16px;background-color:#111111;background-image:linear-gradient(#111111,#111111);">
<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="max-width:560px;background-color:#000000;background-image:linear-gradient(#000000,#000000);border-radius:20px;border:1px solid #5a3d10;overflow:hidden;">
<tr><td style="height:5px;line-height:5px;font-size:0;background-color:#f5a623;background-image:linear-gradient(90deg,#e85d04,#f5a623,#f5c842,#00c9b1,#00b4d8);">&nbsp;</td></tr>
<tr><td class="hd" align="center" style="padding:44px 40px 28px;background-color:#000000;background-image:linear-gradient(#000000,#000000);">
<a href="https://tidaltech.co.za/"><img src="https://tidaltech.co.za/email/tidaltech-emblem.png?v=3" width="96" height="96" alt="Tidal Tech Solutions" style="display:block;border:0;border-radius:48px;margin:0 auto"></a>
<div class="gm-screen"><div class="gm-diff"><div class="brand" style="padding-top:16px;font-family:Georgia,serif;font-size:24px;font-weight:900;color:#ffffff;letter-spacing:3px;text-transform:uppercase;line-height:1.2;">TIDAL TECH SOLUTIONS</div><div class="tag" style="font-family:Arial,sans-serif;font-size:9px;color:#f5c842;letter-spacing:5px;text-transform:uppercase;margin-top:7px;">CREATING WAVES OF INNOVATION</div></div></div>
</td></tr>
<tr><td class="px" style="padding:0 40px;background-color:#000000;background-image:linear-gradient(#000000,#000000);"><div style="height:1px;line-height:1px;font-size:0;background-color:#3a2a10;background-image:linear-gradient(90deg,#000000,#f5a623,#000000);">&nbsp;</div></td></tr>
${inner}
<tr><td class="px" style="padding:28px 40px 0;background-color:#000000;background-image:linear-gradient(#000000,#000000);"><div style="height:1px;line-height:1px;font-size:0;background-color:#2a2010;background-image:linear-gradient(90deg,#000000,#5a4320,#000000);">&nbsp;</div></td></tr>
<tr><td class="px" align="center" style="padding:24px 40px 40px;background-color:#000000;background-image:linear-gradient(#000000,#000000);"><div class="gm-screen"><div class="gm-diff"><p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;color:#7a7a7a;line-height:1.7;">&#128205; Durban, KwaZulu-Natal &nbsp;&middot;&nbsp; &#128222; +27 81 518 9577</p><p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;color:#5c5c5c;line-height:1.7;">Mon&ndash;Fri &nbsp;&middot;&nbsp; 08:30 am &ndash; 05:00 pm</p><p style="margin:18px 0 0;font-family:Arial,sans-serif;font-size:11px;color:#4a4a4a;">&copy; 2026 Tidal Tech Solutions &middot; Powered by Appointly</p></div></div></td></tr>
<tr><td style="height:5px;line-height:5px;font-size:0;background-color:#00c9b1;background-image:linear-gradient(90deg,#00b4d8,#00c9b1,#f5c842,#f5a623,#e85d04);">&nbsp;</td></tr>
</table>
<!--NOREPLY-->
</td></tr></table>
</body></html>`
}

function buildEmail(b: Booking, type: string) {
  const first = esc((b.name || '').split(' ')[0] || 'there')
  const when = `${esc(fmtDate(b.date))} at ${esc(String(b.slot).slice(0, 5))}`
  const titles: Record<string, [string, string, string, string]> = {
    booking   : ['Your meeting is confirmed', '#00c9b1', 'Confirmed', `We look forward to seeing you on <strong style="color:#ffffff;">${when}</strong>.`],
    reschedule: ['Your meeting has moved',    '#f5a623', 'Moved',     `Your meeting is now on <strong style="color:#ffffff;">${when}</strong>.`],
    cancel    : ['Your meeting is cancelled', '#ef4444', 'Cancelled', `Your meeting on <strong style="color:#ffffff;">${when}</strong> has been cancelled. You're welcome to book a new time any time.`],
  }
  const [heading, colour, status, line] = titles[type] ?? titles.booking
  const row = (k: string, v: string) => v ? `<tr><td class="lbl" style="padding:7px 16px 7px 0;font-family:Arial,sans-serif;font-size:13px;color:#7a7a7a;width:80px;vertical-align:top;">${k}</td><td style="padding:7px 0;font-family:Arial,sans-serif;font-size:15px;font-weight:700;color:#ffffff;word-break:break-word;">${v}</td></tr>` : ''
  const calNote = type === 'cancel'
    ? `<p style="margin:18px 0 0;font-family:Arial,sans-serif;font-size:14px;color:#9a9a9a;line-height:1.7;">If you added it to your calendar, open the attached file to remove it.</p>`
    : `<table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:18px;background-color:#0d0d0d;background-image:linear-gradient(#0d0d0d,#0d0d0d);border-radius:12px;border:1px solid #262626;"><tr><td style="padding:16px 20px;font-family:Arial,sans-serif;font-size:13px;color:#9a9a9a;line-height:1.7;">&#128197; &nbsp;<strong style="color:#f5c842;">Add it to your phone calendar:</strong> tap the attached <strong style="color:#ffffff;">invite.ics</strong> (or "Add to calendar" in Gmail). You'll get a reminder <strong style="color:#ffffff;">1 hour before</strong>.</td></tr></table>`
  const inner = `<tr><td class="px" style="padding:36px 40px 20px;background-color:#000000;background-image:linear-gradient(#000000,#000000);">${keep(`<div style="display:inline-block;margin:0 0 14px;padding:5px 14px;border-radius:50px;border:1px solid ${colour};font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${colour};">${status}</div>
<h1 class="h1" style="margin:0 0 16px;font-family:Georgia,serif;font-size:26px;font-weight:700;color:#ffffff;line-height:1.3;">${heading}</h1>
<p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;color:#b8b8b8;line-height:1.75;">Hi ${first},<br>${line}</p>
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#0d0d0d;background-image:linear-gradient(#0d0d0d,#0d0d0d);border-radius:12px;border:1px solid #262626;"><tr><td style="padding:12px 20px;"><table cellpadding="0" cellspacing="0" border="0" width="100%">
${row('With', esc(b.department_name))}${row('Day', esc(fmtDate(b.date)))}${row('Time', esc(String(b.slot).slice(0, 5)) + ' (' + MINUTES + ' min)')}${row('About', esc(b.reason))}
</table></td></tr></table>
${calNote}`)}
<table cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td align="center" style="padding:30px 0 6px;"><a class="btn" href="${PORTAL}" style="display:inline-block;background-color:#f5a623;background-image:linear-gradient(135deg,#e85d04,#f5a623,#f5c842);color:#000000;font-family:Arial,sans-serif;font-size:16px;font-weight:800;text-decoration:none;padding:16px 44px;border-radius:50px;letter-spacing:0.5px;text-align:center;">${type !== 'cancel' ? '&#128197; &nbsp; Manage My Booking' : '&#128197; &nbsp; Book a New Time'}</a></td></tr></table>
${keep(`${type !== 'cancel' ? `<p style="margin:10px 0 0;font-family:Arial,sans-serif;font-size:12px;color:#7a7a7a;line-height:1.7;text-align:center;">Need to move or cancel? Use the button above or call/WhatsApp ${PHONE}.</p>` : ''}
<p style="margin:22px 0 0;font-family:Arial,sans-serif;font-size:14px;color:#b8b8b8;line-height:1.7;">Kind regards,<br><strong style="color:#f5c842;">Tidal Tech Solutions &ndash; Appointly</strong></p>`)}
</td></tr>`
  const subject = `Tidal Tech Solutions – Appointly: ${heading} — ${fmtDate(b.date)} at ${String(b.slot).slice(0, 5)}`
  return { subject, html: emailShell(heading, inner) }
}

// ── The business's own alert for a new online booking or a cancellation ──
function buildAdminEmail(b: Booking, type: string) {
  const isNew = type === 'booking'
  const colour = isNew ? '#00c9b1' : '#ef4444'
  const status = isNew ? 'New booking' : 'Cancelled'
  const digits = String(b.phone || '').replace(/[^0-9]/g, '')
  const wa = digits.startsWith('0') ? '27' + digits.slice(1) : digits
  const lk = 'color:#00c9b1;text-decoration:none;'
  const row = (k: string, v: string) => v ? `<tr><td class="lbl" style="padding:7px 16px 7px 0;font-family:Arial,sans-serif;font-size:13px;color:#7a7a7a;width:80px;vertical-align:top;">${k}</td><td style="padding:7px 0;font-family:Arial,sans-serif;font-size:15px;font-weight:700;color:#ffffff;word-break:break-word;">${v}</td></tr>` : ''
  const phone = b.phone ? `${esc(b.phone)}<br><a href="tel:${esc(b.phone)}" style="${lk}font-size:13px;">Call</a>${wa ? ` &nbsp;&middot;&nbsp; <a href="https://wa.me/${wa}" style="${lk}font-size:13px;">WhatsApp</a>` : ''}` : ''
  const inner = `<tr><td class="px" style="padding:36px 40px 20px;background-color:#000000;background-image:linear-gradient(#000000,#000000);">${keep(`<div style="display:inline-block;margin:0 0 14px;padding:5px 14px;border-radius:50px;border:1px solid ${colour};font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${colour};">${status}</div>
<h1 class="h1" style="margin:0 0 16px;font-family:Georgia,serif;font-size:26px;font-weight:700;color:#ffffff;line-height:1.3;">${esc(b.name || 'A client')}</h1>
<p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;color:#b8b8b8;line-height:1.75;">${isNew ? 'just booked a meeting online.' : 'cancelled their meeting.'}</p>
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#0d0d0d;background-image:linear-gradient(#0d0d0d,#0d0d0d);border-radius:12px;border:1px solid #262626;"><tr><td style="padding:12px 20px;"><table cellpadding="0" cellspacing="0" border="0" width="100%">
${row('Day', esc(fmtDate(b.date)))}${row('Time', esc(String(b.slot).slice(0, 5)) + ' (' + MINUTES + ' min)')}${row('With', esc(b.department_name))}${row('Phone', phone)}${row('Email', b.email ? `<a href="mailto:${esc(b.email)}" style="${lk}">${esc(b.email)}</a>` : '')}${row('Company', esc(b.company))}${row('About', esc(b.reason))}
</table></td></tr></table>`)}
<table cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td align="center" style="padding:30px 0 6px;"><a class="btn" href="${PORTAL}" style="display:inline-block;background-color:#f5a623;background-image:linear-gradient(135deg,#e85d04,#f5a623,#f5c842);color:#000000;font-family:Arial,sans-serif;font-size:16px;font-weight:800;text-decoration:none;padding:16px 44px;border-radius:50px;letter-spacing:0.5px;text-align:center;">&#128197; &nbsp; Open Appointly</a></td></tr></table>
</td></tr>`
  const subject = `${isNew ? 'New booking' : 'Cancelled'}: ${b.name} · ${fmtDate(b.date)} ${String(b.slot).slice(0, 5)}`
  return { subject, html: emailShell(subject, inner) }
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
      const alert = buildAdminEmail(b as Booking, type)
      await send(ADMIN_NOTIFY, alert.subject, alert.html).catch(e => console.error('notify failed', e))
    }
    return json({ success: true, id: result.id })
  } catch (err) {
    console.error('send-email error:', err)
    return json({ error: (err as Error).message }, 500)
  }
})
