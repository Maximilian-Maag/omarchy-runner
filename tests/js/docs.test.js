'use strict';
// docs.test.js — a doc-consistency check, not a behaviour test.
//
// docs/CONFIG.md tells the user which runner ids they may put in `disabled` (and
// tune in `weights`). An id that names no runner is worse than a typo: the user
// disables "commands" and nothing changes, silently. So the documented id list
// and the ids the runner modules actually export must be the same set — this
// derives both and fails when they drift.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');

// The ids the code actually exports: one module per runner in lib/runners, each
// exposing `id` under module.exports.
function exportedRunnerIds() {
  const dir = path.join(ROOT, 'lib', 'runners');
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => require(path.join(dir, f)).id)
    .filter(Boolean);
}

// The ids the docs promise, read from the "## Runner ids" paragraph.
function documentedRunnerIds() {
  const md = fs.readFileSync(path.join(ROOT, 'docs', 'CONFIG.md'), 'utf8');
  const section = md.split(/^## Runner ids\s*$/m)[1];
  assert.ok(section, 'docs/CONFIG.md must have a "## Runner ids" section');
  const paragraph = section.split(/\n\s*\n/)[0];
  const ids = [];
  const re = /`([a-z0-9][a-z0-9_-]*)`/g;
  let m;
  while ((m = re.exec(paragraph)) !== null) ids.push(m[1]);
  return ids;
}

test('the documented runner ids are exactly the ones the runners export', () => {
  const exported = exportedRunnerIds();
  const documented = documentedRunnerIds();

  assert.equal(new Set(documented).size, documented.length,
               'docs/CONFIG.md lists a runner id twice');
  assert.ok(exported.length > 0, 'no runner modules exported an id');

  const phantom = documented.filter((id) => exported.indexOf(id) === -1);
  assert.deepEqual(phantom, [],
                   'docs/CONFIG.md names runner ids that no module exports');
  const missing = exported.filter((id) => documented.indexOf(id) === -1);
  assert.deepEqual(missing, [],
                   'runner modules missing from the docs/CONFIG.md id list');
});
