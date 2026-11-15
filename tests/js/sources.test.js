'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Desktop = require('../../lib/sources/desktop.js');
const Context = require('../../lib/sources/context.js');

const SAMPLE = [
  '[Desktop Entry]',
  'Type=Application',
  'Name=Firefox',
  'Name[de]=Feuerfuchs',
  'Exec=firefox %u',
  'Comment=Web browser',
  'Icon=firefox',
  'Keywords=web;browser;',
  'Terminal=false',
  ''
].join('\n');

test('parseDesktopEntry reads the [Desktop Entry] group', () => {
  const e = Desktop.parseDesktopEntry(SAMPLE);
  assert.equal(e.name, 'Firefox');           // first Name wins, localised ignored
  assert.equal(e.exec, 'firefox');           // field codes stripped
  assert.equal(e.comment, 'Web browser');
  assert.equal(e.icon, 'firefox');
  assert.equal(e.keywords, 'web browser');   // ; -> space
  assert.equal(e.terminal, false);
});

test('parseDesktopEntry rejects non-applications and hidden entries', () => {
  assert.equal(Desktop.parseDesktopEntry('[Desktop Entry]\nType=Application\nName=X\nNoDisplay=true\nExec=x'),
               null);
  assert.equal(Desktop.parseDesktopEntry('[Desktop Entry]\nType=Link\nName=X\nExec=x'), null);
  assert.equal(Desktop.parseDesktopEntry('[Desktop Entry]\nType=Application\nExec=x'), null);
  assert.equal(Desktop.parseDesktopEntry('[Desktop Entry]\nType=Application\nName=X'), null);
});

test('parseDesktopEntry ignores keys outside the entry group', () => {
  const txt = '[Desktop Action foo]\nName=Nope\n[Desktop Entry]\nType=Application\nName=Yes\nExec=y';
  assert.equal(Desktop.parseDesktopEntry(txt).name, 'Yes');
});

test('Terminal=true is recognised', () => {
  assert.equal(Desktop.parseDesktopEntry('[Desktop Entry]\nType=Application\nName=X\nExec=x\nTerminal=true').terminal,
               true);
});

test('stripFieldCodes removes launcher field codes', () => {
  assert.equal(Desktop.stripFieldCodes('foo %U %f %i bar'), 'foo bar');
  assert.equal(Desktop.stripFieldCodes('plain'), 'plain');
});

test('parseContext keeps valid rows and drops malformed ones', () => {
  const ctx = Context.parseContext(JSON.stringify({
    desktopEntries: [{ name: 'A', exec: 'a' }, { name: 'B' }],
    windows: [{ title: 'W' }, {}],
    places: [{ path: '/x' }],
    bookmarks: [{ url: 'https://b/' }, { title: 'no url' }],
    searchengines: { g: 'u' },
    home: '/h'
  }));
  assert.equal(ctx.desktopEntries.length, 1);
  assert.equal(ctx.windows.length, 1);
  assert.equal(ctx.places.length, 1);
  assert.equal(ctx.bookmarks.length, 1);        // the url-less row is dropped
  assert.equal(ctx.searchengines.g, 'u');
  assert.equal(ctx.home, '/h');
});

test('parseContext is empty-but-valid on bad input', () => {
  for (const bad of ['not json', '', null, undefined, '123', '[]']) {
    const ctx = Context.parseContext(bad);
    assert.deepEqual(ctx.desktopEntries, []);
    assert.deepEqual(ctx.windows, []);
    assert.deepEqual(ctx.places, []);
    assert.deepEqual(ctx.bookmarks, []);
    assert.deepEqual(ctx.searchengines, {});
    assert.equal(ctx.home, '');
  }
});

test('keys before the [Desktop Entry] header are ignored', () => {
  const txt = 'Name=Early\nExec=early\n[Desktop Entry]\nType=Application\nName=Real\nExec=real\n';
  assert.equal(Desktop.parseDesktopEntry(txt).name, 'Real');
});

test('a value may itself contain "="', () => {
  const txt = '[Desktop Entry]\nType=Application\nName=X\nExec=foo --opt=a=b\n';
  assert.equal(Desktop.parseDesktopEntry(txt).exec, 'foo --opt=a=b');
});

test('execArgv splits the Exec and honours quotes', () => {
  assert.deepEqual(Desktop.execArgv('firefox %U'), ['firefox']);
  assert.deepEqual(Desktop.execArgv('/usr/bin/x --flag "a b"'), ['/usr/bin/x', '--flag', 'a b']);
  assert.deepEqual(Desktop.execArgv("term -e 'vim /etc/x'"), ['term', '-e', 'vim /etc/x']);
  assert.deepEqual(Desktop.execArgv('  spaced   out  '), ['spaced', 'out']);
  assert.deepEqual(Desktop.execArgv(''), []);
});

test('execArgv at the empty-string boundary yields nothing, never a phantom token', () => {
  // The scanning loop's bound (desktop.js:56) must not read past the string and
  // invent an empty argument: an empty or whitespace-only Exec is an empty vector.
  assert.deepEqual(Desktop.execArgv(''), []);
  assert.deepEqual(Desktop.execArgv('   '), []);
  assert.deepEqual(Desktop.execArgv('\t'), []);
  assert.deepEqual(Desktop.execArgv('   %U %f   '), []);   // field codes stripped -> empty
  // A trailing quote/eof must not append a spurious empty token either.
  assert.deepEqual(Desktop.execArgv('a b'), ['a', 'b']);
  assert.deepEqual(Desktop.execArgv('"a"'), ['a']);
});

test('parseContext carries the usage store, defaulting to empty', () => {
  const ctx = Context.parseContext(JSON.stringify({ usage: { 'app:x': { count: 3 } } }));
  assert.equal(ctx.usage['app:x'].count, 3);
  assert.deepEqual(Context.parseContext(JSON.stringify({ usage: [1, 2] })).usage, {});
  assert.deepEqual(Context.parseContext('nope').usage, {});
});

test('parseContext keeps a contact that only has a phone or only an email', () => {
  const tel = Context.parseContext(JSON.stringify({ contacts: [{ tel: 'ext-1' }] }));
  assert.equal(tel.contacts.length, 1);
  assert.equal(tel.contacts[0].tel, 'ext-1');
  const email = Context.parseContext(JSON.stringify({ contacts: [{ email: 'a@b.c' }] }));
  assert.equal(email.contacts[0].email, 'a@b.c');
  assert.deepEqual(Context.parseContext(JSON.stringify({ contacts: [{}] })).contacts, []);
});
