'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Env = require('../../lib/runners/env.js');

test('a variable name shows its value', () => {
  const r = Env.query('HOME', { env: { HOME: '/home/u' } });
  assert.equal(r.length, 1);
  assert.equal(r[0].title, '/home/u');
  assert.equal(r[0].subtitle, 'HOME');
  assert.equal(r[0].category, 'Environment');
  assert.equal(r[0].score, 700);
  assert.equal(r[0].actions[0].type, 'copy');
  assert.equal(r[0].actions[0].value, '/home/u');
});

test('a non-string value is coerced', () => {
  assert.equal(Env.query('N', { env: { N: 5 } })[0].title, '5');
});

test('an unknown variable yields nothing', () => {
  assert.deepEqual(Env.query('NOPE', { env: { HOME: '/h' } }), []);
  assert.deepEqual(Env.query('HOME', {}), []);
  assert.deepEqual(Env.query('HOME'), []);
});

test('a non-name or empty input yields nothing', () => {
  assert.deepEqual(Env.query('1HOME', { env: { '1HOME': 'x' } }), []);
  assert.deepEqual(Env.query('HOME x', { env: { HOME: 'x' } }), []);
  assert.deepEqual(Env.query('', { env: { HOME: 'x' } }), []);
  assert.deepEqual(Env.query(null, { env: { HOME: 'x' } }), []);
});
