'use strict';
const test = require('node:test');
const assert = require('node:assert');
const View = require('../../lib/view.js');

test('cycleIndex advances and wraps', () => {
  assert.equal(View.cycleIndex(0, 3), 1);
  assert.equal(View.cycleIndex(2, 3), 0);
  assert.equal(View.cycleIndex(0, 1), 0);      // nothing to cycle to
  assert.equal(View.cycleIndex(0, 2), 1);
  assert.equal(View.cycleIndex(5, 0), 0);
});

test('iconKind separates a path from an icon name', () => {
  assert.equal(View.iconKind('/usr/share/icons/x.png'), 'image');
  assert.equal(View.iconKind('firefox'), 'glyph');
  assert.equal(View.iconKind(''), 'glyph');
  assert.equal(View.iconKind(null), 'glyph');
});

test('remember bounds the cache and keeps the newest key', () => {
  assert.deepEqual(View.remember({}, 'x', [1], 2), { x: [1] });

  const b = View.remember({ a: 1, b: 2 }, 'c', 3, 2);
  assert.deepEqual(Object.keys(b).sort(), ['a', 'c']);   // b dropped, c newest
  assert.equal(b.c, 3);
  assert.equal(b.a, 1);
});

test('remember overwrites an existing key without growing', () => {
  const out = View.remember({ a: 1, b: 2 }, 'a', 9, 2);
  assert.equal(out.a, 9);
  assert.deepEqual(Object.keys(out).sort(), ['a', 'b']);
});
