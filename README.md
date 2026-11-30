# HYBRID Z

A platform for HYROX, HYBRID and CrossFit competitions and private coaching:

- an **athlete app** (phone-sized, installable on the home screen),
- an **admin app** for the organizer and coach (phone and PC),
- one server and database that connects them, with live updates in both directions.

Both apps are in French.

| What | Address | Login |
|---|---|---|
| Athlete app | `http://localhost:3000/` | demo athlete `wael@demo.hybridz.tn` / `hybridz2026` |
| Admin app | `http://localhost:3000/admin/` | `admin@hybridz.tn` / `ChangeMe-2026` (change it in **Réglages > Compte**) |
| Both side by side | `http://localhost:3000/demo` | none |

Other demo athletes: `athlete0@demo.hybridz.tn` to `athlete23@demo.hybridz.tn`, `sami@demo.hybridz.tn`, `lina@demo.hybridz.tn`, all with `hybridz2026`.

## Commands

Requires Node.js 22 or newer. Run them in this folder.

```bash
npm install          # once, after copying the project
npm start            # start the app (it runs while this window stays open)
npm test             # the 15 automatic tests, on a temporary database
npm run mail:test -- you@gmail.com   # check the email settings
npm run backup       # copy the database and photos into ./backups
npm run seed:reset   # wipe everything and reload the demo content
```

## Athlete app

- **Locked for guests**: without an account, only the welcome and sign-in screens show. The server sends no competition or coaching data to a guest.
- **Sign-up with a 6-digit code** sent to the email typed. The code works for 15 minutes, locks after 5 wrong tries, activates the account and signs in.
- **Forgot password**: a code by email, then a new password.
- **Competitions**: list, details, live countdown, places left, price, categories.
- **Reserve a place** in 3 steps. No online payment: the reservation stays *En attente* until it is paid in person and the organizer marks it paid.
- **Dashboard**: next competition, coach card with unread messages, best rank, record, progress chart, latest result.
- **Results**: total, position, race profile, each activity with pace and elapsed time, fastest and slowest, personal records, podium and leaderboard.
- **Gallery**: private race photos, locked until the photography option is paid, downloadable.
- **Coaching**: services, coach, packages, testimonials, FAQ, request form, private chat with photos, read receipts and typing indicator.
- **Notifications**: a burst of coach messages makes one notification ("3 nouveaux messages de votre coach"), plus counters on the menu.
- **Profile**: photo with cropping, details, password change.

## Admin app

The menu is grouped by task: a sidebar on PC, a bottom bar with **Plus** on phones. Number badges show waiting payments, new coaching requests and unread messages.

| Group | Pages |
|---|---|
| | Tableau de bord |
| Challenges | Réservations (filter by competition and status, totals, mark paid, export to Excel), Photos de course, Résultats et chronos, Compétitions |
| Coaching | Clients coaching (Accepter, Refuser, Marquer payé, Marquer terminé, Chat), Messages, Formules et coach |
| Personnes | Tous les clients (filters: Challenges, Coaching, Acheteurs de photos, Non confirmés; *Confirmer manuellement*) |
| Réglages | Site et apparence, Journal d’activité, Compte |

- **Competitions and HYROX categories**: one-tap buttons for HYROX Homme, Femme, Double Homme, Double Femme, Double Mixte (plus HYBRID and CROSSFIT), and any category can be typed. For doubles, athletes give their partner's name when reserving. Results are ranked per category.
- **Automatic closing**: registrations close by themselves at the competition's date and start time (Tunisia time, setting `TIMEZONE`), and the competition becomes *Terminé* 24 hours later. To reopen, move the date or time later.
- **Photos de course**: pick a competition, see only the clients who bought photography, click one and drop in their photos. Many at once, no cropping, with a progress bar. Large camera photos are reduced to 2400 px before sending. You can mark the reservation paid from the same panel.
- On **PC**: sidebar, editing panel on the right, conversations and chat side by side.
- **Live updates**: both apps update without reloading. They reconnect by themselves and catch up after sleep, a lost connection or a server restart.

## Design

Both apps load `public/shared/pro.css` last: the calmer professional look (flat cards, coloured status labels, a table for reservations on PC). Remove its `<link>` from `public/client/index.html` and `public/admin/index.html` to return to the original neon look.

## Email

Emails are sent as plain text plus a branded HTML version (code in a large box, booking details as a small table, your contact details from **Site et apparence** at the bottom). They are never sent to the demo or test addresses (`@demo.hybridz.tn`, `@test.tn`). Set `MAIL_DISABLED=true` to turn sending off entirely.

Set in `.env` (see `.env.example`). It sends the sign-up code, the password-reset code, reservation and payment confirmations, and coaching updates. Without SMTP settings, emails are only written in the server window, codes included. To stop emails landing in spam, use an address on your own domain: see **GO-LIVE.md**, step 6.

If a client never receives the code, open the client in **Tous les clients** and press **Confirmer manuellement**.

## Security

- Passwords are hashed (bcrypt). Logins last 30 days.
- Every action is checked on the server: a client only sees their own data; only the admin can record payments, enter times, publish results or edit content.
- Private photos (chat, race photos, profile photos) are never public. Race photos are served to their owner only once paid.
- Sign-in, sign-up, code checks and password resets are rate-limited. Codes are stored hashed and lock after 5 wrong tries.
- Reservations made earlier with an email are attached to an account only once that email is verified.
- Uploaded files are checked to be real images.

## Going online

Step by step, in **GO-LIVE.md**: domain, server, HTTPS, business email, daily backups and a checklist before launch.

## How it is built

```
server/
  index.js      web server, static files, start-up
  api.js        all API routes (auth and codes, client, chat, admin)
  state.js      the data each app loads
  db.js         SQLite schema, migrations, helpers
  auth.js       sign-in tokens, password hashing, rate limits
  uploads.js    images: public (site content) and private (chat, race photos, avatars)
  events.js     live updates over Server-Sent Events
  mailer.js     email; mail-test.js checks the settings
  seed.js       admin account and demo content; demo-fr.js turns the demo texts into French
  backup.js     npm run backup
public/
  client/       athlete app
  admin/        admin app (desktop.css: PC layout)
  shared/       API helper with live updates, photo cropper, shared styles
  assets/       photos and logos
tests/          API tests (15)
deploy/         nginx and systemd files used by GO-LIVE.md
```

Node.js with Express and SQLite (better-sqlite3). No build step: plain HTML, CSS and JavaScript. The French texts are written directly in the app code. The database keeps the status values in English (`Pending`, `Paid`...), and the apps display them in French.

## Not included

- **Online payment**, by choice: everyone pays in person and the organizer marks it paid.
- **Phone push notifications**: notifications appear in the app (with counters) and by email.
