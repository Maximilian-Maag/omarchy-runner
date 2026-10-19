'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Apps = require('../../lib/runners/applications.js');
const Web = require('../../lib/runners/web.js');
const Windows = require('../../lib/runners/windows.js');
const Sessions = require('../../lib/runners/sessions.js');
const Places = require('../../lib/runners/places.js');

// ── applications ────────────────────────────────────────────────────────
test('applications map desktop entries to launch candidates', () => {
  const ctx = { desktopEntries: [
    { name: 'Firefox', exec: 'firefox', comment: 'Web browser', icon: 'firefox', keywords: 'browser web' }
  ] };
  const out = Apps.query('fire', ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'app:firefox');
  assert.equal(out[0].category, 'Applications');
  assert.equal(out[0].actions[0].type, 'launch');
  assert.equal(out[0].actions[0].value, 'firefox');
  assert.match(out[0].matchText, /browser/);
});

test('applications skip entries missing name or exec, and tolerate no context', () => {
  assert.deepEqual(Apps.query('x', { desktopEntries: [{ name: 'NoExec' }, { exec: 'no-name' }] }), []);
  assert.deepEqual(Apps.query('x', {}), []);
  assert.deepEqual(Apps.query('x', undefined), []);
});

// ── web ─────────────────────────────────────────────────────────────────
test('web keyword search builds an encoded search URL', () => {
  const ctx = { searchengines: { g: 'https://google.com/search?q={}', dd: 'https://ddg/?q={}' } };
  const out = Web.query('g hermes test', ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].actions[0].value, 'https://google.com/search?q=hermes%20test');
  assert.equal(out[0].category, 'Web');
  assert.equal(Web.query('g a', ctx).length, 1);      // a single-char query still searches
});

test('web treats a bare domain and a full URL as open-URL candidates', () => {
  assert.equal(Web.query('example.com', {}).length, 1);
  assert.equal(Web.query('example.com', {})[0].actions[0].value, 'https://example.com');
  assert.equal(Web.query('https://x.org/a', {})[0].actions[0].value, 'https://x.org/a');
});

test('web ignores a lone keyword and strings with spaces that are not URLs', () => {
  const ctx = { searchengines: { g: 'https://g/?q={}' } };
  assert.deepEqual(Web.query('g', ctx), []);
  assert.deepEqual(Web.query('https://x.org/a b', ctx), []);
  assert.deepEqual(Web.query('just words', ctx), []);
});

test('looksLikeUrl / normalizeUrl', () => {
  assert.equal(Web.looksLikeUrl('a.b.c'), true);
  assert.equal(Web.looksLikeUrl('localhost:8080'), false);
  assert.equal(Web.looksLikeUrl('has space.com'), false);
  assert.equal(Web.looksLikeUrl(''), false);
  assert.equal(Web.normalizeUrl('x.org'), 'https://x.org');
  assert.equal(Web.normalizeUrl('http://y'), 'http://y');
});

test('web also accepts the KRunner "keyword:query" form', () => {
  const ctx = { searchengines: { g: 'https://google.com/search?q={}' } };
  const out = Web.query('g:KDE plasma', ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, 'KDE plasma');
  assert.equal(out[0].actions[0].value, 'https://google.com/search?q=KDE%20plasma');
});

test('splitKeyword handles both the space and the colon form', () => {
  assert.deepEqual(Web.splitKeyword('g:KDE'), { keyword: 'g', rest: 'KDE' });
  assert.deepEqual(Web.splitKeyword('g KDE'), { keyword: 'g', rest: 'KDE' });
  assert.deepEqual(Web.splitKeyword('plain'), { keyword: 'plain', rest: '' });
  assert.deepEqual(Web.splitKeyword('  '), { keyword: '', rest: '' });
});

test('a URL scheme is not mistaken for a search keyword', () => {
  const ctx = { searchengines: { g: 'https://g/?q={}' } };
  const out = Web.query('https://x.org/a', ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].actions[0].value, 'https://x.org/a');   // the URL row, not a search
});


// ── windows ─────────────────────────────────────────────────────────────
test('windows expose a focus action carrying the address', () => {
  const ctx = { windows: [{ title: 'Editor', class: 'kitty', address: '0x1' }, { class: 'x' }] };
  const out = Windows.query('ed', ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'window:0x1');
  assert.equal(out[0].actions[0].type, 'focus');
  assert.equal(out[0].actions[0].value, '0x1');
});

// ── sessions ────────────────────────────────────────────────────────────
test('sessions list the Omarchy commands and double as the default screen', () => {
  const out = Sessions.query();
  assert.equal(out.length, 5);
  const titles = out.map(s => s.title);
  assert.deepEqual(titles, ['Lock', 'Log out', 'Suspend', 'Reboot', 'Shut down']);
  for (const s of out) assert.equal(s.actions[0].type, 'command');
  assert.equal(Sessions.defaults().length, 5);
  assert.match(Sessions.query()[0].actions[0].value, /^omarchy-/);
});

// ── places ──────────────────────────────────────────────────────────────
test('places map to open actions and serve as defaults', () => {
  const ctx = { places: [{ label: 'Home', path: '/home/u' }, { label: 'NoPath' }] };
  const out = Places.query('hom', ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'place:/home/u');
  assert.equal(out[0].actions[0].type, 'open');
  assert.equal(out[0].actions[0].value, '/home/u');
  assert.equal(out[0].title, 'Home');        // label wins over path
  assert.equal(Places.defaults(ctx).length, 1);
  assert.deepEqual(Places.query('x', {}), []);
});

// ── applications: the empty-query screen ────────────────────────────────
test('applications defaults are the most-used, most first', () => {
  const entries = ['a', 'b', 'c'].map(n => ({ name: n, exec: n }));
  const ctx = { desktopEntries: entries, usage: { 'app:b': { count: 5 }, 'app:a': { count: 2 } } };
  assert.deepEqual(Apps.defaults(ctx).map(r => r.id), ['app:b', 'app:a']);
});

test('applications defaults are empty without usage, and capped', () => {
  const entries = ['a', 'b'].map(n => ({ name: n, exec: n }));
  assert.deepEqual(Apps.defaults({ desktopEntries: entries }), []);
  assert.deepEqual(Apps.defaults(undefined), []);

  const many = [];
  const usage = {};
  for (let i = 0; i < 12; i++) { many.push({ name: 'n' + i, exec: 'e' + i }); usage['app:e' + i] = { count: 1 }; }
  assert.equal(Apps.defaults({ desktopEntries: many, usage }).length, 8);
});

test('application candidates carry the comment and the icon', () => {
  const ctx = { desktopEntries: [{ name: 'X', exec: 'x', comment: 'A tool', icon: 'x-icon' }] };
  const c = Apps.query('x', ctx)[0];
  assert.equal(c.subtitle, 'A tool');
  assert.equal(c.icon, 'x-icon');
});

test('application candidates fall back when comment and icon are absent', () => {
  const c = Apps.query('x', { desktopEntries: [{ name: 'X', exec: 'x' }] })[0];
  assert.equal(c.subtitle, 'x');
  assert.equal(c.icon, '');
});

test('a zero count still ranks below a used entry', () => {
  const entries = [{ name: 'a', exec: 'a' }, { name: 'b', exec: 'b' }];
  const ctx = { desktopEntries: entries, usage: { 'app:a': { count: 0 }, 'app:b': { count: 1 } } };
  assert.deepEqual(Apps.defaults(ctx).map(r => r.id), ['app:b', 'app:a']);
});
