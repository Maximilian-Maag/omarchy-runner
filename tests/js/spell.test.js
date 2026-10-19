'use strict';
const test = require('node:test');
const assert = require('node:assert');
const SpellSrc = require('../../lib/sources/spell.js');
const Spell = require('../../lib/runners/spell.js');
const Query = require('../../lib/query.js');

// ── sources/spell.js ─────────────────────────────────────────────────────
test('shouldSearch only accepts a search-mode "spell <word>" query', () => {
  assert.equal(SpellSrc.shouldSearch(Query.parse('spell helo')), true);
  assert.equal(SpellSrc.shouldSearch(Query.parse('spell')), false);        // no word
  assert.equal(SpellSrc.shouldSearch(Query.parse('> spell x')), false);    // command mode
  assert.equal(SpellSrc.shouldSearch(Query.parse('helo')), false);
  assert.equal(SpellSrc.shouldSearch(null), false);
});

test('word extracts the word after "spell"', () => {
  assert.equal(SpellSrc.word('spell helo'), 'helo');
  assert.equal(SpellSrc.word('spell   two  '), 'two');
  assert.equal(SpellSrc.word('nope'), '');
  assert.equal(SpellSrc.word(null), '');
});

test('buildArgs builds the helper argv, or null without a word', () => {
  assert.deepEqual(SpellSrc.buildArgs('helo', '/p/'),
    ['node', '/p/bin/omarchy-runner-spell', 'helo']);
  assert.deepEqual(SpellSrc.buildArgs('helo', undefined),
    ['node', 'bin/omarchy-runner-spell', 'helo']);
  assert.equal(SpellSrc.buildArgs('', '/p/'), null);
});

test('accepts guards a stale async result', () => {
  assert.equal(SpellSrc.accepts(2, 2), true);
  assert.equal(SpellSrc.accepts(2, 3), false);
});

test('parseOutput reads a JSON array of strings', () => {
  assert.deepEqual(SpellSrc.parseOutput('["hello","help"]'), ['hello', 'help']);
  assert.deepEqual(SpellSrc.parseOutput('[1,"ok",true]'), ['ok']);
  assert.deepEqual(SpellSrc.parseOutput('not json'), []);
  assert.deepEqual(SpellSrc.parseOutput('{"a":1}'), []);
  assert.deepEqual(SpellSrc.parseOutput(null), []);
});

// ── runners/spell.js ─────────────────────────────────────────────────────
test('spell turns hits into rows in order, descending score', () => {
  const rows = Spell.query('spell helo', { spellHits: ['hello', 'hell', 'help'] });
  assert.deepEqual(rows.map(r => r.id), ['spell:hello', 'spell:hell', 'spell:help']);
  assert.equal(rows[0].score, 650);
  assert.equal(rows[2].score, 648);
  assert.equal(rows[0].category, 'Spelling');
  assert.equal(rows[0].actions[0].type, 'copy');
});

test('spell yields nothing without hits or without the prefix', () => {
  assert.deepEqual(Spell.query('spell helo', {}), []);
  assert.deepEqual(Spell.query('spell helo', undefined), []);
  assert.deepEqual(Spell.query('helo', { spellHits: ['hello'] }), []);
  assert.deepEqual(Spell.query(null, { spellHits: ['hello'] }), []);
});
