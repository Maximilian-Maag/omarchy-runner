'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Lsblk = require('../../lib/sources/lsblk.js');
const Devices = require('../../lib/runners/devices.js');

// ── sources/lsblk.js ────────────────────────────────────────────────────
test('lsblk flattens disks and their partitions', () => {
  const json = JSON.stringify({ blockdevices: [
    { name: 'sda', type: 'disk', children: [
      { name: 'sda1', label: 'boot', mountpoint: null, type: 'part' },
      { name: 'sda2', label: '', mountpoint: '/', type: 'part' }
    ] }
  ] });
  assert.deepEqual(Lsblk.parseLsblk(json), [
    { name: 'sda', label: '', mountpoint: '', type: 'disk' },
    { name: 'sda1', label: 'boot', mountpoint: '', type: 'part' },
    { name: 'sda2', label: '', mountpoint: '/', type: 'part' }
  ]);
});

test('lsblk tolerates bad input', () => {
  assert.deepEqual(Lsblk.parseLsblk('not json'), []);
  assert.deepEqual(Lsblk.parseLsblk('{}'), []);
  assert.deepEqual(Lsblk.parseLsblk(null), []);
});

test('lsblk skips a node without a name', () => {
  const json = JSON.stringify({ blockdevices: [
    { name: 'sda', type: 'disk', children: [{ type: 'part' }, { name: 'sda1', type: 'part' }] }
  ] });
  assert.deepEqual(Lsblk.parseLsblk(json).map(d => d.name), ['sda', 'sda1']);
});

// ── runners/devices.js ──────────────────────────────────────────────────
test('devicePath normalizes and validates /dev paths', () => {
  assert.equal(Devices.devicePath('sda1'), '/dev/sda1');
  assert.equal(Devices.devicePath('/dev/sdb'), '/dev/sdb');
  assert.equal(Devices.devicePath('/dev/disk/by-uuid/abc'), '');   // nested paths are refused
  assert.equal(Devices.devicePath('evil; rm -rf /'), '');
  assert.equal(Devices.devicePath(''), '');
  assert.equal(Devices.devicePath(null), '');
});

test('a mounted device offers Open and Unmount', () => {
  const rows = Devices.query('x', { devices: [{ name: 'sda2', label: 'root', mountpoint: '/mnt/x' }] });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'device:/dev/sda2');
  assert.equal(rows[0].category, 'Devices');
  assert.equal(rows[0].actions[0].type, 'open');
  assert.equal(rows[0].actions[0].value, '/mnt/x');
  assert.equal(rows[0].actions[1].value, 'udisksctl unmount -b /dev/sda2');
  assert.match(rows[0].matchText, /root/);
  assert.equal(rows[0].subtitle, '/mnt/x');
});

test('an unmounted device offers Mount', () => {
  const rows = Devices.query('x', { devices: [{ name: 'sdb1' }] });
  assert.equal(rows[0].actions.length, 1);
  assert.equal(rows[0].actions[0].value, 'udisksctl mount -b /dev/sdb1');
  assert.equal(rows[0].subtitle, 'not mounted');
  assert.equal(rows[0].title, '/dev/sdb1');
});

test('devices skips a bad name and tolerates no context', () => {
  assert.deepEqual(Devices.query('x', { devices: [null, {}, { name: 'bad;name' }] }), []);
  assert.deepEqual(Devices.query('x', {}), []);
  assert.deepEqual(Devices.query('x', undefined), []);
});
