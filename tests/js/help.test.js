'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Help = require('../../lib/runners/help.js');

const STATIC = Help.CATALOGUE.length;   // the syntax rows, independent of keywords

test('the catalogue leads with the command affordance', () => {
  const out = Help.tips({});
  assert.equal(out.length, STATIC);
  assert.equal(out[0].id, 'help:command');
  assert.equal(out[0].actions.length, 0);
  assert.equal(out[0].category, 'Help');
});

test('the catalogue covers command, calculator, filter, web and help', () => {
  const ids = Help.tips({}).map(t => t.id);
  assert.deepEqual(ids, ['help:command', 'help:run', 'help:calc', 'help:filter', 'help:web', 'help:help',
    'help:dict', 'help:kill', 'help:man', 'help:install']);
});

test('each catalogue entry carries an icon for its key', () => {
  const byId = {};
  for (const t of Help.tips({})) byId[t.id] = t.icon;
  assert.equal(byId['help:command'], '>');
  assert.equal(byId['help:calc'], '=');
  assert.equal(byId['help:filter'], '?');
  assert.equal(byId['help:web'], '?');
  assert.equal(byId['help:help'], '?');
});

test('tips append the live search keywords after the catalogue', () => {
  const titles = Help.tips({ g: 'u', dd: 'u' }).map(t => t.title);
  assert.deepEqual(titles, ['> <command>', '<command>', '= <expression>', '<runner>: <text>', '<keyword>: <text>', '?',
    'define <word>', 'kill <app>', 'man <cmd>', 'install <pkg>', 'g <text>', 'dd <text>']);
});

test('tips are capped at eight keywords', () => {
  const se = {};
  for (let i = 0; i < 20; i++) se['k' + i] = 'u';
  assert.equal(Help.tips(se).length, STATIC + 8);
});

test('an empty query shows the tips as defaults', () => {
  assert.equal(Help.defaults({ searchengines: { g: 'u' } }).length, STATIC + 1);
  assert.equal(Help.defaults(undefined).length, STATIC);
});

test('defaults read the keywords out of the context object', () => {
  const titles = Help.defaults({ searchengines: { g: 'u' } }).map(t => t.title);
  assert.equal(titles[titles.length - 1], 'g <text>');
});

test('a leading "?" forces the tips, scored so they survive', () => {
  const out = Help.query('?', { searchengines: { g: 'u' } });
  assert.equal(out.length, STATIC + 1);
  assert.equal(out[0].score, 100);
});

test('a "?" query reads the keywords out of the context object', () => {
  const titles = Help.query('?', { searchengines: { g: 'u' } }).map(t => t.title);
  assert.equal(titles[0], '> <command>');
  assert.equal(titles[titles.length - 1], 'g <text>');
});

test('an ordinary query produces no tips', () => {
  assert.deepEqual(Help.query('nope', {}), []);
  assert.deepEqual(Help.query('', {}), []);       // '' is not '?' -> []
});
