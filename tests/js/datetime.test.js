'use strict';
const test = require('node:test');
const assert = require('node:assert');
const DT = require('../../lib/runners/datetime.js');

const T = Date.UTC(2026, 0, 2, 3, 4, 5);   // 2026-01-02T03:04:05Z

test('utcTimeString formats and pads', () => {
  assert.equal(DT.utcTimeString(T), '03:04:05');
});

test('the 10-boundary is rendered without a leading zero (pad at exactly 10)', () => {
  // pad() must be `< 10`, not `<= 10`: a clock at 10:00:00 is "10:00:00", never
  // "010:00:00". A single-digit-only test leaves this edge uncovered.
  const localTen = new Date(2026, 0, 1, 10, 0, 0).getTime();   // 10:00:00 local
  assert.equal(DT.timeString(localTen), '10:00:00');
  assert.equal(DT.utcTimeString(Date.UTC(2026, 0, 1, 10, 0, 0)), '10:00:00');
  // and 09 still pads, so the test pins both sides of the boundary
  assert.equal(DT.utcTimeString(Date.UTC(2026, 0, 1, 9, 9, 9)), '09:09:09');
});

test('local date/time formatting has the right shape', () => {
  assert.match(DT.dateString(T), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(DT.timeString(T), /^\d{2}:\d{2}:\d{2}$/);
});

test('dateString pads a single-digit month and day', () => {
  const d = new Date(T);
  const oneDigit = (n) => (n < 10 ? '0' + n : '' + n);
  assert.equal(DT.dateString(T),
    d.getFullYear() + '-' + oneDigit(d.getMonth() + 1) + '-' + oneDigit(d.getDate()));
  assert.ok(DT.dateString(T).indexOf('-0') !== -1 || d.getMonth() + 1 >= 10);
});

test('zoneTime resolves an IANA zone and rejects a bad one', () => {
  assert.equal(DT.zoneTime(T, 'UTC'), '03:04:05');
  assert.equal(DT.zoneTime(T, 'Not/AZone'), null);
});

test('"date" yields one copyable row with the standard score', () => {
  const r = DT.query('date', { now: T });
  assert.equal(r.length, 1);
  assert.equal(r[0].category, 'Time');
  assert.equal(r[0].score, 600);
  assert.equal(r[0].actions[0].type, 'copy');
  assert.equal(r[0].title, DT.dateString(T));
});

test('"time" yields the local time; "time utc"/"time gmt" the UTC time', () => {
  const local = DT.query('time', { now: T });
  assert.equal(local.length, 1);
  assert.equal(local[0].title, DT.timeString(T));
  assert.equal(local[0].subtitle, 'Time');

  const utc = DT.query('time utc', { now: T });
  assert.equal(utc[0].title, '03:04:05');
  assert.equal(utc[0].subtitle, 'Time (UTC)');

  const gmt = DT.query('time GMT', { now: T });
  assert.equal(gmt[0].title, '03:04:05');
  assert.equal(gmt[0].subtitle, 'Time (UTC)');
});

test('"time <zone>" uses the zone, and yields nothing for an unknown one', () => {
  const r = DT.query('time Europe/Berlin', { now: T });
  assert.equal(r.length, 1);
  assert.equal(r[0].title, DT.zoneTime(T, 'Europe/Berlin'));
  assert.match(r[0].subtitle, /Europe\/Berlin/);
  assert.deepEqual(DT.query('time mars/olympus', { now: T }), []);
});

test('unrelated input yields nothing', () => {
  assert.deepEqual(DT.query('datetime', { now: T }), []);
  assert.deepEqual(DT.query('', { now: T }), []);
  assert.deepEqual(DT.query('nope', { now: T }), []);
  assert.deepEqual(DT.query(null, { now: T }), []);
});

test('without ctx.now the wall clock is used', () => {
  const r = DT.query('date');
  assert.equal(r.length, 1);
  assert.match(r[0].title, /^\d{4}-\d{2}-\d{2}$/);
});
