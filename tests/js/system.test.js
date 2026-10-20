'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Menu = require('../../lib/sources/menu.js');
const Settings = require('../../lib/runners/settings.js');
const Systemd = require('../../lib/runners/systemd.js');
const Packages = require('../../lib/runners/packages.js');

// ── sources/menu.js ─────────────────────────────────────────────────────
test('menu routes parse id, label and action; submenus have no action', () => {
  const text = [
    '{',
    '  // a comment with "label":"nope" inside braces { }',
    '  "style": {"icon":"x","label":"Style"},',
    '  "about": {"icon":"x","label":"About","action":"omarchy-launch-about"},',
    '  "system.lock": {"label":"Lock","action":"omarchy-system-lock"}',
    '}'
  ].join('\n');
  assert.deepEqual(Menu.parseMenuRoutes(text), [
    { id: 'style', label: 'Style', action: '' },
    { id: 'about', label: 'About', action: 'omarchy-launch-about' },
    { id: 'system.lock', label: 'Lock', action: 'omarchy-system-lock' }
  ]);
});

test('menu routes ignore brackets without a label', () => {
  assert.deepEqual(Menu.parseMenuRoutes('{"x": {"icon":"y"}}'), []);
  assert.deepEqual(Menu.parseMenuRoutes(null), []);
});

// ── runners/settings.js ─────────────────────────────────────────────────
test('settings rows run an action, or open a submenu', () => {
  const rows = Settings.query('x', { menu: [
    { id: 'about', label: 'About', action: 'omarchy-launch-about' },
    { id: 'style', label: 'Style', action: '' }
  ] });
  assert.deepEqual(rows.map(r => r.id), ['settings:about', 'settings:style']);
  assert.equal(rows[0].category, 'Settings');
  assert.equal(rows[0].actions[0].value, 'omarchy-launch-about');
  assert.equal(rows[0].actions[0].type, 'command');
  assert.equal(rows[1].actions[0].value, 'omarchy menu toggle style');
});

test('settings with no context yields nothing', () => {
  assert.deepEqual(Settings.query('x', {}), []);
});

test('settings skips routes without a label', () => {
  const rows = Settings.query('x', { menu: [{ id: 'x' }, null, { id: 'ok', label: 'OK', action: '' }] });
  assert.deepEqual(rows.map(r => r.id), ['settings:ok']);
});

// ── runners/systemd.js ──────────────────────────────────────────────────
test('systemd offers status/start/stop/restart on each unit', () => {
  const rows = Systemd.query('x', { units: [{ name: 'foo.service', active: 'running', description: 'Foo' }] });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'unit:foo.service');
  assert.equal(rows[0].category, 'Services');
  assert.deepEqual(rows[0].actions.map(a => a.title), ['Status', 'Start', 'Stop', 'Restart']);
  assert.equal(rows[0].actions[1].value, 'systemctl --user start foo.service');
  assert.match(rows[0].subtitle, /running/);
  assert.match(rows[0].matchText, /Foo/);
});

test('systemd skips malformed units and tolerates a bare unit', () => {
  assert.deepEqual(Systemd.query('x', { units: [null, {}, { name: 'a.service' }] }).map(r => r.id), ['unit:a.service']);
  assert.equal(Systemd.query('x', { units: [{ name: 'a.service' }] })[0].subtitle, '');
  assert.deepEqual(Systemd.query('x', {}), []);
});

// ── runners/packages.js ─────────────────────────────────────────────────
test('packages turns "install <name>" into an omarchy pkg add row', () => {
  const r = Packages.query('install ripgrep')[0];
  assert.equal(r.id, 'install:ripgrep');
  assert.equal(r.score, 700);
  assert.equal(r.actions[0].value, 'omarchy pkg add ripgrep');
  assert.equal(Packages.query('installation fd')[0].id, 'install:fd');
});

test('packages refuses a name with shell metacharacters', () => {
  assert.deepEqual(Packages.query('install foo; rm -rf /'), []);
  assert.deepEqual(Packages.query('install $(whoami)'), []);
  assert.deepEqual(Packages.query('install'), []);
  assert.deepEqual(Packages.query('nope ripgrep'), []);
  assert.deepEqual(Packages.query(null), []);
});
