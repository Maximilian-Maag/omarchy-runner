'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Fd = require('../../lib/sources/fd.js');
const Qute = require('../../lib/sources/qutebrowser.js');
const Files = require('../../lib/runners/files.js');
const Bookmarks = require('../../lib/runners/bookmarks.js');
const Plugins = require('../../lib/runners/plugins.js');

const HOME = '/tmp/u';
const NL = String.fromCharCode(10);

// ── fd argv builder ─────────────────────────────────────────────────────
test('buildArgs refuses a query shorter than two chars or a missing home', () => {
  assert.equal(Fd.buildArgs('', HOME), null);
  assert.equal(Fd.buildArgs('a', HOME), null);
  assert.equal(Fd.buildArgs('ab', ''), null);
  assert.equal(Fd.buildArgs(null, HOME), null);
});

test('buildArgs scopes fd to home with a result cap', () => {
  const args = Fd.buildArgs('  notes  ', HOME, 25);
  assert.equal(args[0], 'fd');
  assert.deepEqual(args.slice(1, 3), ['--search-path', HOME]);
  assert.deepEqual(args.slice(3, 5), ['--max-results', '25']);
  assert.equal(args[args.length - 1], 'notes');            // trimmed pattern last
  assert.ok(args.includes('--hidden'));
});

test('buildArgs excludes the noisy cache and dependency trees', () => {
  const args = Fd.buildArgs('ab', HOME);
  assert.ok(args.includes('--exclude'));
  assert.ok(args.includes('**/node_modules'));
  assert.ok(args.includes('**/.cache'));
  assert.ok(args.includes('**/site-packages'));
});

test('buildArgs defaults the cap to 50 even when max is 0', () => {
  const args = Fd.buildArgs('ab', HOME, 0);
  assert.deepEqual(args.slice(3, 5), ['--max-results', '50']);
});

test('parseOutput drops blank lines and trims', () => {
  assert.deepEqual(Fd.parseOutput('/a/b' + NL + NL + '  /c/d  ' + NL), ['/a/b', '/c/d']);
  assert.deepEqual(Fd.parseOutput(''), []);
  assert.deepEqual(Fd.parseOutput(null), []);
});

test('shouldSearch refuses command mode, keyword queries and short text', () => {
  const se = { g: 'u' };
  assert.equal(Fd.shouldSearch({ mode: 'command', text: 'ls' }, se), false);
  assert.equal(Fd.shouldSearch({ mode: 'search', text: 'a' }, se), false);
  assert.equal(Fd.shouldSearch({ mode: 'search', text: 'g cats' }, se), false);
  assert.equal(Fd.shouldSearch({ mode: 'search', text: 'notes' }, se), true);
  assert.equal(Fd.shouldSearch({ mode: 'search', text: 'g cats' }, {}), true);   // no keyword table
  assert.equal(Fd.shouldSearch(null, se), false);
});

test('shouldSearch accepts a plain two-character query', () => {
  assert.equal(Fd.shouldSearch({ mode: 'search', text: 'ab' }, {}), true);
});

test('shouldSearch accepts a lone keyword (no rest to search)', () => {
  assert.equal(Fd.shouldSearch({ mode: 'search', text: 'go' }, { go: 'u' }), true);
});

test('accepts guards against a stale async result', () => {
  assert.equal(Fd.accepts(3, 3), true);
  assert.equal(Fd.accepts(2, 3), false);
});

// ── files runner ────────────────────────────────────────────────────────
test('files runner turns hits into candidates with a ~ path', () => {
  const ctx = { home: HOME, fileHits: ['/tmp/u/Documents/report.pdf', '/etc/hosts'] };
  const out = Files.query('report', ctx);
  assert.equal(out.length, 2);
  assert.equal(out[0].id, 'file:/tmp/u/Documents/report.pdf');
  assert.equal(out[0].title, 'report.pdf');
  assert.equal(out[0].subtitle, '~/Documents/report.pdf');
  assert.equal(out[1].subtitle, '/etc/hosts');
  assert.equal(out[0].actions[0].type, 'open');
  assert.equal(out[0].actions[0].value, '/tmp/u/Documents/report.pdf');
  // A themed icon NAME, not "/": the view resolves names through the shell's app
  // library, and a bare "/" drew the root directory (an invisible image).
  assert.equal(out[0].icon, 'text-x-generic');
});

