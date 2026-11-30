# Putting HYBRID Z online, step by step

This guide takes the app from your computer to a real address like `https://hybridz.tn`, with a business email and daily backups.

You do the account parts (buying, paying, logging in). The server commands are written out so you can copy and paste them. Plan an afternoon.

**What it costs, roughly**

| What | Example providers | Price |
|---|---|---|
| Domain name (`hybridz.tn` or `hybridz.com`) | For `.tn`: a registrar accredited by ATI. For `.com`: OVH, Namecheap, Gandi | 10 to 40 € per year |
| Small server (VPS), Ubuntu 24.04, 2 GB memory | Hetzner, OVH, DigitalOcean | 4 to 8 € per month |
| Email on your domain (`contact@hybridz.tn`) | Zoho Mail, Google Workspace, OVH email | 0 to 6 € per month |

---

## 1. Buy the domain

1. Buy the domain at a registrar.
2. Keep the login of the registrar account. You need its **DNS settings** page in step 3.

## 2. Rent the server

1. Create a VPS with **Ubuntu 24.04**, at least 2 GB of memory, in a European data centre (closest to Tunisia).
2. The provider gives you an **IP address** (like `203.0.113.10`) and a way to log in as `root`.
3. On Windows, open **PowerShell** and connect: `ssh root@203.0.113.10`

## 3. Point the domain to the server

In the registrar's DNS settings, add two records:

| Type | Name | Value |
|---|---|---|
| A | `@` (the domain itself) | your server IP |
| A | `www` | your server IP |

It can take from a few minutes to a few hours before the name works.

## 4. Install the app on the server

Run these commands on the server, one block at a time.

**Software** (Node.js 24, nginx web server, Certbot for HTTPS):

```bash
apt update && apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs nginx certbot python3-certbot-nginx
```

**Copy the project** from your computer. Run this in PowerShell **on your computer**, in the `Downloads\hybridz` folder. Do not copy `node_modules`, `data` or `.env`:

```powershell
scp -r hybridz\server hybridz\public hybridz\deploy hybridz\package.json hybridz\package-lock.json root@203.0.113.10:/opt/hybridz/
```

(Create the folder first on the server with `mkdir -p /opt/hybridz`.)

**Install and configure** (back on the server):

```bash
cd /opt/hybridz
npm ci --omit=dev
cp deploy/hybridz.service /etc/systemd/system/
nano .env
```

In `nano`, paste the settings below, then save with Ctrl+O, Enter, and leave with Ctrl+X. Generate `JWT_SECRET` with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

```
NODE_ENV=production
PORT=3000
JWT_SECRET=paste-the-long-random-text-here
ADMIN_EMAIL=admin@hybridz.tn
ADMIN_PASSWORD=choose-a-strong-password
ADMIN_NAME=Mohamed
SEED_DEMO=false
DATA_DIR=data
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=hybridz.tn@gmail.com
SMTP_PASS=your-16-letter-app-password
MAIL_FROM=HYBRID Z <hybridz.tn@gmail.com>
```

`SEED_DEMO=false` means the real site starts empty, without the demo athletes.

**Start it, and keep it running after a restart:**

```bash
mkdir -p data && chown -R www-data:www-data /opt/hybridz
systemctl daemon-reload
systemctl enable --now hybridz
systemctl status hybridz      # should say "active (running)"
```

## 5. HTTPS (the padlock)

```bash
cp /opt/hybridz/deploy/nginx.conf /etc/nginx/sites-available/hybridz
ln -s /etc/nginx/sites-available/hybridz /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
```

If your domain is not `hybridz.tn`, change the two `server_name` lines with `nano /etc/nginx/sites-available/hybridz`.

Then get the free certificate. Certbot fills in the certificate lines by itself:

```bash
certbot --nginx -d hybridz.tn -d www.hybridz.tn
nginx -t && systemctl reload nginx
```

Open `https://hybridz.tn` (athletes) and `https://hybridz.tn/admin/` (you). The certificate renews by itself.

## 6. Email on your own domain (so codes stop landing in spam)

A free Gmail with no history is the reason emails go to spam. An address on your domain, with the three DNS records below, fixes most of it.

1. Create a mailbox such as `contact@hybridz.tn` at Zoho Mail, Google Workspace or your registrar.
2. The provider shows DNS records to add at your registrar. Add all of them:
   - **MX**: where your email is received.
   - **SPF** (a TXT record starting with `v=spf1`): which servers may send for your domain.
   - **DKIM** (a TXT record the provider generates): a signature that proves the email is really from you.
   - **DMARC** (a TXT record named `_dmarc`, value `v=DMARC1; p=none; rua=mailto:contact@hybridz.tn`): tells inboxes what to do with fakes.
3. Wait until the provider says the domain is verified.
4. Put the provider's SMTP settings in `/opt/hybridz/.env`. For Zoho, for example:
   `SMTP_HOST=smtp.zoho.eu`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=contact@hybridz.tn`, `SMTP_PASS=`(an app password from Zoho), `MAIL_FROM=HYBRID Z <contact@hybridz.tn>`
5. Restart and test:

```bash
systemctl restart hybridz
cd /opt/hybridz && sudo -u www-data npm run mail:test -- your-personal@gmail.com
```

## 7. Daily backups

Everything is in `/opt/hybridz/data`. This saves a copy every night at 3:00 and keeps the last 14 days:

```bash
crontab -e
```

Add this line at the end, then save:

```
0 3 * * * cd /opt/hybridz && /usr/bin/npm run backup >> /var/log/hybridz-backup.log 2>&1
```

A backup on the same server does not protect you if the server is lost. Turn on the provider's automatic **snapshots** (about 1 € per month), or download the `backups` folder to your computer once a week:

```powershell
scp -r root@203.0.113.10:/opt/hybridz/backups C:\Users\welab\Documents\hybridz-backups
```

## 8. Before you announce it

- [ ] Sign in to `/admin/` and change the admin password in **Réglages > Compte**.
- [ ] Create a test athlete account with your personal email: the 6-digit code arrives (check spam the first time and mark it "not spam").
- [ ] Try **Mot de passe oublié** once.
- [ ] Fill in **Site et apparence**, **Formules et coach** and the first **Compétition**.
- [ ] On your phone, open the site and add it to the home screen.
- [ ] Delete the test athlete from your list later, or keep it for testing.

## Updating the app later

Copy the new `server` and `public` folders as in step 4, then:

```bash
cd /opt/hybridz && npm ci --omit=dev && systemctl restart hybridz
```

The `data` folder and `.env` are never replaced, so nothing is lost.

## If something goes wrong

| Problem | Check |
|---|---|
| The site does not open | `systemctl status hybridz`, then `journalctl -u hybridz -n 50` for the last messages |
| "502 Bad Gateway" | The app is stopped: `systemctl restart hybridz` |
| Codes do not arrive | `npm run mail:test -- you@gmail.com` shows the exact email error. Meanwhile, use **Confirmer manuellement** in the client's card |
| Live updates do not arrive | Keep the `/api/events` block of `deploy/nginx.conf` unchanged |
