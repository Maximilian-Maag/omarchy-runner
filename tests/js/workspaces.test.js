'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Ws = require('../../lib/runners/workspaces.js');
const Engine = require('../../lib/engine.js');
const Query = require('../../lib/query.js');
const Fuzzy = require('../../lib/fuzzy.js');

test('focusCmd uses the Lua dispatcher this Hyprland understands', () => {
  assert.equal(Ws.focusCmd('3'), 'hyprctl dispatch \'hl.dsp.focus({ workspace = "3" })\'');
  assert.equal(Ws.focusCmd('e+1'), 'hyprctl dispatch \'hl.dsp.focus({ workspace = "e+1" })\'');
});

test('existing workspaces become switch rows', () => {
  const rows = Ws.query('', { workspaces: [{ id: 1, name: '1' }, { id: 2, name: '2' }] });
  const ids = rows.map(r => r.id);
  assert.ok(ids.indexOf('workspace:1') !== -1);
  assert.ok(ids.indexOf('workspace:2') !== -1);
  const one = rows.find(r => r.id === 'workspace:1');
  assert.equal(one.title, 'Workspace 1');
  assert.equal(one.category, 'Workspaces');
  assert.equal(one.actions[0].type, 'command');
  assert.match(one.actions[0].value, /hl\.dsp\.focus\(\{ workspace = "1" \}\)/);
  // name === id means "unnamed": the label is empty, so matchText carries the
  // number once, not twice.
  assert.equal(one.matchText, 'workspace desktop ws 1 ');
});

test('a named workspace carries its name in the title and match text', () => {
  const rows = Ws.query('', { workspaces: [{ id: 9, name: 'special:scratchpad' }] });
  const nine = rows.find(r => r.id === 'workspace:9');
  assert.equal(nine.title, 'Workspace special:scratchpad');
  assert.match(nine.matchText, /scratchpad/);
});

test('a numeric query targets even a not-yet-created workspace', () => {
  const rows = Ws.query('workspace 7', { workspaces: [{ id: 1, name: '1' }] });
  const seven = rows.find(r => r.id === 'workspace:7');
  assert.ok(seven);
  assert.equal(seven.title, 'Workspace 7');
  assert.match(seven.actions[0].value, /workspace = "7"/);
});

test('a numeric query does not duplicate an existing workspace', () => {
  const rows = Ws.query('2', { workspaces: [{ id: 2, name: '2' }] });
  assert.equal(rows.filter(r => r.id === 'workspace:2').length, 1);
});

test('two-digit workspace numbers parse in base ten', () => {
  const rows = Ws.query('10', { workspaces: [] });
  assert.ok(rows.find(r => r.id === 'workspace:10'));
});

test('next/previous rows exist and use the relative targets', () => {
  const rows = Ws.query('workspace', { workspaces: [] });
  assert.match(rows.find(r => r.id === 'workspace:next').actions[0].value, /"e\+1"/);
  assert.match(rows.find(r => r.id === 'workspace:previous').actions[0].value, /"e-1"/);
});

test('the engine surfaces a workspace row for a numeric query', () => {
  const rows = Engine.run({
    query: Query.parse('3'), fuzzy: Fuzzy,
    runners: [Ws], ctx: { workspaces: [{ id: 3, name: '3' }] }, max: 10
  });
  assert.ok(rows.some(r => r.id === 'workspace:3'));
});