test('files runner tolerates a missing context and blank hits', () => {
  assert.deepEqual(Files.query('x', {}), []);
  assert.deepEqual(Files.query('x', { home: HOME, fileHits: ['', null] }), []);
  assert.equal(Files.baseName('/a/b/c.txt'), 'c.txt');
  assert.equal(Files.baseName('/foo'), 'foo');       // slash at index 0
  assert.equal(Files.baseName('plain'), 'plain');
});

// ── qutebrowser bookmark parsing ────────────────────────────────────────
test('parseBookmarks reads "URL TITLE" lines', () => {
  const out = Qute.parseBookmarks('https://a.example/ Page A' + NL + NL +
                                  'https://b.example/ Page B' + NL);
  assert.deepEqual(out, [
    { url: 'https://a.example/', title: 'Page A' },
    { url: 'https://b.example/', title: 'Page B' }
  ]);
});

test('parseBookmarks skips lines without both fields', () => {
  assert.deepEqual(Qute.parseBookmarks('https://lonely.example/' + NL + '   ' + NL + 'nonsense'), []);
  assert.deepEqual(Qute.parseBookmarks(null), []);
});

test('parseQuickmarks reads "KEY URL" lines', () => {
  const out = Qute.parseQuickmarks('gh https://github.com/' + NL + NL +
                                   'yt https://youtube.com/' + NL);
  assert.deepEqual(out, [
    { key: 'gh', url: 'https://github.com/', title: 'gh' },
    { key: 'yt', url: 'https://youtube.com/', title: 'yt' }
  ]);
  assert.deepEqual(Qute.parseQuickmarks('onlykey'), []);
});

// ── bookmarks runner ────────────────────────────────────────────────────
test('bookmarks runner maps entries to open actions', () => {
  const ctx = { bookmarks: [{ url: 'https://x.example/', title: 'X' }, { url: 'https://y.example/' }] };
  const out = Bookmarks.query('x', ctx);
  assert.equal(out.length, 2);
  assert.equal(out[0].id, 'bookmark:https://x.example/');
  assert.equal(out[0].category, 'Bookmarks');
  assert.equal(out[0].actions[0].value, 'https://x.example/');
  assert.equal(out[1].title, 'https://y.example/');        // falls back to the url
  assert.deepEqual(Bookmarks.query('x', { bookmarks: [{ nope: 1 }] }), []);
});

// ── plugin command runner ───────────────────────────────────────────────
test('plugins runner exposes the machine command list', () => {
  const out = Plugins.query();
  assert.ok(out.length >= 4);
  for (const r of out) assert.equal(r.actions[0].type, 'command');
  const ids = out.map(r => r.id);
  assert.equal(new Set(ids).size, ids.length);             // ids unique
  const invert = out.find(r => r.id === 'plugin:invert-window');
  assert.equal(invert.actions[0].value, 'omarchy-toggle-invert window');
  assert.equal(invert.category, 'Commands');
});

test('plugins runner also fronts the first-party overlays', () => {
  const ids = Plugins.query().map(r => r.id);
  assert.ok(ids.includes('plugin:clipboard'));
  assert.ok(ids.includes('plugin:emojis'));
});

// ── qutebrowser history (sqlite3 -json output) ──────────────────────────
test('parseHistory reads url/title rows and drops blanks and duplicates', () => {
  const json = JSON.stringify([
    { url: 'https://a.example/', title: 'A', atime: 3 },
    { url: 'https://a.example/', title: 'A again', atime: 2 },
    { url: '', title: 'blank', atime: 1 }
  ]);
  assert.deepEqual(Qute.parseHistory(json), [{ url: 'https://a.example/', title: 'A' }]);
});

