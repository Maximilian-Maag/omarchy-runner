'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Engine = require('../../lib/engine.js');
const Query = require('../../lib/query.js');
const Fuzzy = require('../../lib/fuzzy.js');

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
