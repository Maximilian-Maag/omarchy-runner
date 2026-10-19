'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Media = require('../../lib/runners/media.js');
const Engine = require('../../lib/engine.js');
const Query = require('../../lib/query.js');
const Fuzzy = require('../../lib/fuzzy.js');

test('media exposes the machine transport and volume actions', () => {
  const rows = Media.query();
  assert.equal(rows.length, 6);
  assert.deepEqual(rows.map(r => r.id), [
    'media:playPause', 'media:next', 'media:previous',
    'media:volume-up', 'media:volume-down', 'media:mute'
  ]);
  const byId = {};
  for (const r of rows) byId[r.id] = r;
  assert.equal(byId['media:playPause'].actions[0].value, 'omarchy-shell media playPause');
  assert.equal(byId['media:next'].actions[0].value, 'omarchy-shell media next');
  assert.equal(byId['media:previous'].actions[0].value, 'omarchy-shell media previous');
  assert.equal(byId['media:volume-up'].actions[0].value, 'omarchy-audio-output-volume raise');
  assert.equal(byId['media:volume-down'].actions[0].value, 'omarchy-audio-output-volume lower');
  assert.equal(byId['media:mute'].actions[0].value, 'omarchy-audio-output-volume mute-toggle');
  for (const r of rows) {
    assert.equal(r.category, 'Media');
    assert.equal(r.actions[0].type, 'command');
    assert.match(r.matchText, /[a-z]/);
  }
});

test('media rows are matched by fuzzy over title + keywords', () => {
  const rows = Engine.run({ query: Query.parse('next track'), fuzzy: Fuzzy, runners: [Media], ctx: {}, max: 10 });
  assert.ok(rows.some(r => r.id === 'media:next'));

  const mute = Engine.run({ query: Query.parse('mute'), fuzzy: Fuzzy, runners: [Media], ctx: {}, max: 10 });
  assert.ok(mute.some(r => r.id === 'media:mute'));
});

test('an unrelated query surfaces no media rows', () => {
  const rows = Engine.run({ query: Query.parse('qqqq'), fuzzy: Fuzzy, runners: [Media], ctx: {}, max: 10 });
  assert.deepEqual(rows, []);
});
