// Tests for lrp-v27: email-OTP-only login helpers + 30-day premium.
// Run from repo root: node scripts/test-lrp-v27.js
'use strict';
var fs = require('fs');
var path = require('path');
var app = require(path.join(__dirname, '..', 'js', 'app.js'));
var passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('PASS  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}

// --- email normalisation / validation ---
check('email: trims and lowercases',
  app.normalizeEmailInput('  MirzaTemure@Gmail.COM ') === 'mirzatemure@gmail.com');
check('email: normal gmail accepted', app.isValidEmailAddress('mirzatemure@gmail.com'));
check('email: missing @ rejected', !app.isValidEmailAddress('mirzatemuregmail.com'));
check('email: comma instead of dot rejected', !app.isValidEmailAddress('mirzatemure@gmail,com'));
check('email: space inside rejected', !app.isValidEmailAddress('mirza temure@gmail.com'));
check('email: empty rejected', !app.isValidEmailAddress(''));
check('email: no domain dot rejected', !app.isValidEmailAddress('a@localhost'));

// --- starter username from email ---
check('username: from prefix', app.defaultUsernameFromEmail('mirzatemure@gmail.com') === 'mirzatemure');
check('username: dots become underscore', app.defaultUsernameFromEmail('taha.ahsan@gmail.com') === 'taha_ahsan');
check('username: too short gives null', app.defaultUsernameFromEmail('ab@gmail.com') === null);
check('username: capped at 20 chars',
  app.defaultUsernameFromEmail('abcdefghijklmnopqrstuvwxyz@gmail.com').length === 20);

// --- friendly errors ---
check('error: rate limit tells user to wait',
  /wait a few minutes/i.test(app.friendlyOtpError('email rate limit exceeded', 'send')));
check('error: invalid format tells user to check spelling',
  /check the spelling/i.test(app.friendlyOtpError('Unable to validate email address: invalid format', 'send')));
check('error: expired code tells user to resend',
  /expired/i.test(app.friendlyOtpError('Token has expired or is invalid', 'verify')));
check('error: wrong code is plain',
  /not correct/i.test(app.friendlyOtpError('Invalid token', 'verify')));
check('error: unknown error passes through',
  app.friendlyOtpError('Something odd', 'send') === 'Something odd');

// --- 30-day premium ---
var start = Date.UTC(2026, 11, 12, 13, 0, 0);
check('premium: exactly 30 days from activation',
  app.premiumExpiryDate(start).getTime() === start + 30 * 24 * 60 * 60 * 1000);
check('premium: 12 Dec grant ends 11 Jan',
  app.premiumExpiryDate(start).toISOString().indexOf('2027-01-11') === 0);

// --- login flow wiring in source ---
var src = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
check('flow: uses signInWithOtp with shouldCreateUser',
  /signInWithOtp\(/.test(src) && /shouldCreateUser: true/.test(src));
check('flow: verifies with verifyOtp type email',
  /verifyOtp\(\{ email: sentTo, token: token, type: 'email' \}\)/.test(src));
check('flow: no password sign-in left', src.indexOf('signInWithPassword') === -1);
check('flow: no password sign-up left', src.indexOf('auth.signUp') === -1);
check('flow: no forgot-password left', src.indexOf('resetPasswordForEmail') === -1);
check('flow: Send code button exists', src.indexOf("'Send code'") !== -1);
check('flow: version is v27', app.APP_VERSION === 'v27');

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
