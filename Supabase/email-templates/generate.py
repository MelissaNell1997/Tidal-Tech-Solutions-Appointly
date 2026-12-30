# One generator for every Appointly email: same shell, mobile layout, and a Gmail-app dark-mode fix.
BG_OUT='#111111'; BG_CARD='#000000'; BG_BOX='#0d0d0d'
def bg(c): return f'background-color:{c};background-image:linear-gradient({c},{c});'
HEADSTYLE='''<meta name="color-scheme" content="dark"/><meta name="supported-color-schemes" content="dark"/>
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
</style>'''
def keep(html):  # stops the Gmail phone app from flipping these colours
    return f'<div class="gm-screen"><div class="gm-diff">{html}</div></div>'
TOP='<tr><td style="height:5px;line-height:5px;font-size:0;background-color:#f5a623;background-image:linear-gradient(90deg,#e85d04,#f5a623,#f5c842,#00c9b1,#00b4d8);">&nbsp;</td></tr>'
BOT='<tr><td style="height:5px;line-height:5px;font-size:0;background-color:#00c9b1;background-image:linear-gradient(90deg,#00b4d8,#00c9b1,#f5c842,#f5a623,#e85d04);">&nbsp;</td></tr>'
HEAD=f'''<tr><td class="hd" align="center" style="padding:44px 40px 28px;{bg(BG_CARD)}">
<a href="https://tidaltech.co.za/"><img src="https://tidaltech.co.za/email/tidaltech-emblem.png?v=3" width="96" height="96" alt="Tidal Tech Solutions" style="display:block;border:0;border-radius:48px;margin:0 auto"></a>
{keep('<div class="brand" style="padding-top:16px;font-family:Georgia,serif;font-size:24px;font-weight:900;color:#ffffff;letter-spacing:3px;text-transform:uppercase;line-height:1.2;">TIDAL TECH SOLUTIONS</div><div class="tag" style="font-family:Arial,sans-serif;font-size:9px;color:#f5c842;letter-spacing:5px;text-transform:uppercase;margin-top:7px;">CREATING WAVES OF INNOVATION</div>')}
</td></tr>
<tr><td class="px" style="padding:0 40px;{bg(BG_CARD)}"><div style="height:1px;line-height:1px;font-size:0;background-color:#3a2a10;background-image:linear-gradient(90deg,{BG_CARD},#f5a623,{BG_CARD});">&nbsp;</div></td></tr>'''
FOOT=f'''<tr><td class="px" style="padding:28px 40px 0;{bg(BG_CARD)}"><div style="height:1px;line-height:1px;font-size:0;background-color:#2a2010;background-image:linear-gradient(90deg,{BG_CARD},#5a4320,{BG_CARD});">&nbsp;</div></td></tr>
<tr><td class="px" align="center" style="padding:24px 40px 40px;{bg(BG_CARD)}">{keep('<p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;color:#7a7a7a;line-height:1.7;">&#128205; Durban, KwaZulu-Natal &nbsp;&middot;&nbsp; &#128222; +27 81 518 9577</p><p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;color:#5c5c5c;line-height:1.7;">Mon&ndash;Fri &nbsp;&middot;&nbsp; 08:30 am &ndash; 05:00 pm</p><p style="margin:18px 0 0;font-family:Arial,sans-serif;font-size:11px;color:#4a4a4a;">&copy; 2026 Tidal Tech Solutions &middot; Powered by Appointly</p>')}</td></tr>'''
NOREPLY=keep('<div style="max-width:560px;margin:0 auto;padding:18px 16px 30px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8a8a8a;text-align:center">This is an automated message from a no-reply address, so please don\'t reply to this email.<br>Questions? WhatsApp us on <a href="https://wa.me/27815189577" style="color:#00c9b1">081 518 9577</a> or email <a href="mailto:melissa@tidaltech.co.za" style="color:#00c9b1">melissa@tidaltech.co.za</a>.</div>')
H1='margin:0 0 16px;font-family:Georgia,serif;font-size:26px;font-weight:700;color:#ffffff;line-height:1.3;'
P='margin:0 0 14px;font-family:Arial,sans-serif;font-size:15px;color:#b8b8b8;line-height:1.75;'
BTN='display:inline-block;background-color:#f5a623;background-image:linear-gradient(135deg,#e85d04,#f5a623,#f5c842);color:#000000;font-family:Arial,sans-serif;font-size:16px;font-weight:800;text-decoration:none;padding:16px 44px;border-radius:50px;letter-spacing:0.5px;text-align:center;'
BOX=f'{bg(BG_BOX)}border-radius:12px;border:1px solid #262626;'
NOTEP='margin:0;font-family:Arial,sans-serif;font-size:12px;color:#8a8a8a;line-height:1.7;'
def button(href,label):
    return f'<table cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td align="center" style="padding:6px 0 30px;"><a class="btn" href="{href}" style="{BTN}">{label}</a></td></tr></table>'
