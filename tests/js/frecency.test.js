'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Frecency = require('../../lib/frecency.js');

test('bonus is zero for a missing, zero or non-numeric count', () => {
  assert.equal(Frecency.bonus(0), 0);
  assert.equal(Frecency.bonus(-5), 0);
  assert.equal(Frecency.bonus(undefined), 0);
  assert.equal(Frecency.bonus(null), 0);
  assert.equal(Frecency.bonus('x'), 0);
});

test('bonus grows with the count (pinned exactly)', () => {
  assert.equal(Frecency.bonus(1), 42);       // round(60*ln2)
  assert.equal(Frecency.bonus(2), 66);       // round(60*ln3)
  assert.ok(Frecency.bonus(5) > Frecency.bonus(2));
});

test('bonus saturates at the cap', () => {
  assert.equal(Frecency.bonus(1e9), 600);
  assert.equal(Frecency.bonus(1e9), Frecency.bonus(1e8));
});

test('a numeric string counts', () => {
  assert.equal(Frecency.bonus('2'), 66);
});
