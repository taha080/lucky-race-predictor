// Tests for lrp-v28: risk warning under the prediction result.
// Run from repo root: node scripts/test-lrp-v28.js
'use strict';
var fs = require('fs');
var path = require('path');
var app = require(path.join(__dirname, '..', 'js', 'app.js'));
var passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('PASS  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}

var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
var css = fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8');
var sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

check('version bumped to v28', app.APP_VERSION === 'v28');
check('service worker cache bumped', sw.indexOf("const CACHE = 'lrp-v28'") !== -1);
check('warning text present in index.html',
  html.indexOf('HIGH = highest chance, not a guaranteed win.') !== -1 &&
  html.indexOf('HIGH won about 51 out of 100 races') !== -1 &&
  html.indexOf('Never chase losses by increasing your bet') !== -1 &&
  html.indexOf('bet small, and stop if you lose.') !== -1);
check('warning sits inside the result step, after the result panel',
  html.indexOf('id="wizResult"') < html.indexOf('class="risk-warning"') &&
  html.indexOf('id="resultPanel"') < html.indexOf('class="risk-warning"'));
check('warning is not hidden', html.indexOf('risk-warning hidden') === -1);
check('warning styled in css', css.indexOf('.risk-warning') !== -1);
check('watermark kept', html.indexOf('Built by Taha Ahsan') !== -1);

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
