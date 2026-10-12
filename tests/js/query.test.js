'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Query = require('../../lib/query.js');

test('plain text is search mode, trimmed', () => {
  assert.deepEqual(Query.parse('  firefox  '), { mode: 'search', text: 'firefox', raw: '  firefox  ' });
});

test('">" prefix switches to command mode and strips the marker', () => {
  assert.deepEqual(Query.parse('> echo hi'), { mode: 'command', text: 'echo hi', raw: '> echo hi' });
});

test('"=" prefix also switches to command mode', () => {
  assert.deepEqual(Query.parse('=ls -la'), { mode: 'command', text: 'ls -la', raw: '=ls -la' });
});

test('a leading run of spaces before the marker still counts', () => {
  assert.deepEqual(Query.parse('   > x'), { mode: 'command', text: 'x', raw: '   > x' });
});

test('a marker mid-string is not a command', () => {
  assert.equal(Query.parse('a > b').mode, 'search');
  assert.equal(Query.parse('1>2').mode, 'search');
});

test('empty and null inputs are safe', () => {
  assert.equal(Query.parse('').mode, 'search');
  assert.equal(Query.parse(null).text, '');
  assert.equal(Query.parse(undefined).text, '');
});
