/*
 * ScoreGrid test suite — plain Node, no dependencies.
 * Run from the repo root or anywhere:  node tests/run-tests.js
 *
 * Loads the real inline script from index.html with minimal DOM stubs so the
 * non-UI logic (storage/migrations, sync merge, interval handling) can be
 * exercised directly.
 */
'use strict';
var fs = require('fs');
var path = require('path');

var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
var m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no inline script found in index.html'); process.exit(1); }
var src = m[1].replace(/if \('serviceWorker' in navigator\) \{[\s\S]*?\n\}\n/, '');

/* ---- minimal DOM/browser stubs (script must load top-level without a browser) ---- */
function fakeEl() {
  return {
    addEventListener: function () {},
    classList: { add: function () {}, remove: function () {}, contains: function () { return false; } },
    textContent: '', value: '', innerHTML: '', title: '',
    style: {},
    setAttribute: function () {}, getAttribute: function () { return null; },
    appendChild: function () {},
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    focus: function () {}, blur: function () {}, scrollLeft: 0
  };
}
global.window = { addEventListener: function () {}, scrollTo: function () {} };
global.document = {
  getElementById: function () { return fakeEl(); },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  createElement: function () { return fakeEl(); }
};
try { global.navigator = global.navigator || {}; } catch (e) { /* node >= 21 exposes a read-only navigator */ }
global.btoa = function (s) { return Buffer.from(s, 'binary').toString('base64'); };
global.atob = function (s) { return Buffer.from(s, 'base64').toString('binary'); };

var failures = 0;
function check(name, cond) {
  if (cond) { console.log('  PASS  ' + name); }
  else { failures++; console.log('  FAIL  ' + name); }
}
var SAVE_KEY = 'game-scoregrid-saves';       /* v2 */
var LEGACY_KEY = 'game-scoreboard-saves';    /* v1 */
var VER_KEY = 'scoregrid-storage-version';
function reset() {
  storage.del(SAVE_KEY);
  storage.del(LEGACY_KEY);
  storage.del(VER_KEY);
}

/* ---- app script + tests share one scope ---- */
require('vm').runInThisContext(src);
reset(); /* script Init already ran migrateStorage() on empty storage */

console.log('storage migration v1 (legacy key) -> v2 (new key) -> v3 (game name)');
storage.set(LEGACY_KEY, JSON.stringify([
  { id: 'sb_1', game: 'skat', players: ['A', 'B', 'C'], rounds: [{ score: 5, states: [1, 0, 2] }], createdAt: 1, updatedAt: 2 }
]));
migrateStorage();
var env = JSON.parse(storage.get(SAVE_KEY));
check('v1 data moved to versioned envelope under new key', Array.isArray(env.saves) && env.saves[0].rounds[0].score === 5);
check('legacy key removed after migration', storage.get(LEGACY_KEY) === null);
check('version key set to 3', storage.get(VER_KEY) === '3');
check('envelope upgraded to v3 during chain', env.v === 3);
check('v3 migration: game name defaults to label', env.saves[0].name === 'Skat');
check('loadAll reads envelope', loadAll().length === 1 && loadAll()[0].players.join(',') === 'A,B,C');
migrateStorage();
check('migration is idempotent', JSON.parse(storage.get(SAVE_KEY)).saves.length === 1);
saveAll(loadAll());
check('saveAll writes current envelope', JSON.parse(storage.get(SAVE_KEY)).v === 3);

console.log('edge cases');
reset();
storage.set(SAVE_KEY, JSON.stringify({ v: 2, saves: [{ id: 'sb_2', game: 'skat', players: ['X'], rounds: [], createdAt: 1, updatedAt: 2 }] }));
migrateStorage();
check('existing v2 data preserved when legacy key absent', JSON.parse(storage.get(SAVE_KEY)).saves[0].id === 'sb_2');
check('v2 -> v3: unnamed save gets label as name', JSON.parse(storage.get(SAVE_KEY)).saves[0].name === 'Skat');
reset();
storage.set(SAVE_KEY, JSON.stringify({ v: 2, saves: [{ id: 'sb_4', game: 'doppelkopf', name: 'Friday', players: ['A', 'B', 'C', 'D'], rounds: [], createdAt: 1, updatedAt: 2 }] }));
migrateStorage();
check('v2 -> v3: existing name kept', JSON.parse(storage.get(SAVE_KEY)).saves[0].name === 'Friday');
reset();
storage.set(SAVE_KEY, JSON.stringify([{ id: 'sb_3', game: 'skat', players: ['Y'], rounds: [], createdAt: 1, updatedAt: 2 }]));
migrateStorage();
check('unversioned array under new key also wrapped', JSON.parse(storage.get(SAVE_KEY)).saves[0].id === 'sb_3');
check('unversioned array also gets names in v3', JSON.parse(storage.get(SAVE_KEY)).saves[0].name === 'Skat');
reset();
migrateStorage();
check('fresh install jumps to current version, no data', storage.get(VER_KEY) === '3' && storage.get(SAVE_KEY) === null && storage.get(LEGACY_KEY) === null);

