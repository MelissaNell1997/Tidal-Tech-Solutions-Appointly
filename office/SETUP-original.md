# Office Buddy – setup guide for a new client

Office Buddy by Tidal Tech Solutions. This folder is the blank version of the app: no client details, no sample data, standard Office Buddy colours.

This version has quotes, invoices, clients (with customer codes), payments, sales and a packages & services price list. It has no job cards.

## What's in this folder

| File | What it is | Change per client? |
|---|---|---|
| `index.html` | The whole app | No |
| `config.js` | Supabase connection, business name, **colours and fonts** | **Yes** |
| `logo.png` | Client logo on the sign-in screen and first PDFs (square PNG, about 512×512) | **Yes** |
| `icon-192.png`, `icon-512.png` | Home-screen icon when installed (square PNG) | **Yes** |
| `manifest.webmanifest` | App name, colours and icon for installing | **Yes** (name, colours, site address) |
| `office-buddy.png` | Office Buddy footer logo | No |
| `sw.js`, `netlify.toml` | Install support and security headers | No |
| `supabase_schema.sql` | Database setup (tables, security, storage) | Run once per Supabase project |

## Colours and fonts

Everything is in `config.js` under `palette` and `fonts`. Every screen, button, chart and PDF picks the colours up automatically. You never need to edit `index.html`.

| Setting | Where it shows |
|---|---|
| `dark` | Sidebar, phone menu, sign-in screen, the "Outstanding" card, loading screen |
| `primary` | Main brand colour: links, active menu items, document titles, totals |
| `accent` | Second brand colour: highlights, charts, focus rings, the line on top of PDFs |
| `accentLight` | Small labels and the active menu item on the dark areas |
| `tint` | Soft wash behind tabs, table headers and PDF section bars |
| `background`, `ink`, `muted`, `line` | Page background, main text, secondary text, borders |
| `onDark`, `onDarkMuted` | Text on the dark areas |
| `buttonText` | Text on the main buttons (use dark text if your button colours are light) |
| `button` (optional) | A custom button fill, e.g. a gradient |

Also set `background_color` and `theme_color` in `manifest.webmanifest` to the `dark` colour, so the phone's splash screen matches.

Fonts can be any Google Font. Set `headingSerif: true` for a serif heading font, and `documentTitle: "serif"` for a serif INVOICE / QUOTATION title on PDFs.

### Example: Carbon Media (black and rose gold)

```js
palette: {
  dark: "#0e0e10", primary: "#8e5241", accent: "#c98b74", accentLight: "#f1cdb8",
  tint: "#f4ece6", background: "#f7f4ef", ink: "#1a1a1d", muted: "#6b655d", line: "#e9e1d6",
  onDark: "#f3eee5", onDarkMuted: "#a9a59d", buttonText: "#1a1a1d",
  button: "linear-gradient(120deg,#9b5a47 0%,#c98b74 30%,#f1cdb8 52%,#c07f68 74%,#8e5241 100%)"
},
fonts: { heading: "Cormorant Garamond", body: "Manrope", headingSerif: true, documentTitle: "serif" }
```

## Option A – new client in your shared database (recommended)

All clients can share one Supabase project. Each business only ever sees its own data, because Row Level Security is on every table.

1. **Copy this folder** for the client, e.g. `office-buddy-joes-electrical`.
2. **Edit `config.js`:** set `url` and `anonKey` to the shared project, set `businessName`, `nameLine1` and `nameLine2`, and fill in the `palette` and `fonts`.
3. **Replace `logo.png`, `icon-192.png` and `icon-512.png`** with the client's logo, keeping the same file names.
4. **Edit `manifest.webmanifest`:** change `name`, `short_name`, the two colours and the address in `related_applications`.
5. **Create their login:** in Supabase, go to Authentication → Users → **Add user** → **Create new user**, enter their email and a temporary PIN of 6+ digits, and tick **Auto Confirm User**.
6. **Fill in their Profile before hand-over:** business details, banking details, VAT on/off, currency, terms and their packages & services with prices. Ask Claude to load them straight into the database if you have them.
7. **Publish:** in Netlify, drop a zip of this folder on Netlify Drop (or Add new project → Deploy manually). Rename the project, e.g. `joes-electrical`, then under **Project configuration → General → Who can see it** set **Previews only** so the live site is public.
8. **Point the domain (optional):** in Netlify, go to Domain management and add e.g. `joes.officebuddy.co.za`.
9. **Supabase links:** under Authentication → URL Configuration, add the new address to **Redirect URLs**, e.g. `https://joes.netlify.app/**`, so Forgot PIN works.
10. **Hand over:** send the client the link, their email and temporary PIN (privately), and ask them to tap **Forgot PIN?** to set their own and **Install app** to put it on their phone.

## Option B – a client with their own separate database

1. Create a new Supabase project. On the free plan you get up to 2 projects; on a paid plan, about $10/month per extra project.
2. In that project, open **SQL Editor**, paste all of `supabase_schema.sql` and click **Run**.
3. Under **Authentication → Sign In / Providers**, switch off **Allow new users to sign up**.
4. Under **Authentication → URL Configuration**, set the **Site URL** to the client's web address.
5. Then follow steps 1–10 of Option A, using this project's URL and anon key.

If your shared database was set up from an older blueprint, run the last two lines of `supabase_schema.sql` once (customer codes and currency). The shared Office Buddy database already has them.

## Password-reset emails

In Supabase, go to **Authentication → Emails → SMTP Settings** and use the Office Buddy Gmail:

- Host `smtp.gmail.com`, port `465`
- Username: the Office Buddy Gmail address
- Password: a Gmail **app password** (never the normal password)
- Sender name: `Office Buddy` (or the client's business name)

## Netlify notes

- Each production upload costs 15 credits (300 per month on the free plan).
- New free Netlify teams show a "Powered by Netlify" badge that can't be switched off. Teams created before 30 October 2026 can still switch it off under **Project configuration → General → Powered by Netlify badge**.

## Security checklist for each client

- [ ] Sign-ups switched off (Option B) or shared project already locked
- [ ] Client's address added to Redirect URLs
- [ ] Client signed in and changed their PIN
- [ ] Operator agreement (POPIA) signed with the client
- [ ] Backups running (paid Supabase plan, or the nightly export)
