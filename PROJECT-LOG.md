# Project log

## 25 November 2026: full rebuild from the original project

The earlier working copy (all changes from the previous sessions) was no longer on this computer: the `hybridz` folder had been replaced by the original project. Everything on the earlier list was rebuilt from that original, then checked.

### Done

1. **Runs on Windows**: Node.js 26 installed (it was missing), database library upgraded to better-sqlite3 13 (no Visual Studio needed), test cleanup fixed for Windows.
2. **Coach messages reach the client**: live updates reconnect by themselves, notice a silent dead connection, and catch up after sleep, a lost connection or a server restart. The chat always opens on the newest message, also once photos load. One merged notification per burst of coach messages. "Écrire à votre coach" card on the home and dashboard screens with the unread count. App files are always revalidated, so phones never keep an old version.
3. **Email verification with a 6-digit code**: 15 minutes, locks after 5 wrong tries, activates the account and signs in. Unverified accounts cannot sign in. Earlier reservations attach only after verification. Admin button **Confirmer manuellement**.
4. **Guests see nothing**: the server sends a guest only the theme and logos; the app shows only welcome and sign-in.
5. **Forgot password** with a code by email, in the athlete app and in the admin app.
6. **Admin menu by task** (Challenges, Coaching, Personnes, Réglages), sidebar on PC, bottom bar with **Plus** on phones, number badges.
7. **New admin pages**: Réservations (filter by competition, totals), Photos de course (drop many photos, progress bar, mark paid from the panel), Clients coaching (Accepter, Refuser, Marquer payé, Marquer terminé, Chat), Tous les clients (filters, Non confirmé tag).
8. **PC version of the admin**: sidebar, dashboard grid, table rows, editing panel on the right, two-pane chat.
9. **French everywhere**: written directly in the app code (not translated on screen), server messages, emails, CSV export (semicolons for French Excel), demo content (one-time conversion that changes only exact demo texts), dates and numbers in French format.
10. **Going online**: step-by-step guide `GO-LIVE.md` (domain, server, HTTPS, business email with SPF/DKIM/DMARC, backups, launch checklist). `npm run backup` added.
11. **Demo dates** are now relative to today, so the demo always has a finished, an open and upcoming competitions.

### Checked

- 15 automatic tests pass (`npm test`).
- Browser robot, athlete app (phone size): guest lockout, sign-up with code, wrong code message, forgot password, every screen, 130 button clicks, chat scrolls to the newest message. No errors except the deliberate wrong code and empty password.
- Browser robot, admin app at PC size and phone size: every menu page and tab, 227 button clicks each, race photo upload (3 photos), manual confirmation, two-pane chat on PC. No errors except the deliberate empty password.
- Live check: a coach message reaches the open athlete app in under 1.5 s, and a message sent while the phone was offline appears once it reconnects.
- Leftover-English check over every screen visited by the robots: nothing left. Proper names stay as they are (HYROX, station names such as SkiErg or Wall Balls, Instagram, WhatsApp).
- Screenshots of the current version: `..\preview\`.

### Later the same day

- Email sending switched on with the Gmail App password (test email accepted by Gmail).
- HYROX categories: one-tap buttons in the competition editor (Homme, Femme, Double Homme, Double Femme, Double Mixte, HYBRID, CROSSFIT). Doubles ask for the partner's name. Rankings are per category, in the athlete app, the admin and the results notification.
- Automatic closing: at the competition's date and start time (Tunisia time), registrations close (status *Fermé*); 24 hours later the competition becomes *Terminé*. Checked every 30 seconds, and right when a competition is saved.
- 17 automatic tests pass; browser checks pass with no English left.

## 30 November 2026: second full check

- A competition becomes *Complet* by itself when its last place is taken, and reopens if a place is freed before the start.
- Sign-ups never confirmed within 7 days (and with nothing attached) are removed automatically.
- The admin can delete a client account (reservations stay in the lists, without the account).
- An expired or deleted login now signs the person out cleanly instead of showing an empty app.
- Race day: the countdown says the competition has started instead of showing zeros.
- The competitions list in the admin shows places taken ("12 / 200 inscrits").
- Email: never sent to demo or test addresses; MAIL_DISABLED=true turns sending off for test copies.
- Mistake: test copies of the app run that day sent real emails through the Gmail to test and demo addresses (bounces). Fixed as above.
- New design approved and applied to both apps (`public/shared/pro.css`): less neon glow, flat cards, coloured status labels, grey secondary buttons, a real table for reservations on PC, a compact welcome band on the PC dashboard.
- No flash of the sign-in screen at start-up when already signed in (a small spinner instead).
- Branded emails: HTML version with the HYBRID Z header, a large code box, details as a small table and contact details at the bottom; the plain text is still sent alongside.
- 19 automatic tests pass; browser robots pass on the athlete app and the admin (PC and phone).

### Still open (your part)

- Paste the Google App password in `.env` (`SMTP_PASS=`), then `npm run mail:test -- you@gmail.com`.
- Change the Gmail password (it was shared in an earlier chat) and the admin password (Réglages > Compte).
- The admin "forgot password" sends the code to `ADMIN_EMAIL` (`admin@hybridz.tn`): it only helps once that is a real mailbox.
- Going online: follow `GO-LIVE.md`.
