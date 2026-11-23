'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../../lib/engine.js');
const Query = require('../../lib/query.js');
const Fuzzy = require('../../lib/fuzzy.js');
const Frecency = require('../../lib/frecency.js');
const Command = require('../../lib/runners/command.js');

function runner(id, cands) {
  return { id: id, title: id, query: () => cands };
}

test('command mode short-circuits the runners', () => {
  const rows = Engine.run({
    query: Query.parse('> echo hi'),
    fuzzy: Fuzzy,
    runners: [runner('apps', [{ title: 'ignored', id: 'x' }])],
    ctx: {}
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'command:echo hi');
  assert.equal(rows[0].category, 'Command');
  assert.equal(rows[0].actions[0].type, 'command');
  assert.equal(rows[0].actions[0].value, 'echo hi');
});

test('command mode with no command text yields nothing', () => {
  const rows = Engine.run({ query: Query.parse('>'), fuzzy: Fuzzy, runners: [], ctx: {} });
  assert.deepEqual(rows, []);
});

test('candidates are scored by matchText and sorted descending', () => {
  const rows = Engine.run({
    query: Query.parse('ab'),
    fuzzy: Fuzzy,
    runners: [runner('r', [
      { id: 'a', title: 'Axb', matchText: 'Axb' },
      { id: 'b', title: 'abc', matchText: 'abc' },
      { id: 'c', title: 'zzz', matchText: 'zzz' }
    ])],
    ctx: {}
  });
  assert.deepEqual(rows.map(r => r.id), ['b', 'a']);   // abc (prefix) beats Axb
  assert.equal(rows[0].category, 'r');                 // falls back to runner.title/id
});

test('an explicit numeric score wins over fuzzy scoring', () => {
  const rows = Engine.run({
    query: Query.parse('anything'),
    fuzzy: Fuzzy,
    runners: [runner('r', [
      { id: 'low', title: 'low', score: 1 },
      { id: 'high', title: 'high', score: 999 }
    ])],
    ctx: {}
  });
  assert.deepEqual(rows.map(r => r.id), ['high', 'low']);
});

test('duplicate ids collapse, keeping the first after sorting', () => {
  const rows = Engine.run({
    query: Query.parse('ab'),
    fuzzy: Fuzzy,
    runners: [runner('r', [
      { id: 'same', title: 'abc' },
      { id: 'same', title: 'ab' }
    ])],
    ctx: {}
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'same');
});

test('results are capped at max', () => {
  const many = [];
  for (let i = 0; i < 60; i++) many.push({ id: 'i' + i, title: 'ab' + i });
  const rows = Engine.run({ query: Query.parse('ab'), fuzzy: Fuzzy, runners: [runner('r', many)], ctx: {}, max: 5 });
  assert.equal(rows.length, 5);
  const dflt = Engine.run({ query: Query.parse('ab'), fuzzy: Fuzzy, runners: [runner('r', many)], ctx: {} });
  assert.equal(dflt.length, 40);
});

test('empty query returns each runner defaults (no scoring)', () => {
  const withDefaults = { id: 'd', title: 'd', query: () => [], defaults: () => [{ id: 'x', title: 'Default' }] };
  const rows = Engine.run({ query: Query.parse(''), fuzzy: Fuzzy, runners: [withDefaults], ctx: {} });
  assert.deepEqual(rows.map(r => r.id), ['x']);
  assert.equal(rows[0].score, 0);
});

test('a throwing runner cannot take the engine down', () => {
  const bad = { id: 'bad', title: 'bad', query: () => { throw new Error('boom'); } };
  const good = runner('good', [{ id: 'g', title: 'ab' }]);
  const rows = Engine.run({ query: Query.parse('ab'), fuzzy: Fuzzy, runners: [bad, good], ctx: {} });
  assert.deepEqual(rows.map(r => r.id), ['g']);
});

test('a throwing defaults cannot take the engine down', () => {
  const bad = { id: 'bad', title: 'bad', query: () => [], defaults: () => { throw new Error('boom'); } };
  const rows = Engine.run({ query: Query.parse(''), fuzzy: Fuzzy, runners: [bad], ctx: {} });
  assert.deepEqual(rows, []);
});

test('missing fields normalize to empty strings', () => {
  const rows = Engine.run({
    query: Query.parse('ab'), fuzzy: Fuzzy,
    runners: [runner('r', [{ id: 'n', title: 'abc' }])], ctx: {}
  });
  assert.equal(rows[0].subtitle, '');
  assert.equal(rows[0].icon, '');
  assert.deepEqual(rows[0].actions, []);
});

test('a command row carries the top score', () => {
  const rows = Engine.run({ query: Query.parse('> x'), fuzzy: Fuzzy, runners: [], ctx: {} });
  assert.equal(rows[0].score, 2000);
});

test('equal-score, equal-title candidates keep their input order', () => {
  const rows = Engine.run({
    query: Query.parse('ab'), fuzzy: Fuzzy,
    runners: [runner('r', [
      { id: 'a1', title: 'ab', matchText: 'ab' },
      { id: 'a2', title: 'ab', matchText: 'ab' }
    ])], ctx: {}
  });
  assert.deepEqual(rows.map(r => r.id), ['a1', 'a2']);
});

test('a zero-score candidate in search mode is dropped', () => {
  const rows = Engine.run({
    query: Query.parse('x'), fuzzy: Fuzzy,
    runners: [runner('r', [{ id: 'z', title: 'z', score: 0 }])], ctx: {}
  });
  assert.deepEqual(rows, []);
});

test('score outranks the title tie-break', () => {
  const rows = Engine.run({
    query: Query.parse('ab'), fuzzy: Fuzzy,
    runners: [runner('r', [
      { id: 'hi', title: 'zzz', score: 500 },
      { id: 'lo', title: 'aaa', score: 100 }
    ])], ctx: {}
  });
  assert.deepEqual(rows.map(r => r.id), ['hi', 'lo']);
});

test('an exact-title candidate gets the exact bonus', () => {
  const rows = Engine.run({
    query: Query.parse('wezterm'), fuzzy: Fuzzy,
    runners: [runner('r', [{ id: 'x', title: 'wezterm' }])], ctx: {}
  });
  assert.equal(rows[0].score, Fuzzy.score('wezterm', 'wezterm') + Engine.EXACT_BONUS);
});

test('a non-exact candidate does NOT get the exact bonus', () => {
  const rows = Engine.run({
    query: Query.parse('wezterm'), fuzzy: Fuzzy,
    runners: [runner('r', [{ id: 'x', title: 'wezterm-extra' }])], ctx: {}
  });
  assert.equal(rows[0].score, Fuzzy.score('wezterm', 'wezterm-extra'));
});

test('a runner weight multiplies its scores', () => {
  const rows = Engine.run({
    query: Query.parse('ab'), fuzzy: Fuzzy,
    weights: { heavy: 2 },
    runners: [runner('light', [{ id: 'l', title: 'abc', score: 100 }]),
              runner('heavy', [{ id: 'h', title: 'abc', score: 100 }])], ctx: {}
  });
  assert.deepEqual(rows.map(r => r.id), ['h', 'l']);
});

test('per-runner cap limits how many rows one runner contributes', () => {
  const many = [];
  for (let i = 0; i < 6; i++) many.push({ id: 'm' + i, title: 'ab' + i, score: 100 - i });
  const rows = Engine.run({
    query: Query.parse('ab'), fuzzy: Fuzzy, perRunnerCap: 2,
    runners: [runner('r', many)], ctx: {}
  });
  assert.deepEqual(rows.map(r => r.id), ['m0', 'm1']);
});

test('frecency lifts a used entry above an unused one', () => {
  const rows = Engine.run({
    query: Query.parse('ab'), fuzzy: Fuzzy, frecency: Frecency.bonus,
    ctx: { usage: { b: { count: 5 } } },
    runners: [runner('r', [
      { id: 'a', title: 'abc', score: 100 },
      { id: 'b', title: 'abc', score: 100 }
    ])]
  });
  assert.deepEqual(rows.map(r => r.id), ['b', 'a']);
});

test('usage without a frecency kernel changes nothing (and cannot throw)', () => {
  const rows = Engine.run({
    query: Query.parse('ab'), fuzzy: Fuzzy,
    ctx: { usage: { b: { count: 5 } } },
    runners: [runner('r', [
      { id: 'a', title: 'abc', score: 100 },
      { id: 'b', title: 'abc', score: 100 }
    ])]
  });
  assert.deepEqual(rows.map(r => r.id), ['a', 'b']);
});

test('a throwing runner is reported through onError', () => {
  const seen = [];
  const bad = { id: 'bad', title: 'bad', query: () => { throw new Error('boom'); } };
  const rows = Engine.run({
    query: Query.parse('ab'), fuzzy: Fuzzy, runners: [bad], ctx: {},
    onError: (r, e) => seen.push([r.id, String(e)])
  });
  assert.deepEqual(rows, []);
  assert.equal(seen.length, 1);
  assert.equal(seen[0][0], 'bad');
});

test('the exact bonus constant is pinned', () => {
  assert.equal(Engine.EXACT_BONUS, 300);
});

test('a zero-score candidate is dropped even when it exactly matches the query', () => {
  const rows = Engine.run({
    query: Query.parse('x'), fuzzy: Fuzzy,
    runners: [runner('r', [{ id: 'z', title: 'x', score: 0 }])], ctx: {}
  });
  assert.deepEqual(rows, []);
});

test('calculator mode runs only the calculator runner, on the expression', () => {
  const calc = { id: 'calculator', title: 'Calculator', query: (t) => [{ id: 'calc:' + t, title: '4', score: 900 }] };
  const other = runner('applications', [{ id: 'a', title: '= 2+2' }]);
  const rows = Engine.run({ query: Query.parse('= 2+2'), fuzzy: Fuzzy, runners: [calc, other], ctx: {} });
  assert.deepEqual(rows.map(r => r.id), ['calc:2+2']);
  assert.equal(rows[0].category, 'Calculator');
});

test('calculator mode with no expression yields nothing', () => {
  const calc = { id: 'calculator', title: 'Calculator', query: () => [{ id: 'c', title: '1' }] };
  assert.deepEqual(Engine.run({ query: Query.parse('='), fuzzy: Fuzzy, runners: [calc], ctx: {} }), []);
});

test('calculator mode with no calculator runner yields nothing', () => {
  assert.deepEqual(Engine.run({ query: Query.parse('= 1+1'), fuzzy: Fuzzy, runners: [runner('applications', [])], ctx: {} }), []);
});

test('a runner filter restricts the run to one runner id', () => {
  const rows = Engine.run({
    query: Query.parse('app:ab'), fuzzy: Fuzzy,
    runners: [runner('applications', [{ id: 'a', title: 'abc' }]),
              runner('windows', [{ id: 'w', title: 'abc' }])], ctx: {}
  });
  assert.deepEqual(rows.map(r => r.id), ['a']);
});

test('a runner filter with empty text shows only that runner defaults', () => {
  const apps = { id: 'applications', title: 'Applications', query: () => [], defaults: () => [{ id: 'd', title: 'Default app' }] };
  const wins = { id: 'windows', title: 'Windows', query: () => [], defaults: () => [{ id: 'w', title: 'A window' }] };
  const rows = Engine.run({ query: Query.parse('app:'), fuzzy: Fuzzy, runners: [apps, wins], ctx: {} });
  assert.deepEqual(rows.map(r => r.id), ['d']);
});

test('calculator mode also consults the environment runner', () => {
  const calc = { id: 'calculator', title: 'Calculator', query: () => [] };
  const env = { id: 'env', title: 'Environment', query: (t) => [{ id: 'env:' + t, title: '/home/u', score: 700, category: 'Environment' }] };
  const rows = Engine.run({ query: Query.parse('=HOME'), fuzzy: Fuzzy, runners: [calc, env], ctx: {} });
  assert.deepEqual(rows.map(r => r.id), ['env:HOME']);
});

test('a command with arguments survives the engine scoring', () => {
  // The command row used to be scored on the command NAME alone, so "ls ~/x"
  // scored 0 (the fuzzy scorer needs every query character in the target) and the
  // engine dropped the row before the exact-title bonus could apply. Pin it end to
  // end: the second word must not make the row disappear.
  const rows = Engine.run({
    query: Query.parse('ls ~/Dokumente'), fuzzy: Fuzzy,
    runners: [Command], ctx: { executables: ['ls'] }
  });
  assert.deepEqual(rows.map(r => r.id), ['run:ls ~/Dokumente']);
  assert.deepEqual(rows[0].actions.map(a => a.type), ['command', 'terminal']);
});

test('calculator mode prefers the calculator when the input is math', () => {
  const calc = { id: 'calculator', title: 'Calculator', query: (t) => [{ id: 'calc:' + t, title: '4', score: 900 }] };
  const env = { id: 'env', title: 'Environment', query: () => [] };
  const rows = Engine.run({ query: Query.parse('=2+2'), fuzzy: Fuzzy, runners: [calc, env], ctx: {} });
  assert.deepEqual(rows.map(r => r.id), ['calc:2+2']);
});

test('plain search never consults the environment runner', () => {
  let called = false;
  const env = { id: 'env', title: 'Environment', query: () => { called = true; return []; } };
  const rows = Engine.run({
    query: Query.parse('HOME'), fuzzy: Fuzzy,
    runners: [env, runner('r', [{ id: 'x', title: 'HOME' }])], ctx: {}
  });
  assert.equal(called, false);
  assert.deepEqual(rows.map(r => r.id), ['x']);
});

