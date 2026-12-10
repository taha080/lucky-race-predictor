// Tests for lrp-v26 (10 Dec 2026, user's approval: "kar do jaise
// tumhein theek lage"):
//   Display-only history note in the Predict flow. When the 3 picked
//   cars + the one pinned track/segment exactly match saved races, a
//   small note near the prediction shows the count and the past
//   winner(s) with their walk-forward tier. Walk-forward testing on
//   the saved data showed a past exact-match JACKPOT does not reliably
//   repeat (27% vs 21% base, within noise; HIGH+MID still covered
//   more), so the note must NEVER change the prediction or the backup.
// Run from the repo root:
//   node scripts/test-lrp-v26.js
// Exit code 0 = all pass, 1 = any failure.
'use strict';
var fs = require('fs');
var path = require('path');

var app = require(path.join(__dirname, '..', 'js', 'app.js'));
var appText = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
var indexText = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
var swText = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
var configText = fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8');

var passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('PASS  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}

// Newest-first, as the app holds saved races. Two exact matches for
// SUV + Car + Monster Truck with Dirt on Segment 1; the rest differ by
// cars, track, or segment and must not count.
var races = [
  { vehicles: ['Monster Truck', 'SUV', 'Car'], tracks: ['Dirt', 'unknown', 'unknown'], winner: 'Monster Truck' },
  { vehicles: ['Car', 'Monster Truck', 'SUV'], tracks: ['Dirt', 'Highway', 'Desert'], winner: 'SUV' },
  { vehicles: ['SUV', 'Car', 'ATV'], tracks: ['Dirt', 'unknown', 'unknown'], winner: 'SUV' },
  { vehicles: ['SUV', 'Car', 'Monster Truck'], tracks: ['Highway', 'unknown', 'unknown'], winner: 'Car' },
  { vehicles: ['SUV', 'Car', 'Monster Truck'], tracks: ['unknown', 'Dirt', 'unknown'], winner: 'Car' }
];
var cars = ['SUV', 'Car', 'Monster Truck'];
var pinDirtSeg1 = [
  { mode: 'pin', track: 'Dirt', chance: 100 },
  { mode: 'unknown', track: null, chance: 50 },
  { mode: 'unknown', track: null, chance: 50 }
];

// --- 1. Exact-match note: count + past winners with tier ---
check('v26 (1a) exact match note names count, track, segment, winners, tiers',
  app.repeatHistoryNote(1, 'Dirt', cars, races, app.DEFAULT_SPEEDS) ===
  'History: same cars + Dirt + Segment 1 seen 2 times before — winner: Monster Truck (JACKPOT), SUV (MID)');
check('v26 (1b) car order does not matter',
  app.repeatHistoryNote(1, 'Dirt', ['Monster Truck', 'Car', 'SUV'], races, app.DEFAULT_SPEEDS) ===
  app.repeatHistoryNote(1, 'Dirt', cars, races, app.DEFAULT_SPEEDS));
check('v26 (1c) selection note matches the pinned segment',
  app.selectionHistoryNote(cars, pinDirtSeg1, races, app.DEFAULT_SPEEDS) ===
  app.repeatHistoryNote(1, 'Dirt', cars, races, app.DEFAULT_SPEEDS));
check('v26 (1d) same track on a different segment is a different match',
  app.repeatHistoryNote(2, 'Dirt', cars, races, app.DEFAULT_SPEEDS)
    .indexOf('Segment 2 seen 1 time before') !== -1);

// --- 2. No note when incomplete or unmatched ---
check('v26 (2a) fewer than 3 cars: no note',
  app.selectionHistoryNote(['SUV', 'Car'], pinDirtSeg1, races, app.DEFAULT_SPEEDS) === '');
check('v26 (2b) no pinned track: no note',
  app.selectionHistoryNote(cars, [
    { mode: 'unknown', track: null }, { mode: 'unknown', track: null },
    { mode: 'unknown', track: null }
  ], races, app.DEFAULT_SPEEDS) === '');
check('v26 (2c) pinned track with no exact match: no note',
  app.repeatHistoryNote(1, 'Desert', cars, races, app.DEFAULT_SPEEDS) === '');
check('v26 (2d) unknown/invalid inputs: no note, no throw',
  app.repeatHistoryNote(0, 'Dirt', cars, races) === '' &&
  app.repeatHistoryNote(1, 'unknown', cars, races) === '' &&
  app.repeatHistoryNote(1, 'Dirt', cars, null) === '' &&
  app.selectionHistoryNote(null, null, null) === '');

// --- 3. Compact at a glance: at most 3 winners named ---
var many = [];
for (var i = 0; i < 5; i++) {
  many.push({ vehicles: cars.slice(), tracks: ['Dirt', 'unknown', 'unknown'], winner: 'SUV' });
}
check('v26 (3a) many matches: count shown, winners capped, rest summarised',
  app.repeatHistoryNote(1, 'Dirt', cars, many, app.DEFAULT_SPEEDS) ===
  'History: same cars + Dirt + Segment 1 seen 5 times before — winner: SUV (HIGH), SUV (HIGH), SUV (HIGH), +2 more');
check('v26 (3b) invalid past winner: named without a tier, no throw',
  app.repeatHistoryNote(1, 'Dirt', cars, [
    { vehicles: cars.slice(), tracks: ['Dirt', 'unknown', 'unknown'], winner: 'ATV' }
  ], app.DEFAULT_SPEEDS) ===
  'History: same cars + Dirt + Segment 1 seen 1 time before — winner: ATV');

// --- 4. Display only: prediction and weights untouched ---
var input = {
  vehicles: cars, seg1Hint: pinDirtSeg1[0], seg2Hint: pinDirtSeg1[1],
  seg3Hint: pinDirtSeg1[2], speeds: app.DEFAULT_SPEEDS, races: races
};
var before = JSON.stringify(app.computePrediction(input).ranked);
app.selectionHistoryNote(cars, pinDirtSeg1, races, app.DEFAULT_SPEEDS);
check('v26 (4a) building the note does not change the prediction',
  JSON.stringify(app.computePrediction(input).ranked) === before);
check('v26 (4b) speed weight still 0.8 and half-life still 25',
  app.V22_SPEED_WEIGHT === 0.8 && /HISTORY_HALF_LIFE_RACES:\s*25\b/.test(configText));
check('v26 (4c) note code makes no network or database calls',
  !/repeatHistoryNote[\s\S]*?fetch\(/.test(appText.split('function selectionHistoryNote')[0].split('function repeatHistoryNote')[1] || '') &&
  appText.indexOf('selectionHistoryNote(pred.vehicles') !== -1);

// --- 5. Live wiring: element exists, refreshes on selection change ---
check('v26 (5a) history note element sits above RUN on the pin step',
  indexText.indexOf('id="historyNote"') !== -1 &&
  indexText.indexOf('id="historyNote"') < indexText.indexOf('id="runBtn"'));
check('v26 (5b) note refreshes on car pick, track pin, reset and step change',
  (appText.match(/renderHistoryNote\(\);/g) || []).length >= 5);
check('v26 (5c) note hides when empty or locked',
  /noteEl\.classList\.toggle\('hidden', !note\)/.test(appText) &&
  /predictionAllowed\(\)\.ok/.test(appText.split('function renderHistoryNote')[1].split('}')[0] + '}'));

// --- 6. Version bump ---
check('v26 (6a) APP_VERSION is v26', app.APP_VERSION === 'v26');
check('v26 (6b) service worker cache is lrp-v26', /const CACHE = 'lrp-v26';/.test(swText));

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
