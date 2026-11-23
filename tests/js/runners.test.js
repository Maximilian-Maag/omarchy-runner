'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Apps = require('../../lib/runners/applications.js');
const Web = require('../../lib/runners/web.js');
const Windows = require('../../lib/runners/windows.js');
const Sessions = require('../../lib/runners/sessions.js');
const Places = require('../../lib/runners/places.js');
const Command = require('../../lib/runners/command.js');

// ── command (a bare executable runs, as in KRunner) ─────────────────────
test('an exact command on $PATH becomes a run row with a terminal action', () => {
  const ctx = { executables: ['htop', 'ls', 'make'] };
  const out = Command.query('htop', ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'run:htop');
  assert.equal(out[0].title, 'htop');
  assert.equal(out[0].category, 'Command');
  assert.deepEqual(out[0].actions.map((a) => a.type), ['command', 'terminal']);
  assert.equal(out[0].actions[1].value, 'htop');
});

test('a command with arguments keeps the whole line', () => {
  const ctx = { executables: ['ls'] };
  const out = Command.query('ls ~/Dokumente', ctx);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, 'ls ~/Dokumente');
  assert.equal(out[0].actions[0].value, 'ls ~/Dokumente');
  assert.equal(out[0].matchText, 'ls ~/Dokumente');   // the whole line is the match
});

test('a partial command name is not a command (KRunner offers no completion)', () => {
  assert.deepEqual(Command.query('hto', { executables: ['htop'] }), []);
  assert.deepEqual(Command.query('', { executables: ['htop'] }), []);
  assert.deepEqual(Command.query('htop', {}), []);
  assert.deepEqual(Command.query('htop', { executables: 'htop' }), []);   // not an array
});

test('shell syntax belongs to ">" mode, not to a bare query', () => {
  const ctx = { executables: ['ls', 'echo'] };
  for (const q of ['ls | wc -l', 'echo hi; rm -rf /', 'ls > out', 'echo $HOME', 'ls `pwd`', 'ls && echo']) {
    assert.deepEqual(Command.query(q, ctx), [], q);
  }
});

test('a path is opened by places, never run by the command runner', () => {
  assert.equal(Command.executable('./script.sh', ['./script.sh']), false);
  assert.equal(Command.executable('/usr/bin/htop', ['htop']), false);
  assert.equal(Command.executable('htop', ['htop']), true);
  assert.equal(Command.executable('constructor', ['htop']), false);
  assert.equal(Command.executable(null, ['htop']), false);
});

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
test('sessions list the Omarchy power commands and double as the default screen', () => {
  const out = Sessions.query();
  assert.equal(out.length, 6);
  const titles = out.map(s => s.title);
  assert.deepEqual(titles, ['Lock', 'Log out', 'Suspend', 'Hibernate', 'Reboot', 'Shut down']);
  for (const s of out) assert.equal(s.actions[0].type, 'command');
  assert.equal(Sessions.defaults().length, 6);
  assert.match(Sessions.query()[0].actions[0].value, /^omarchy-/);
  assert.match(Sessions.defaults().find(s => s.id === 'session:suspend').matchText, /sleep/);
});

test('brightness parses a percentage and clamps it', () => {
  const r = Sessions.brightness('brightness 40')[0];
  assert.equal(r.id, 'brightness:set:40');
  assert.equal(r.actions[0].value, 'brightnessctl set 40%');
  assert.equal(Sessions.brightness('brightness 0')[0].actions[0].value, 'brightnessctl set 1%');
  assert.equal(Sessions.brightness('brightness 999')[0].actions[0].value, 'brightnessctl set 100%');
  assert.equal(Sessions.brightness('screen brightness 30')[0].actions[0].value, 'brightnessctl set 30%');
  assert.equal(Sessions.brightness('display brightness 30%')[0].actions[0].value, 'brightnessctl set 30%');
});

test('brightness up/down step the level', () => {
  assert.equal(Sessions.brightness('brightness up')[0].actions[0].value, 'brightnessctl set +10%');
  assert.equal(Sessions.brightness('brightness down')[0].actions[0].value, 'brightnessctl set 10%-');
});

test('brightness ignores anything that is not a brightness phrase', () => {
  assert.deepEqual(Sessions.brightness('brightness'), []);
  assert.deepEqual(Sessions.brightness('foo 40'), []);
  assert.deepEqual(Sessions.brightness(''), []);
  assert.deepEqual(Sessions.brightness(undefined), []);
});

test('a brightness query surfaces the brightness row alongside the sessions', () => {
  const ids = Sessions.query('brightness 40').map(s => s.id);
  assert.ok(ids.includes('brightness:set:40'));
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
  assert.equal(out[0].icon, 'folder');       // resolvable name, not a path or a letter
  assert.equal(Places.defaults(ctx).length, 1);
  assert.deepEqual(Places.query('x', {}), []);
});

// ── places: typed paths / file: URIs ────────────────────────────────────
test('places opens a typed absolute path, ~ path or file: URI', () => {
  assert.equal(Places.typedPath('/etc/hosts', ''), '/etc/hosts');
  assert.equal(Places.typedPath('~/Documents', '/data/u'), '/data/u/Documents');
  assert.equal(Places.typedPath('~', '/data/u'), '/data/u');
  assert.equal(Places.typedPath('file:///etc/hosts', ''), '/etc/hosts');
  assert.equal(Places.typedPath('file:/etc/hosts', ''), '/etc/hosts');
});

test('places ignores non-paths and paths with spaces', () => {
  assert.equal(Places.typedPath('hello', ''), '');
  assert.equal(Places.typedPath('/a b', ''), '');
  assert.equal(Places.typedPath('~x', ''), '');       // no home to expand
  assert.equal(Places.typedPath('', ''), '');
  assert.equal(Places.typedPath(null, ''), '');
});

test('a typed path becomes an openable row', () => {
  const rows = Places.query('/etc/hosts', {});
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'path:/etc/hosts');
  assert.equal(rows[0].actions[0].type, 'open');
  assert.equal(rows[0].actions[0].value, '/etc/hosts');
  assert.equal(rows[0].score, 750);

  const home = Places.query('~/x', { home: '/data/u' });
  assert.equal(home[0].id, 'path:/data/u/x');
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