console.log('mergeStates (three-way, round level)');
function mkRound(states, score) { return { score: score === undefined ? null : score, states: states }; }
var P = ['A', 'B', 'C', 'D'];
var base = { players: P, rounds: [mkRound([1, 1, 2, 2], 3)] };
var local = { id: 'x', game: 'doppelkopf', players: P, rounds: [mkRound([1, 1, 2, 2], 3)] };
var remote = { id: 'x', game: 'doppelkopf', players: P, rounds: [mkRound([1, 1, 2, 2], 9), mkRound([0, 1, 2, 0], 4)] };
var mg = mergeStates(base, local, remote);
check('remote change wins', mg.rounds[0].score === 9);
check('remote-only round kept', mg.rounds.length === 2 && mg.rounds[1].score === 4);
var local2 = { id: 'x', game: 'doppelkopf', players: P, rounds: [mkRound([2, 1, 2, 2], 3)] };
var mg2 = mergeStates(base, local2, JSON.parse(JSON.stringify(base)));
check('local change wins', mg2.rounds[0].states[0] === 2 && mg2.rounds[0].score === 3);
var mg3 = mergeStates(base, local2, remote);
check('conflict: remote wins', mg3.rounds[0].score === 9 && mg3.rounds.length === 2);
var mg4 = mergeStates(null, { id: 'x', game: 'skat', players: ['A', 'B', 'C'], rounds: [mkRound([1, 0, 2], 3)] }, { players: ['X'], rounds: [mkRound([0], 2)] });
check('players immutable (taken from local)', JSON.stringify(mg4.players) === JSON.stringify(['A', 'B', 'C']));
var mg5 = mergeStates(null, { id: 'x', game: 'skat', players: P, rounds: [mkRound([1, 1, 2, 2], 3)] }, { players: P, rounds: [] });
check('local-only rounds kept when remote empty', mg5.rounds.length === 1);

check('name: local rename kept when remote unchanged',
      mergeStates({ name: '', players: P, rounds: [] }, { name: 'Friday', players: P, rounds: [] }, { name: '', players: P, rounds: [] }).name === 'Friday');
check('name: remote rename wins when local unchanged',
      mergeStates({ name: '', players: P, rounds: [] }, { name: '', players: P, rounds: [] }, { name: 'Away win', players: P, rounds: [] }).name === 'Away win');
check('name: conflict -> remote wins (same rule as rounds)',
      mergeStates({ name: 'old', players: P, rounds: [] }, { name: 'mine', players: P, rounds: [] }, { name: 'theirs', players: P, rounds: [] }).name === 'theirs');
check('name: missing everywhere -> empty string',
      mergeStates(null, { id: 'x', players: P, rounds: [] }, { players: P, rounds: [] }).name === '');

console.log('pollIntervalMs');
function withCfg(cfg, fn) {
  var old = storage.get('scoregrid-webdav');
  storage.set('scoregrid-webdav', JSON.stringify(cfg));
  try { return fn(); } finally {
    if (old === null) storage.del('scoregrid-webdav'); else storage.set('scoregrid-webdav', old);
  }
}
check('default 5 s when unset', withCfg({ url: 'u' }, pollIntervalMs) === 5000);
check('10 s honored', withCfg({ url: 'u', pollSec: 10 }, pollIntervalMs) === 10000);
check('1 s honored', withCfg({ url: 'u', pollSec: 1 }, pollIntervalMs) === 1000);
check('clamped to 300 s', withCfg({ url: 'u', pollSec: 9999 }, pollIntervalMs) === 300000);
check('invalid -> default', withCfg({ url: 'u', pollSec: 0 }, pollIntervalMs) === 5000);

console.log('describeGame (remote game info)');
var dg = describeGame({ game: 'doppelkopf', players: ['Anna', 'Ben', 'Chris', 'Dave'], rounds: [mkRound([1, 1, 2, 2], 5), mkRound([1, 1, 2, 2], 3)], updatedAt: 1766587200000 });
check('title = game label + player names', dg.title === 'Doppelkopf \u2014 Anna, Ben, Chris, Dave');
check('meta contains round count', dg.meta.indexOf('2 rounds') >= 0);
check('meta contains updated time', dg.meta.indexOf('updated') >= 0);
check('single round singular', describeGame({ game: 'skat', players: ['A', 'B', 'C'], rounds: [mkRound([1, 0, 2], 3)] }).meta === '1 round');
check('unknown game type -> null', describeGame({ game: 'chess', players: ['A'], rounds: [] }) === null);
check('missing players -> null', describeGame({ game: 'skat', rounds: [] }) === null);
check('named game: name first, label in parentheses',
      describeGame({ game: 'skat', name: 'Friday', players: ['A', 'B', 'C'], rounds: [] }).title === 'Friday (Skat) \u2014 A, B, C');
