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

test('clampIndex moves and clamps to the list ends', () => {
  assert.equal(View.clampIndex(1, 5, 1), 2);
  assert.equal(View.clampIndex(1, 5, -1), 0);
  assert.equal(View.clampIndex(0, 5, -1), 0);   // already at top
  assert.equal(View.clampIndex(4, 5, 1), 4);    // already at bottom
  assert.equal(View.clampIndex(0, 5, -6), 0);
  assert.equal(View.clampIndex(0, 5, 6), 4);
  assert.equal(View.clampIndex(3, 0, 1), 0);    // empty list
  assert.equal(View.clampIndex(0, 1, 1), 0);
});

test('stepIndex wraps in both directions (row actions)', () => {
  assert.equal(View.stepIndex(0, 3, 1), 1);
  assert.equal(View.stepIndex(2, 3, 1), 0);
  assert.equal(View.stepIndex(0, 3, -1), 2);
  assert.equal(View.stepIndex(0, 2, 1), 1);      // exactly two: wraps, not a no-op
  assert.equal(View.stepIndex(1, 2, 1), 0);
  assert.equal(View.stepIndex(1, 1, 1), 0);      // nothing to cycle
  assert.equal(View.stepIndex(0, 0, 1), 0);
});

test('arrowTarget steps actions when there are any, else moves the list', () => {
  assert.equal(View.arrowTarget(2), 'action');
  assert.equal(View.arrowTarget(3), 'action');
  assert.equal(View.arrowTarget(1), 'row');     // single action: no dead key
  assert.equal(View.arrowTarget(0), 'row');
  assert.equal(View.arrowTarget(undefined), 'row');
});

test('iconKind separates a path, a themed name and a glyph', () => {
  assert.equal(View.iconKind('/usr/share/icons/x.png'), 'image');
  assert.equal(View.iconKind('file:///tmp/x.png'), 'image');
  assert.equal(View.iconKind('image://icon/x'), 'image');
  // A .desktop Icon= value is a NAME the shell's icon lookup resolves; drawing it
  // as a file leaves a blank box, which is what the launcher used to do.
  assert.equal(View.iconKind('firefox'), 'name');
  assert.equal(View.iconKind('text-x-generic'), 'name');
  assert.equal(View.iconKind('org.kde.kate'), 'name');
  // Category glyphs stay glyphs: one character, or not a name at all.
  assert.equal(View.iconKind('W'), 'glyph');
  assert.equal(View.iconKind('>'), 'glyph');
  assert.equal(View.iconKind('?'), 'glyph');
  assert.equal(View.iconKind('*'), 'glyph');
  assert.equal(View.iconKind(''), 'glyph');
  assert.equal(View.iconKind(null), 'glyph');
  assert.equal(View.iconKind('two words'), 'glyph');
});

test('ensureVisible only scrolls when the selection leaves the viewport', () => {
  // rows are 40px tall, the list shows 120px (three rows), scrolled to the top
  assert.equal(View.ensureVisible(0, 40, 120, 0), 0);
  assert.equal(View.ensureVisible(2, 40, 120, 0), 0);      // last visible row: no move
  assert.equal(View.ensureVisible(3, 40, 120, 0), 40);     // one past the fold
  assert.equal(View.ensureVisible(5, 40, 120, 40), 120);   // walk down, follow
  assert.equal(View.ensureVisible(1, 40, 120, 120), 40);   // walked back up
  assert.equal(View.ensureVisible(1, 40, 120, 80), 40);    // rows 0-1 are above: align top
  assert.equal(View.ensureVisible(0, 40, 120, 20), 0);     // partially above: align top
});

test('ensureVisible is a no-op without a usable stride or viewport', () => {
  assert.equal(View.ensureVisible(4, 0, 120, 10), 10);
  assert.equal(View.ensureVisible(4, 40, 0, 10), 10);
  assert.equal(View.ensureVisible(4, -40, 120, 10), 10);
  assert.equal(View.ensureVisible(4, 40, 120, undefined), 80);   // no contentY reads as 0
});

test('statusText admits it is still searching instead of claiming no matches', () => {
  assert.equal(View.statusText(0, true), 'Searching…');
  assert.equal(View.statusText(0, false), 'No matches');
  assert.equal(View.statusText(1, false), '1 result');
  assert.equal(View.statusText(1, true), '1 result');   // a hit is a hit, even while more arrive
  assert.equal(View.statusText(7, false), '7 results');
  assert.equal(View.statusText(undefined, false), 'No matches');
});

test('remember bounds the cache and drops the oldest, keeping the newest', () => {
  assert.deepEqual(View.remember({}, 'x', [1], 2), { x: [1] });

  const b = View.remember({ a: 1, b: 2 }, 'c', 3, 2);
  assert.deepEqual(Object.keys(b).sort(), ['b', 'c']);   // a (oldest) evicted, c newest
  assert.equal(b.c, 3);
  assert.equal(b.b, 2);
});

test('remember keeps the most recent entries as the cache rolls over', () => {
  let cache = {};
  for (const k of ['a', 'b', 'c', 'd']) cache = View.remember(cache, k, k, 2);
  assert.deepEqual(Object.keys(cache).sort(), ['c', 'd']);   // a, b rolled off
});

test('remember overwrites an existing key without growing', () => {
  const out = View.remember({ a: 1, b: 2 }, 'a', 9, 2);
  assert.equal(out.a, 9);
  assert.deepEqual(Object.keys(out).sort(), ['a', 'b']);
});

test('cached reads an own entry and ignores Object.prototype members', () => {
  // A query equal to an inherited member must NOT be treated as a cache hit; the
  // value a plain lookup returns is a function, which then makes Files.query throw
  // on `hits.forEach` and the file runner yield nothing.
  for (const k of ['constructor', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf']) {
    assert.equal(View.cached({}, k), null, k + ' must not be a cache hit on an empty cache');
  }
  assert.deepEqual(View.cached({ x: ['/a'] }, 'x'), ['/a']);
  assert.deepEqual(View.cached({ constructor: ['/b'] }, 'constructor'), ['/b']);
  assert.deepEqual(View.cached({ x: [] }, 'x'), []);   // a cached empty list is still a hit
  assert.equal(View.cached(null, 'x'), null);
  assert.equal(View.cached(undefined, 'x'), null);
});

test('a "constructor" query is not a cache hit, so the real search runs', () => {
  // Mirror scheduleFileSearch's decision: with the guard fixed, the lookup returns
  // null for "constructor" and the caller restarts the fd search instead of feeding
  // an inherited function to the Files runner.
  const decide = (cache, query) => {
    const hit = View.cached(cache, query);
    return hit !== null ? { hits: hit, searched: false } : { hits: [], searched: true };
  };
  assert.deepEqual(decide({}, 'constructor'), { hits: [], searched: true });
  assert.deepEqual(decide({ constructor: ['/real'] }, 'constructor'),
    { hits: ['/real'], searched: false });
});
