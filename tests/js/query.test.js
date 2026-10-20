'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Query = require('../../lib/query.js');

test('plain text is search mode, trimmed', () => {
  assert.deepEqual(Query.parse('  firefox  '), { mode: 'search', text: 'firefox', filter: '', raw: '  firefox  ' });
});

test('">" prefix switches to command mode and strips the marker', () => {
  assert.deepEqual(Query.parse('> echo hi'), { mode: 'command', text: 'echo hi', filter: '', raw: '> echo hi' });
});

test('"=" prefix switches to calculator mode (KRunner convention)', () => {
  assert.deepEqual(Query.parse('= 2+2'), { mode: 'calculator', text: '2+2', filter: '', raw: '= 2+2' });
});

test('a leading run of spaces before the marker still counts', () => {
  assert.deepEqual(Query.parse('   > x'), { mode: 'command', text: 'x', filter: '', raw: '   > x' });
});

test('a marker with no following space strips exactly one character', () => {
  assert.deepEqual(Query.parse('>x'), { mode: 'command', text: 'x', filter: '', raw: '>x' });
  assert.deepEqual(Query.parse('=42'), { mode: 'calculator', text: '42', filter: '', raw: '=42' });
});

test('a marker mid-string is not a command', () => {
  assert.equal(Query.parse('a > b').mode, 'search');
  assert.equal(Query.parse('1>2').mode, 'search');
});

test('empty and null inputs are safe', () => {
  assert.equal(Query.parse('').mode, 'search');
  assert.equal(Query.parse('').filter, '');
  assert.equal(Query.parse(null).text, '');
  assert.equal(Query.parse(undefined).text, '');
});

test('a known "<runner>:" prefix restricts the search to that runner', () => {
  assert.deepEqual(Query.parse('app:fire'),
    { mode: 'search', text: 'fire', filter: 'applications', raw: 'app:fire' });
});

test('aliases resolve to canonical runner ids', () => {
  assert.equal(Query.parse('apps:x').filter, 'applications');
  assert.equal(Query.parse('window:x').filter, 'windows');
  assert.equal(Query.parse('power:x').filter, 'sessions');
  assert.equal(Query.parse('tips:x').filter, 'help');
  assert.equal(Query.parse('calc:x').filter, 'calculator');
  assert.equal(Query.parse('files:x').filter, 'files');
});

test('an unknown head falls through to plain search text', () => {
  assert.deepEqual(Query.parse('https://x'),
    { mode: 'search', text: 'https://x', filter: '', raw: 'https://x' });
  assert.deepEqual(Query.parse('g:KDE'),
    { mode: 'search', text: 'g:KDE', filter: '', raw: 'g:KDE' });
});

test('an empty rest after a filter is allowed', () => {
  assert.deepEqual(Query.parse('app:'),
    { mode: 'search', text: '', filter: 'applications', raw: 'app:' });
});

test('a file: URI is not mistaken for the file: runner filter', () => {
  assert.deepEqual(Query.parse('file:///etc/hosts'),
    { mode: 'search', text: 'file:///etc/hosts', filter: '', raw: 'file:///etc/hosts' });
  assert.equal(Query.parse('file:report').filter, 'files');   // still a filter
});

test('filterFor is case-insensitive and rejects non-aliases', () => {
  assert.equal(Query.filterFor('APP'), 'applications');
  assert.equal(Query.filterFor('Win'), 'windows');
  assert.equal(Query.filterFor('nope'), '');
  assert.equal(Query.filterFor(null), '');
});