check('unnamed remote state keeps plain label title',
      describeGame({ game: 'skat', players: ['A', 'B', 'C'], rounds: [] }).title === 'Skat \u2014 A, B, C');

console.log('remoteFileCandidates (fresh-session pull after 412)');
check('known gz -> single gz candidate',
      JSON.stringify(remoteFileCandidates('sb_x', { etag: 'e', gz: true })) === JSON.stringify(['sb_x.json.gz']));
check('known plain -> single json candidate',
      JSON.stringify(remoteFileCandidates('sb_x', { etag: 'e', gz: false })) === JSON.stringify(['sb_x.json']));
var unkCands = remoteFileCandidates('sb_x', null);
check('unknown -> both names, gz first iff gzip supported',
      unkCands.length === 2 && unkCands[unkCands.length - 1] === 'sb_x.json' &&
      (supportsGzip() ? unkCands[0] === 'sb_x.json.gz' : unkCands[0] === 'sb_x.json'));

console.log('totalMarks (totals row winner/loser highlight)');
function marksFor(game, t) { state.game = game; return totalMarks(t); }
var tm = marksFor('skat', [10, 5, -3, -12]);
check('skat: highest total wins', tm[0] === 'win' && tm[1] === '' && tm[2] === '' && tm[3] === 'lose');
var tm2 = marksFor('minigolf', [4, 2, 7, 2]);
check('minigolf: lowest total wins, ties share the mark', tm2[1] === 'win' && tm2[3] === 'win' && tm2[0] === '' && tm2[2] === 'lose');
check('all tied -> no marks', marksFor('skat', [3, 3, 3]).join(',') === ',,');
check('single player -> no marks', marksFor('skat', [5]).join(',') === '');

console.log('round write locking');
function setupGame(game, rounds) {
  state.game = game;
  state.players = game === 'skat' ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
  state.rounds = rounds;
}
/* --- Doppelkopf: 0 is a valid round score --- */
setupGame('doppelkopf', [mkRound([1, 1, 2, 2], 0)]);
check('doppelkopf: score 0 computes (2 vs 2)',
      JSON.stringify(computeRound(state.rounds[0], 'doppelkopf', 4)) === JSON.stringify([0, 0, 0, 0]));
check('doppelkopf: score 0 computes (solo 1 vs 3)',
      JSON.stringify(computeRound({ score: 0, states: [1, 2, 2, 2] }, 'doppelkopf', 4)) === JSON.stringify([0, 0, 0, 0]));
check('doppelkopf: complete with score 0', isRoundComplete(state.rounds[0]));
check('doppelkopf: negative score still invalid', !isRoundComplete({ score: -1, states: [1, 1, 2, 2] }));
check('doppelkopf: missing score invalid', !isRoundComplete({ score: null, states: [1, 1, 2, 2] }));
/* --- lock semantics --- */
setupGame('doppelkopf', [mkRound([1, 1, 2, 2], 5), mkRound([0, 0, 0, 0], null)]);
check('inconsistent round is not locked', !isRoundLocked(state.rounds[1]));
lockRound(0); /* non-last round: locks, adds nothing */
check('lockRound locks a consistent round', isRoundLocked(state.rounds[0]));
check('lockRound on non-last round adds no round', state.rounds.length === 2);
lockRound(1); /* last round is inconsistent: must not lock or add */
check('lockRound ignores inconsistent last round', !isRoundLocked(state.rounds[1]) && state.rounds.length === 2);
/* --- full timer path (shortened delay) --- */
setupGame('doppelkopf', [mkRound([1, 1, 2, 2], 4)]);
var realDelay = LOCK_DELAY_MS;
LOCK_DELAY_MS = 20;
scheduleLockCheck(0);
check('scheduleLockCheck arms a timer for a consistent round', !!lockTimers[0]);
setTimeout(function () {
  check('timer fires: round locked after idle period', isRoundLocked(state.rounds[0]));
  check('timer fires: new round auto-added after last round', state.rounds.length === 2 && !isRoundLocked(state.rounds[1]));
  LOCK_DELAY_MS = realDelay;
  clearAllLockTimers();
  console.log(failures ? failures + ' test(s) FAILED' : 'All tests passed');
  process.exit(failures ? 1 : 0);
}, 120);
/* exit happens in the callback above */
return;
