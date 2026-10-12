'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Help = require('../../lib/runners/help.js');

test('tips always start with the command affordance', () => {
  const out = Help.tips({});
  assert.equal(out[0].id, 'help:command');
  assert.equal(out[0].actions.length, 0);
  assert.equal(out[0].category, 'Help');
});

test('tips list the live search keywords', () => {
  assert.deepEqual(Help.tips({ g: 'u', dd: 'u' }).map(t => t.title),
                   ['> <command>', 'g <text>', 'dd <text>']);
});

test('tips are capped at eight keywords', () => {
  const se = {};
  for (let i = 0; i < 20; i++) se['k' + i] = 'u';
  assert.equal(Help.tips(se).length, 9);        // 8 keywords + the command row
});

test('an empty query shows the tips as defaults', () => {
  assert.equal(Help.defaults({ searchengines: { g: 'u' } }).length, 2);
  assert.equal(Help.defaults(undefined).length, 1);
});

test('defaults read the keywords out of the context object', () => {
  assert.deepEqual(Help.defaults({ searchengines: { g: 'u' } }).map(t => t.title),
                   ['> <command>', 'g <text>']);
});

test('a leading "?" forces the tips, scored so they survive', () => {
  const out = Help.query('?', { searchengines: { g: 'u' } });
  assert.equal(out.length, 2);
  assert.equal(out[0].score, 100);
});

test('a "?" query reads the keywords out of the context object', () => {
  assert.deepEqual(Help.query('?', { searchengines: { g: 'u' } }).map(t => t.title),
                   ['> <command>', 'g <text>']);
});

test('an ordinary query produces no tips', () => {
  assert.deepEqual(Help.query('nope', {}), []);
  assert.deepEqual(Help.query('', {}), []);       // '' is not '?' -> []
});
