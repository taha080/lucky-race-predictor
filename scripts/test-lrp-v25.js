// Tests for lrp-v25 (9 Dec 2026, user's approval: "changing kar lo jo
// tumhein lagta hai karni chahiye"):
//   1. HISTORY_HALF_LIFE_RACES 50 -> 25 in js/config.js (recent races
//      count more). Walk-forward replay on the owner's 859 classified
//      saved races: HIGH 50.6% -> 51.3%; untouched last-200 holdout
//      HIGH 52.5% -> 53.5%. Speed weight stays 0.8.
//   2. saveRace() in-flight guard: a double tap on a slow network can
//      no longer insert the same race twice.
//   3. Cloud-save honesty: when the server rejects an insert/update/
//      delete (Log Race, feedback save, CSV import, Edit, Delete), the
//      app shows an error toast instead of 'Race saved', and does not
//      keep the local-only change that would vanish on the next sync.
//   4. Admin-email typo 'ahantaha16@gmail.com' removed from
//      ADMIN_EMAILS (correct ahsantaha16@gmail.com kept).
// Run from the repo root:
//   node scripts/test-lrp-v25.js
// Exit code 0 = all pass, 1 = any failure.
'use strict';
var fs = require('fs');
var path = require('path');

var app = require(path.join(__dirname, '..', 'js', 'app.js'));
var configText = fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8');
var appText = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
var swText = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

var passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('PASS  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}
function approx(a, b, eps) { return Math.abs(a - b) < (eps || 1e-9); }

// --- 1. Half-life 25 in config; speed weight still 0.8 ---
check('v25 (1a) config HISTORY_HALF_LIFE_RACES is 25',
  /HISTORY_HALF_LIFE_RACES:\s*25\b/.test(configText));
check('v25 (1b) config no longer sets half-life 50',
  !/HISTORY_HALF_LIFE_RACES:\s*50\b/.test(configText));
check('v25 (1c) speed weight still 0.8', app.V22_SPEED_WEIGHT === 0.8);
check('v25 (1d) decayWeight halves at age 25 with half-life 25',
  approx(app.decayWeight(25, 25), 0.5) && approx(app.decayWeight(0, 25), 1) &&
  approx(app.decayWeight(50, 25), 0.25));
check('v25 (1e) recent race outweighs old race more at half-life 25 than 50',
  app.decayWeight(25, 25) < app.decayWeight(25, 50));

// --- 2. saveRace in-flight guard ---
check('v25 (2a) saveRaceInFlight flag exists and starts false',
  /var saveRaceInFlight = false;/.test(appText));
check('v25 (2b) saveRace returns early while a save is in flight',
  /if \(saveRaceInFlight\) \{ toast\('Saving… please wait\.'\); return; \}/.test(appText));
check('v25 (2c) guard is set before the async save and cleared in finally',
  /saveRaceInFlight = true;[\s\S]*?finally \{\s*saveRaceInFlight = false;/.test(appText));

// --- 3. Cloud-save honesty ---
check('v25 (3a) cloudMode helper distinguishes cloud from demo mode',
  /function cloudMode\(\) \{ return !!\(sb && currentUser\); \}/.test(appText));
check('v25 (3b) Log Race insert failure in cloud mode shows error, not success',
  /if \(!saved && cloudMode\(\)\) \{\s*toast\('Could not save to server/.test(appText));
check('v25 (3c) feedback save failure in cloud mode shows error and clears answer',
  (appText.match(/if \(!saved && cloudMode\(\)\)/g) || []).length >= 2);
check('v25 (3d) Edit failure in cloud mode reverts the local change',
  /if \(!updated && cloudMode\(\)\) \{\s*if \(idx !== -1\) races\[idx\] = previous;/.test(appText));
check('v25 (3e) Delete failure in cloud mode restores the race',
  /if \(!deleted && cloudMode\(\)\) \{[\s\S]*?races\.splice\(/.test(appText));
check('v25 (3f) CSV import counts server failures separately',
  /cloudFailed \+= 1; continue;/.test(appText) &&
  /failed to save to server/.test(appText));
check('v25 (3g) success toast still shown on a real save',
  /toast\('Race saved\. Model updated\.'\);/.test(appText));

// --- 4. Admin email typo removed ---
check('v25 (4a) typo admin email ahantaha16@gmail.com is gone',
  configText.indexOf('ahantaha16@gmail.com') === -1);
check('v25 (4b) correct admin email ahsantaha16@gmail.com kept',
  configText.indexOf('ahsantaha16@gmail.com') !== -1);

// --- 5. Version bump ---
check('v25 (5a) APP_VERSION is v26 (bumped by lrp-v26)', /var APP_VERSION = 'v26';/.test(appText));
check('v25 (5b) service worker cache is lrp-v26 (bumped by lrp-v26)', /const CACHE = 'lrp-v26';/.test(swText));

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
