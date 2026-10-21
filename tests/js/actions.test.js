'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Kill = require('../../lib/runners/kill.js');
const Man = require('../../lib/runners/man.js');
const Engine = require('../../lib/engine.js');
const Query = require('../../lib/query.js');
const Fuzzy = require('../../lib/fuzzy.js');
const Dict = require('../../lib/runners/dictionary.js');

// ── runners/kill.js ─────────────────────────────────────────────────────
test('kill offers SIGTERM and SIGKILL by name (never -f)', () => {
  const rows = Kill.query('kill firefox');
  assert.deepEqual(rows.map(r => r.id), ['kill:term:firefox', 'kill:kill:firefox']);
  assert.equal(rows[0].category, 'Kill');
  assert.equal(rows[0].score, 700);
  assert.equal(rows[1].score, 690);
  assert.equal(rows[0].actions[0].value, 'pkill -TERM firefox');
  assert.equal(rows[1].actions[0].value, 'pkill -KILL firefox');
  assert.ok(rows.every(r => r.actions[0].value.indexOf('-f') === -1));
});

test('kill accepts terminate/quit and refuses a non-name', () => {
  assert.equal(Kill.query('terminate firefox')[0].id, 'kill:term:firefox');
  assert.equal(Kill.query('quit firefox')[0].id, 'kill:term:firefox');
  assert.deepEqual(Kill.query('kill foo; rm -rf /'), []);
  assert.deepEqual(Kill.query('kill'), []);
  assert.deepEqual(Kill.query('nope firefox'), []);
  assert.deepEqual(Kill.query(null), []);
});

// ── runners/man.js ──────────────────────────────────────────────────────
test('man accepts man/#/man: forms and opens a terminal', () => {
  const a = Man.query('man ls')[0];
  assert.equal(a.id, 'man:ls');
  assert.equal(a.category, 'Help');
  assert.equal(a.score, 700);
  assert.equal(a.actions[0].type, 'terminal');
  assert.equal(a.actions[0].value, 'man ls');
  assert.equal(Man.query('#grep')[0].id, 'man:grep');
  assert.equal(Man.query('man:/grep')[0].id, 'man:grep');
  assert.equal(Man.query('man://grep')[0].id, 'man:grep');
});

test('man refuses anything that is not a plain command name', () => {
  assert.deepEqual(Man.query('man a b'), []);
  assert.deepEqual(Man.query('man ls; rm -rf /'), []);
  assert.deepEqual(Man.query('man'), []);
  assert.deepEqual(Man.query('nope'), []);
  assert.deepEqual(Man.query(null), []);
});

// ── engine: command row carries run + run-in-terminal ───────────────────
test('a command row offers Run and Run in terminal', () => {
  const rows = Engine.run({ query: Query.parse('> echo hi'), fuzzy: Fuzzy, runners: [], ctx: {} });
  assert.deepEqual(rows[0].actions.map(a => a.type), ['command', 'terminal']);
  assert.equal(rows[0].actions[1].value, 'echo hi');
});

// ── runners/dictionary.js ───────────────────────────────────────────────
test('define offers an online lookup for a word', () => {
  const r = Dict.query('define ubiquitous')[0];
  assert.equal(r.id, 'dict:ubiquitous');
  assert.equal(r.category, 'Dictionary');
  assert.equal(r.score, 700);
  assert.equal(r.actions[0].type, 'open');
  assert.equal(r.actions[0].value, 'https://www.thefreedictionary.com/ubiquitous');
  assert.equal(Dict.query('definition ubiquitous')[0].id, 'dict:ubiquitous');
  assert.equal(Dict.query('dict ubiquitous')[0].id, 'dict:ubiquitous');
});

test('define lowercases the id but keeps the original word in the title', () => {
  const r = Dict.query('define Ubiquitous')[0];
  assert.equal(r.id, 'dict:ubiquitous');
  assert.equal(r.title, 'Define Ubiquitous');
});

test('define refuses non-words and non-matches', () => {
  assert.deepEqual(Dict.query('define 123'), []);
  assert.deepEqual(Dict.query('define a;rm -rf /'), []);
  assert.deepEqual(Dict.query('define'), []);
  assert.deepEqual(Dict.query('hello'), []);
  assert.deepEqual(Dict.query(null), []);
});
