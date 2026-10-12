'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Fuzzy = require('../../lib/fuzzy.js');

// The scores below are the exact contract, not rough expectations: they pin the
// word-boundary bonus (+3), the consecutive-run streak, the exact-prefix bonus
// (+6) and the length term, so a change to any of them is caught.
test('scoring contract', () => {
  assert.equal(Fuzzy.score('abc', 'abc'), 32);
  assert.equal(Fuzzy.score('ab', 'ab'), 30);
  assert.equal(Fuzzy.score('a', 'abc'), 27);
  assert.equal(Fuzzy.score('ab', 'axb'), 22);
  assert.equal(Fuzzy.score('ac', 'abc'), 22);
  assert.equal(Fuzzy.score('AB', 'ab'), 30);          // case-insensitive
});

test('length term: short target smaller than 20 gains, at 20 it gains nothing', () => {
  assert.equal(Fuzzy.score('ab', 'axbcdefghijklmnopqr'), 6);      // len 19 -> +1
  assert.equal(Fuzzy.score('a', 'abcdefghijklmnopqrst'), 10);     // len 20 -> +0
});

test('non-matches score 0', () => {
  assert.equal(Fuzzy.score('z', 'abc'), 0);           // letter absent
  assert.equal(Fuzzy.score('abc', 'ab'), 0);          // query longer than target
  assert.equal(Fuzzy.score('', 'abc'), 0);            // empty query
  assert.equal(Fuzzy.score('bac', 'abc'), 0);         // out of order
});

test('null/undefined inputs are tolerated', () => {
  assert.equal(Fuzzy.score(null, 'abc'), 0);
  assert.equal(Fuzzy.score('a', null), 0);
});

test('isBoundary recognises separators and the string start', () => {
  for (const ch of ['', ' ', '-', '_', '/', '.', ':', ',']) {
    assert.equal(Fuzzy.isBoundary(ch), true, JSON.stringify(ch));
  }
  assert.equal(Fuzzy.isBoundary('a'), false);
  assert.equal(Fuzzy.isBoundary('9'), false);
});

test('rank keeps only matches, best first, stable on ties', () => {
  const items = ['zebra', 'Axb', 'abc', 'alpha'];
  const ranked = Fuzzy.rank(items, 'ab');
  assert.deepEqual(ranked, ['abc', 'Axb']);   // 'abc' (prefix) outranks 'Axb'; 'alpha'/'zebra' drop out
  // ties preserve input order
  const ties = Fuzzy.rank(['xab', 'yab'], 'ab');
  assert.deepEqual(ties, ['xab', 'yab']);
  // no matches -> empty
  assert.deepEqual(Fuzzy.rank(items, 'qqq'), []);
});

test('rank supports a key function', () => {
  const objs = [{ n: 'abc' }, { n: 'zzz' }];
  assert.deepEqual(Fuzzy.rank(objs, 'ab', o => o.n), [{ n: 'abc' }]);
});