test('parseHistory tolerates bad input', () => {
  assert.deepEqual(Qute.parseHistory('not json'), []);
  assert.deepEqual(Qute.parseHistory('{"a":1}'), []);
  assert.deepEqual(Qute.parseHistory(null), []);
});

// ── qutebrowser searchengines (autoconfig.yml) ──────────────────────────
test('parseSearchengines reads the nested url.searchengines block', () => {
  const yml = [
    'settings:',
    '  url.searchengines:',
    '    global:',
    '      DEFAULT: https://duckduckgo.com/?q={}',
    '      g: https://www.google.com/search?q={}',
    '  tabs.padding:',                      // a following dict setting, own map
    '    global:',
    '      top: 0',
  ].join(NL) + NL;
  assert.deepEqual(Qute.parseSearchengines(yml), {
    DEFAULT: 'https://duckduckgo.com/?q={}',
    g: 'https://www.google.com/search?q={}',
  });
});

test('parseSearchengines reads a flat, hand-written block', () => {
  const yml = 'searchengines:' + NL +
              '  myengine: https://example.com/?q={}' + NL;
  assert.deepEqual(Qute.parseSearchengines(yml), { myengine: 'https://example.com/?q={}' });
});

test('parseSearchengines skips group headers, comments and blank lines', () => {
  const yml = [
    'url.searchengines:',
    '    global:',
    '      # a comment, not an engine',
    '',
    '      g: https://g/?q={}',
  ].join(NL) + NL;
  assert.deepEqual(Qute.parseSearchengines(yml), { g: 'https://g/?q={}' });
});

test('parseSearchengines skips a non-mapping line but keeps reading', () => {
  const yml = 'searchengines:' + NL +
              '  g: https://g/?q={}' + NL +
              '  nonsense' + NL +
              '  dd: https://ddg/?q={}' + NL;
  assert.deepEqual(Qute.parseSearchengines(yml), {
    g: 'https://g/?q={}',
    dd: 'https://ddg/?q={}',
  });
});

test('parseSearchengines returns nothing without the searchengines key', () => {
  assert.deepEqual(Qute.parseSearchengines('settings:' + NL + '  a: b' + NL), {});
  assert.deepEqual(Qute.parseSearchengines(''), {});
  assert.deepEqual(Qute.parseSearchengines(null), {});
});

test('parseSearchengines unquotes a quoted url', () => {
  const yml = 'searchengines:' + NL +
              '  g: "https://g/?q={}"' + NL +
              "  dd: 'https://ddg/?q={}'" + NL;
  assert.deepEqual(Qute.parseSearchengines(yml), {
    g: 'https://g/?q={}',
    dd: 'https://ddg/?q={}',
  });
});

test('parseSearchengines leaves an unterminated quote verbatim', () => {
  assert.deepEqual(Qute.parseSearchengines('searchengines:' + NL + '  g: "' + NL), { g: '"' });
});

// ── files runner: per-result actions ────────────────────────────────────
test('file rows offer open, open-containing-folder and copy-path', () => {
  const out = Files.query('x', { fileHits: ['/tmp/u/a/b.txt', '/etc/hosts'] });
  assert.deepEqual(out[0].actions.map(a => a.title), ['Open', 'Open containing folder', 'Copy path']);
  assert.equal(out[0].actions[1].type, 'open');
  assert.equal(out[0].actions[1].value, '/tmp/u/a');
  assert.equal(out[0].actions[2].type, 'copy');
  assert.equal(out[0].actions[2].value, '/tmp/u/a/b.txt');
  assert.equal(out[1].actions[1].value, '/etc');     // /etc/hosts -> /etc
});

test('dirName returns the containing folder or root', () => {
  assert.equal(Files.dirName('/a/b/c'), '/a/b');
  assert.equal(Files.dirName('/top'), '/');
  assert.equal(Files.dirName(''), '/');
  assert.equal(Files.dirName('a/b'), 'a');   // a relative path keeps its folder
});