def content(*parts):
    return f'<tr><td class="px" style="padding:36px 40px 20px;{bg(BG_CARD)}">'+''.join(parts)+'</td></tr>'
def page(title,inner_rows,noreply=True):
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/>{HEADSTYLE}<title>{title}</title></head>
<body class="body" style="margin:0;padding:0;{bg(BG_OUT)}font-family:Georgia,serif;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{BG_OUT}" style="{bg(BG_OUT)}"><tr><td class="outer" align="center" style="padding:40px 16px;{bg(BG_OUT)}">
<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{BG_CARD}" style="max-width:560px;{bg(BG_CARD)}border-radius:20px;border:1px solid #5a3d10;overflow:hidden;">
{TOP}
{HEAD}
{inner_rows}
{FOOT}
{BOT}
</table>
{NOREPLY if noreply else '<!--NOREPLY-->'}
</td></tr></table>
</body></html>'''
def step(n,grad,text):
    return f'<table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:14px;"><tr><td width="36" valign="middle"><div style="width:28px;height:28px;border-radius:14px;background-color:#f5a623;background-image:linear-gradient(135deg,{grad});text-align:center;line-height:28px;font-family:Arial,sans-serif;font-size:12px;font-weight:800;color:#000000;">{n}</div></td><td style="padding-left:12px;font-family:Arial,sans-serif;font-size:14px;color:#b0b0b0;line-height:1.5;">{text}</td></tr></table>'

# ── Sign-up ──
confirm=page('Thank you for signing up to Tidal Tech Solutions – Appointly', content(
  keep(f'<h1 class="h1" style="{H1}">Thank you for signing up to Tidal Tech Solutions &ndash; Appointly &#128075;</h1>'
       f'<p style="{P}">Thank you for registering with <strong style="color:#f5c842;">Tidal Tech Solutions</strong>. You\'re one step away from booking your first appointment with our team.</p>'
       f'<p style="margin:0 0 24px;font-family:Arial,sans-serif;font-size:15px;color:#b8b8b8;line-height:1.75;">Please confirm your email address by tapping the button below. This helps us keep your account secure.</p>'),
  button('{{ .ConfirmationURL }}','&#10003; &nbsp; Confirm My Email'),
  keep(f'<table cellpadding="0" cellspacing="0" border="0" width="100%" style="{BOX}"><tr><td style="padding:16px 20px;"><p style="{NOTEP}">&#128274; &nbsp;This link will expire in <strong style="color:#cfcfcf;">24 hours</strong> for your security. If you did not create an account with Appointly, you can safely ignore this email.</p></td></tr></table>'
       '<p style="margin:30px 0 18px;font-family:Arial,sans-serif;font-size:11px;font-weight:700;color:#f5c842;text-transform:uppercase;letter-spacing:3px;">What happens next?</p>'
       +step(1,'#e85d04,#f5a623','Confirm your email using the button above')+step(2,'#f5a623,#f5c842','Sign in to your Appointly account')+step(3,'#00c9b1,#00b4d8','Book your first appointment with Tidal Tech Solutions!'))))
# ── Reset ──
reset=page('Tidal Tech Solutions – Appointly password reset', content(
  keep(f'<h1 class="h1" style="{H1}">Tidal Tech Solutions &ndash; Appointly password reset &#128273;</h1>'
       f'<p style="{P}">We received a request to reset the password for your <strong style="color:#f5c842;">Tidal Tech Solutions &ndash; Appointly</strong> account.</p>'
       f'<p style="margin:0 0 24px;font-family:Arial,sans-serif;font-size:15px;color:#b8b8b8;line-height:1.75;">Tap the button below to choose a new password.</p>'),
  button('{{ .ConfirmationURL }}','&#128273; &nbsp; Reset My Password'),
  keep(f'<table cellpadding="0" cellspacing="0" border="0" width="100%" style="{BOX}"><tr><td style="padding:16px 20px;"><p style="{NOTEP}">&#128274; &nbsp;This link will expire in <strong style="color:#cfcfcf;">1 hour</strong> for your security. If you didn\'t ask to reset your password, you can safely ignore this email and your password will stay the same.</p></td></tr></table>')))
open('confirm.html','w').write(confirm); open('reset.html','w').write(reset)

# ── Edge function pieces (TypeScript template literals) ──
for name,v in dict(HEADSTYLE=HEADSTYLE,TOP=TOP,HEAD=HEAD,FOOT=FOOT,NOREPLY=NOREPLY).items(): assert '`' not in v and '${' not in v, name
shell_ts=f'''function emailShell(title: string, inner: string) {{
  return `{page('${title}','${inner}',noreply=False)}`
}}
'''
keepTS='const keep = (h: string) => `<div class="gm-screen"><div class="gm-diff">${h}</div></div>`\n'
LBL='padding:7px 16px 7px 0;font-family:Arial,sans-serif;font-size:13px;color:#7a7a7a;width:80px;vertical-align:top;'
VAL='padding:7px 0;font-family:Arial,sans-serif;font-size:15px;font-weight:700;color:#ffffff;word-break:break-word;'
BADGE='display:inline-block;margin:0 0 14px;padding:5px 14px;border-radius:50px;border:1px solid ${colour};font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${colour};'
booking_ts=f'''function buildEmail(b: Booking, type: string) {{
  const first = esc((b.name || '').split(' ')[0] || 'there')
  const when = `${{esc(fmtDate(b.date))}} at ${{esc(String(b.slot).slice(0, 5))}}`
  const titles: Record<string, [string, string, string, string]> = {{
    booking   : ['Your meeting is confirmed', '#00c9b1', 'Confirmed', `We look forward to seeing you on <strong style="color:#ffffff;">${{when}}</strong>.`],
    reschedule: ['Your meeting has moved',    '#f5a623', 'Moved',     `Your meeting is now on <strong style="color:#ffffff;">${{when}}</strong>.`],
    cancel    : ['Your meeting is cancelled', '#ef4444', 'Cancelled', `Your meeting on <strong style="color:#ffffff;">${{when}}</strong> has been cancelled. You're welcome to book a new time any time.`],
  }}
  const [heading, colour, status, line] = titles[type] ?? titles.booking
  const row = (k: string, v: string) => v ? `<tr><td class="lbl" style="{LBL}">${{k}}</td><td style="{VAL}">${{v}}</td></tr>` : ''
  const calNote = type === 'cancel'
    ? `<p style="margin:18px 0 0;font-family:Arial,sans-serif;font-size:14px;color:#9a9a9a;line-height:1.7;">If you added it to your calendar, open the attached file to remove it.</p>`
    : `<table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:18px;{BOX}"><tr><td style="padding:16px 20px;font-family:Arial,sans-serif;font-size:13px;color:#9a9a9a;line-height:1.7;">&#128197; &nbsp;<strong style="color:#f5c842;">Add it to your phone calendar:</strong> tap the attached <strong style="color:#ffffff;">invite.ics</strong> (or "Add to calendar" in Gmail). You'll get a reminder <strong style="color:#ffffff;">1 hour before</strong>.</td></tr></table>`
  const inner = `<tr><td class="px" style="padding:36px 40px 20px;{bg(BG_CARD)}">${{keep(`<div style="{BADGE}">${{status}}</div>
<h1 class="h1" style="{H1}">${{heading}}</h1>
<p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;color:#b8b8b8;line-height:1.75;">Hi ${{first}},<br>${{line}}</p>
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="{BOX}"><tr><td style="padding:12px 20px;"><table cellpadding="0" cellspacing="0" border="0" width="100%">
${{row('With', esc(b.department_name))}}${{row('Day', esc(fmtDate(b.date)))}}${{row('Time', esc(String(b.slot).slice(0, 5)) + ' (' + MINUTES + ' min)')}}${{row('About', esc(b.reason))}}
</table></td></tr></table>
${{calNote}}`)}}
<table cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td align="center" style="padding:30px 0 6px;"><a class="btn" href="${{PORTAL}}" style="{BTN}">${{type !== 'cancel' ? '&#128197; &nbsp; Manage My Booking' : '&#128197; &nbsp; Book a New Time'}}</a></td></tr></table>
${{keep(`${{type !== 'cancel' ? `<p style="margin:10px 0 0;font-family:Arial,sans-serif;font-size:12px;color:#7a7a7a;line-height:1.7;text-align:center;">Need to move or cancel? Use the button above or call/WhatsApp ${{PHONE}}.</p>` : ''}}
<p style="margin:22px 0 0;font-family:Arial,sans-serif;font-size:14px;color:#b8b8b8;line-height:1.7;">Kind regards,<br><strong style="color:#f5c842;">Tidal Tech Solutions &ndash; Appointly</strong></p>`)}}
</td></tr>`
  const subject = `Tidal Tech Solutions – Appointly: ${{heading}} — ${{fmtDate(b.date)}} at ${{String(b.slot).slice(0, 5)}}`
  return {{ subject, html: emailShell(heading, inner) }}
}}
'''
admin_ts=f'''
// ── The business's own alert for a new online booking or a cancellation ──
function buildAdminEmail(b: Booking, type: string) {{
  const isNew = type === 'booking'
  const colour = isNew ? '#00c9b1' : '#ef4444'
  const status = isNew ? 'New booking' : 'Cancelled'
  const digits = String(b.phone || '').replace(/[^0-9]/g, '')
  const wa = digits.startsWith('0') ? '27' + digits.slice(1) : digits
  const lk = 'color:#00c9b1;text-decoration:none;'
  const row = (k: string, v: string) => v ? `<tr><td class="lbl" style="{LBL}">${{k}}</td><td style="{VAL}">${{v}}</td></tr>` : ''
  const phone = b.phone ? `${{esc(b.phone)}}<br><a href="tel:${{esc(b.phone)}}" style="${{lk}}font-size:13px;">Call</a>${{wa ? ` &nbsp;&middot;&nbsp; <a href="https://wa.me/${{wa}}" style="${{lk}}font-size:13px;">WhatsApp</a>` : ''}}` : ''
  const inner = `<tr><td class="px" style="padding:36px 40px 20px;{bg(BG_CARD)}">${{keep(`<div style="{BADGE}">${{status}}</div>
<h1 class="h1" style="{H1}">${{esc(b.name || 'A client')}}</h1>
<p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;color:#b8b8b8;line-height:1.75;">${{isNew ? 'just booked a meeting online.' : 'cancelled their meeting.'}}</p>
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="{BOX}"><tr><td style="padding:12px 20px;"><table cellpadding="0" cellspacing="0" border="0" width="100%">
${{row('Day', esc(fmtDate(b.date)))}}${{row('Time', esc(String(b.slot).slice(0, 5)) + ' (' + MINUTES + ' min)')}}${{row('With', esc(b.department_name))}}${{row('Phone', phone)}}${{row('Email', b.email ? `<a href="mailto:${{esc(b.email)}}" style="${{lk}}">${{esc(b.email)}}</a>` : '')}}${{row('Company', esc(b.company))}}${{row('About', esc(b.reason))}}
</table></td></tr></table>`)}}
<table cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td align="center" style="padding:30px 0 6px;"><a class="btn" href="${{PORTAL}}" style="{BTN}">&#128197; &nbsp; Open Appointly</a></td></tr></table>
</td></tr>`
  const subject = `${{isNew ? 'New booking' : 'Cancelled'}}: ${{b.name}} · ${{fmtDate(b.date)}} ${{String(b.slot).slice(0, 5)}}`
  return {{ subject, html: emailShell(subject, inner) }}
}}
'''
f=open('/home/claude/unify/full2.ts').read()
a=f.index('function emailShell('); z=f.index('\n// ── Sending:')
f=f[:a]+keepTS+shell_ts+'\n'+booking_ts+admin_ts+f[z:]
import re
nore=NOREPLY
f=re.sub(r'^const NOREPLY_FOOTER = `.*`$', lambda m:'const NOREPLY_FOOTER = `'+nore+'`', f, count=1, flags=re.M)
# footer must go inside the dark outer table so it sits on the dark background
f=f.replace("const withFooter = (h: string) => h.includes('</body>') ? h.replace('</body>', NOREPLY_FOOTER + '</body>') : h + NOREPLY_FOOTER",
 "const withFooter = (h: string) => h.includes('<!--NOREPLY-->') ? h.replace('<!--NOREPLY-->', NOREPLY_FOOTER) : h.includes('</body>') ? h.replace('</body>', NOREPLY_FOOTER + '</body>') : h + NOREPLY_FOOTER")
assert '<!--NOREPLY-->' in f
open('index.ts','w').write(f)
