# Appointly emails (Tidal Tech Solutions – Appointly)

All emails send from **appointly@tidaltech.co.za** as **"Tidal Tech Solutions – Appointly (no-reply)"**, through Gmail SMTP (appointly.software@gmail.com + an App Password).

| Email | Where it lives | Subject |
|---|---|---|
| Sign-up confirmation | Supabase → Authentication → Emails → *Confirm sign up* (`confirm-signup.html`) | Thank you for signing up to Tidal Tech Solutions – Appointly |
| Password reset | Supabase → Authentication → Emails → *Reset password* (`reset-password.html`) | Tidal Tech Solutions – Appointly password reset |
| Booking confirmed / moved / cancelled | Edge Function `send-email` (`../Functions/Send-email/index.ts`) | Tidal Tech Solutions – Appointly: Your meeting is confirmed — *date* at *time* |

## Settings these need
- **Authentication → Emails → SMTP Settings**: custom SMTP on · sender `appointly@tidaltech.co.za` · name `Tidal Tech Solutions – Appointly (no-reply)` · host `smtp.gmail.com` · port `587` · username `appointly.software@gmail.com` · password = Gmail App Password.
- **Edge Functions → Secrets**: `GMAIL_USER` = appointly.software@gmail.com, `GMAIL_APP_PASSWORD` = the same App Password.
- **Authentication → URL Configuration**: Site URL `https://appointly.tidaltech.co.za/`.
- In Gmail, appointly@tidaltech.co.za must stay a verified "Send mail as" address.

The files here are copies for safekeeping. The live versions are the ones in the Supabase dashboard.
