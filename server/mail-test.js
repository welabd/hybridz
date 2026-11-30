'use strict';
/* Checks the email settings in .env and sends one test email:  npm run mail:test -- you@example.com */
const config = require('./config');
const { testSend } = require('./mailer');

const to = process.argv[2];
if (!to || !/^\S+@\S+\.\S+$/.test(to)) {
  console.log('Usage: npm run mail:test -- you@example.com');
  process.exit(1);
}
console.log(`Sending a test email from ${config.mailFrom} to ${to} through ${config.smtp ? config.smtp.host : '(no SMTP set)'}...`);
testSend(to)
  .then((info) => { console.log('Sent. Server answer:', info.response || 'OK'); console.log('Check the inbox, and the spam folder.'); process.exit(0); })
  .catch((e) => {
    console.error('Failed:', e.message);
    if (/Invalid login|Username and Password not accepted|535/i.test(e.message)) console.error('The address or the App password is wrong. For Gmail, SMTP_PASS must be a 16-letter App password, not your normal password.');
    process.exit(1);
  });
