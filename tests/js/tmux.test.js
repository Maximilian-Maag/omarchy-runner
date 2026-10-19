'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Tmux = require('../../lib/runners/tmux.js');

test('a session becomes an attach row that opens a terminal', () => {
  const r = Tmux.sessionRow({ name: 'work', windows: 3, attached: true });
  assert.equal(r.id, 'tmux:work');
  assert.equal(r.title, 'work');
  assert.equal(r.category, 'Terminal');
  assert.match(r.subtitle, /3 window/);
  assert.match(r.subtitle, /attached/);
  assert.equal(r.actions[0].type, 'launch');
  assert.equal(r.actions[0].terminal, true);
  assert.equal(r.actions[0].value, "tmux attach -t 'work'");
});

test('an unattached session says so', () => {
  const r = Tmux.sessionRow({ name: 'a', windows: 1, attached: false });
  assert.match(r.subtitle, /1 window/);
  assert.ok(r.subtitle.indexOf('attached') === -1);
});

test('a session with no window count reports zero', () => {
  assert.match(Tmux.sessionRow({ name: 'a', windows: 0 }).subtitle, /^0 window/);
  assert.match(Tmux.sessionRow({ name: 'a' }).subtitle, /^0 window/);
});

test('query lists sessions plus a new-session row', () => {
  const rows = Tmux.query('', { tmux: [{ name: 'work', windows: 2, attached: false }, { windows: 9 }] });
  assert.deepEqual(rows.map(r => r.id), ['tmux:work', 'tmux:new']);
  assert.equal(rows[1].actions[0].type, 'command');
  assert.equal(rows[1].actions[0].value, 'omarchy-launch-terminal-tmux');
});

test('query without a context still offers a new session', () => {
  assert.deepEqual(Tmux.query('', {}).map(r => r.id), ['tmux:new']);
  assert.deepEqual(Tmux.query('', undefined).map(r => r.id), ['tmux:new']);
});

test('the engine surfaces the new-session row for "terminal session"', () => {
  const Engine = require('../../lib/engine.js');
  const Query = require('../../lib/query.js');
  const Fuzzy = require('../../lib/fuzzy.js');
  const rows = Engine.run({ query: Query.parse('terminal session'), fuzzy: Fuzzy, runners: [Tmux], ctx: {}, max: 10 });
  assert.ok(rows.some(r => r.id === 'tmux:new'));
});
