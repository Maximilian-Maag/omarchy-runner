'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Vcard = require('../../lib/sources/vcard.js');
const Xbel = require('../../lib/sources/xbel.js');
const CalendarSrc = require('../../lib/sources/calendar.js');
const Contacts = require('../../lib/runners/contacts.js');
const History = require('../../lib/runners/history.js');
const Recent = require('../../lib/runners/recent.js');
const Calendar = require('../../lib/runners/calendar.js');

// ── sources/vcard.js ────────────────────────────────────────────────────
test('vcard parses FN/EMAIL/TEL across blocks and tolerates params', () => {
  const text = [
    'BEGIN:VCARD', 'VERSION:3.0', 'FN:Ada Lovelace', 'EMAIL;TYPE=work:ada@example.org',
    'TEL;TYPE=cell:ext-42', 'END:VCARD',
    'BEGIN:VCARD', 'FN:Grace Hopper', 'END:VCARD'
  ].join('\r\n');
  assert.deepEqual(Vcard.parseVcards(text), [
    { name: 'Ada Lovelace', email: 'ada@example.org', tel: 'ext-42' },
    { name: 'Grace Hopper', email: '', tel: '' }
  ]);
});

test('vcard ignores text without a card and empty input', () => {
  assert.deepEqual(Vcard.parseVcards('no cards here'), []);
  assert.deepEqual(Vcard.parseVcards(''), []);
  assert.deepEqual(Vcard.parseVcards(null), []);
});

test('vcard keeps a card that only has an email', () => {
  assert.deepEqual(Vcard.parseVcards('BEGIN:VCARD\r\nEMAIL:a@b.c\r\nEND:VCARD'),
    [{ name: '', email: 'a@b.c', tel: '' }]);
});

// ── sources/xbel.js ─────────────────────────────────────────────────────
test('xbel keeps local files, newest first, decoded and deduped', () => {
  const text = '<bookmark href="file:///data/u/old.txt"/>' +
    '<bookmark href="https://x.org/"/>' +
    '<bookmark href="file:///data/u/Dir%20Name/new.txt"/>' +
    '<bookmark href="file:///data/u/old.txt"/>';
  assert.deepEqual(Xbel.parseXbel(text), [
    { path: '/data/u/Dir Name/new.txt', title: 'new.txt' },
    { path: '/data/u/old.txt', title: 'old.txt' }
  ]);
});

test('xbel is empty without file bookmarks', () => {
  assert.deepEqual(Xbel.parseXbel('<bookmark href="https://a.b/"/>'), []);
  assert.deepEqual(Xbel.parseXbel(null), []);
});

// ── sources/calendar.js ─────────────────────────────────────────────────
test('calendar parseEvents drops the sentinel and blank lines', () => {
  assert.deepEqual(CalendarSrc.parseEvents('No upcoming events.'), []);
  assert.deepEqual(CalendarSrc.parseEvents('\nNo Upcoming Events\n'), []);
  assert.deepEqual(CalendarSrc.parseEvents('2026-11-01 10:00 Standup\n\n2026-11-02 14:00 Review'),
    [{ title: '2026-11-01 10:00 Standup' }, { title: '2026-11-02 14:00 Review' }]);
  assert.deepEqual(CalendarSrc.parseEvents(null), []);
});

// ── runners/contacts.js ─────────────────────────────────────────────────
test('contacts offer email and phone actions', () => {
  const rows = Contacts.query('ada', { contacts: [
    { name: 'Ada', email: 'ada@example.org', tel: '+1' },
    { email: 'no-name@example.org', tel: '' },
    { name: 'Nameless' }
  ] });
  assert.deepEqual(rows.map(r => r.id), ['contact:ada@example.org', 'contact:no-name@example.org', 'contact:Nameless']);
  const ada = rows[0];
  assert.equal(ada.category, 'Contacts');
  assert.equal(ada.actions[0].type, 'open');
  assert.equal(ada.actions[0].value, 'mailto:ada@example.org');
  assert.equal(ada.actions[1].type, 'copy');
  assert.equal(ada.actions[1].value, '+1');
  assert.match(ada.subtitle, /ada@example\.org/);
});

test('contacts with no context yield nothing', () => {
  assert.deepEqual(Contacts.query('x', {}), []);
  assert.deepEqual(Contacts.query('x', undefined), []);
});

// ── runners/history.js ──────────────────────────────────────────────────
test('history rows open the url, falling back to the url as the title', () => {
  const rows = History.query('x', { history: [{ url: 'https://a.b/' }, { url: 'https://c.d/', title: 'C D' }] });
  assert.deepEqual(rows.map(r => r.id), ['history:https://a.b/', 'history:https://c.d/']);
  assert.equal(rows[0].title, 'https://a.b/');
  assert.equal(rows[1].title, 'C D');
  assert.equal(rows[1].actions[0].type, 'open');
  assert.equal(rows[1].actions[0].value, 'https://c.d/');
});

test('history with no context yields nothing', () => {
  assert.deepEqual(History.query('x', {}), []);
});

test('history with an empty title falls back to the url', () => {
  const rows = History.query('x', { history: [{ url: 'https://e.f/', title: '' }] });
  assert.equal(rows[0].title, 'https://e.f/');
});

test('history skips malformed items', () => {
  assert.deepEqual(History.query('x', { history: [null, {}, { url: '' }, { url: 'https://ok/' }] }).map(r => r.id),
    ['history:https://ok/']);
});

// ── runners/recent.js ───────────────────────────────────────────────────
test('recent rows open the file', () => {
  const rows = Recent.query('x', { recent: [{ path: '/data/u/a.txt', title: 'a.txt' }, { path: '/data/u/b', title: '' }] });
  assert.deepEqual(rows.map(r => r.id), ['recent:/data/u/a.txt', 'recent:/data/u/b']);
  assert.equal(rows[1].title, '/data/u/b');
  assert.equal(rows[0].actions[0].value, '/data/u/a.txt');
});

test('recent with no context yields nothing', () => {
  assert.deepEqual(Recent.query('x', {}), []);
});

test('recent skips malformed items', () => {
  assert.deepEqual(Recent.query('x', { recent: [null, {}, { path: '' }, { path: '/ok' }] }).map(r => r.id),
    ['recent:/ok']);
});

// ── runners/calendar.js ─────────────────────────────────────────────────
test('calendar lists events plus an agenda row', () => {
  const rows = Calendar.query('x', { events: [{ title: 'Standup' }] });
  assert.deepEqual(rows.map(r => r.id), ['calendar:Standup', 'calendar:agenda']);
  assert.equal(rows[0].actions[0].type, 'copy');
  assert.equal(rows[1].actions[0].type, 'command');
  assert.match(rows[1].actions[0].value, /omarchy-calendar list/);
});

test('calendar without events still offers the agenda', () => {
  assert.deepEqual(Calendar.query('x', {}).map(r => r.id), ['calendar:agenda']);
});

test('calendar skips malformed events but keeps the agenda', () => {
  assert.deepEqual(Calendar.query('x', { events: [null, {}, { title: '' }, { title: 'Real' }] }).map(r => r.id),
    ['calendar:Real', 'calendar:agenda']);
});
