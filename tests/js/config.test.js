'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Config = require('../../lib/config.js');

test('an empty or non-object config yields the defaults', () => {
  const d = Config.normalize({});
  assert.equal(d.max, 40);
  assert.equal(d.perRunnerCap, 8);
  assert.deepEqual(d.disabled, []);
  assert.equal(d.position, 'center');
  assert.deepEqual(d.weights, { applications: 1.4, calculator: 1.4, web: 1.2, files: 0.8 });
  assert.deepEqual(Config.normalize(null), d);
  assert.deepEqual(Config.normalize([]), d);
  assert.deepEqual(Config.normalize('nope'), d);
});

test('a valid config overrides the defaults', () => {
  const d = Config.normalize({ max: 12, perRunnerCap: 3, position: 'top', disabled: ['web', '', 'supported'] });
  assert.equal(d.max, 12);
  assert.equal(d.perRunnerCap, 3);
  assert.equal(d.position, 'top');
  assert.deepEqual(d.disabled, ['web', 'supported']);   // blanks dropped
});

test('bad values fall back to the defaults', () => {
  const d = Config.normalize({
    max: -5, perRunnerCap: 'x', position: 'left', disabled: 'web',
    weights: { web: 2, bogus: 9, files: -1 }
  });
  assert.equal(d.max, 40);
  assert.equal(d.perRunnerCap, 8);
  assert.equal(d.position, 'center');
  assert.deepEqual(d.disabled, []);
  assert.deepEqual(d.weights, { applications: 1.4, calculator: 1.4, web: 2, files: 0.8 });
});

test('a fractional count is floored, and zero is not positive', () => {
  assert.equal(Config.normalize({ max: 5.9 }).max, 5);
  assert.equal(Config.normalize({ max: 0 }).max, 40);
});

test('isEnabled honours the disabled list', () => {
  const d = Config.normalize({ disabled: ['web', 'kill'] });
  assert.equal(Config.isEnabled(d, 'web'), false);
  assert.equal(Config.isEnabled(d, 'kill'), false);
  assert.equal(Config.isEnabled(d, 'files'), true);
});

test('each normalize returns a fresh weights object', () => {
  const a = Config.normalize({});
  a.weights.web = 99;
  assert.equal(Config.normalize({}).weights.web, 1.2);
});

test('a non-positive weight falls back to that runner default', () => {
  assert.equal(Config.normalize({ weights: { web: 0 } }).weights.web, 1.2);
  assert.equal(Config.normalize({ weights: { web: -1 } }).weights.web, 1.2);
});
