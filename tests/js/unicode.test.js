'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Uni = require('../../lib/runners/unicode.js');

test('#03b2 yields the character, with a padded code point', () => {
  const r = Uni.query('#03b2');
  assert.equal(r.length, 1);
  assert.equal(r[0].title, 'β');
  assert.equal(r[0].subtitle, 'U+03B2');
  assert.equal(r[0].actions[0].type, 'copy');
});

test('a short code point is zero-padded in the label', () => {
  assert.equal(Uni.query('#41')[0].title, 'A');
  assert.equal(Uni.query('#41')[0].subtitle, 'U+0041');
  assert.equal(Uni.query('#0041')[0].subtitle, 'U+0041');
});

test('an astral code point keeps all its hex digits', () => {
  assert.equal(Uni.query('#1f600')[0].title, '😀');
  assert.equal(Uni.query('#1f600')[0].subtitle, 'U+1F600');
});

test('toHex pads to at least four digits', () => {
  assert.equal(Uni.toHex(0x41), '0041');
  assert.equal(Uni.toHex(0x1f600), '1F600');
});

test('invalid code points yield nothing', () => {
  assert.deepEqual(Uni.query('#d800'), []);       // lone surrogate
  assert.deepEqual(Uni.query('#110000'), []);     // beyond U+10FFFF
  assert.deepEqual(Uni.query('#0'), []);          // NUL
  assert.deepEqual(Uni.query('#'), []);
  assert.deepEqual(Uni.query('#xyz'), []);
});

test('a plain string is not a code point query', () => {
  assert.deepEqual(Uni.query('abc'), []);
  assert.deepEqual(Uni.query(''), []);
  assert.deepEqual(Uni.query(null), []);
});

test('the top of the range is valid; the whole surrogate block is not', () => {
  assert.equal(Uni.query('#10ffff')[0].subtitle, 'U+10FFFF');   // inclusive upper bound
  assert.deepEqual(Uni.query('#d800'), []);                     // first surrogate
  assert.deepEqual(Uni.query('#dfff'), []);                     // last surrogate
});
