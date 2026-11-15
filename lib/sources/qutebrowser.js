// sources/qutebrowser.js — qutebrowser's plain-text bookmark files.
//
// `bookmarks/urls` is "URL TITLE" per line; `quickmarks` is "KEY URL" per line.
// Both are whitespace-separated with the URL at the opposite end; nothing else
// in either file needs parsing. A line is only usable when it has a space, and
// because the line is trimmed first, both sides of that space are non-empty —
// so there is no separate emptiness check to make. Pure; node + QML compatible.

function firstSpace(line) {
  return String(line).indexOf(" ");
}

function parseBookmarks(text) {
  var out = [];
  String(text == null ? "" : text).split("\n").forEach(function (line) {
    var s = line.trim();
    if (!s) return;
    var at = firstSpace(s);
    if (at === -1) return;                  // needs both url and title
    out.push({ url: s.slice(0, at).trim(), title: s.slice(at + 1).trim() });
  });
  return out;
}

function parseQuickmarks(text) {
  var out = [];
  String(text == null ? "" : text).split("\n").forEach(function (line) {
    var s = line.trim();
    if (!s) return;
    var at = firstSpace(s);
    if (at === -1) return;                  // needs both key and url
    var key = s.slice(0, at).trim();
    out.push({ key: key, url: s.slice(at + 1).trim(), title: key });
  });
  return out;
}

// parseHistory(text) -> [{url, title}] from `sqlite3 -json` output of qutebrowser's
// History table. Rows without a url, and duplicate urls, are dropped.
function parseHistory(text) {
  var data = null;
  try { data = JSON.parse(String(text == null ? "" : text)); } catch (e) { data = null; }
  if (!Array.isArray(data)) return [];
  var seen = {};
  var out = [];
  data.forEach(function (row) {
    if (!row || !row.url) return;
    var url = String(row.url);
    if (seen[url]) return;
    seen[url] = true;
    out.push({ url: url, title: String(row.title == null ? "" : row.title) });
  });
  return out;
}

// parseSearchengines(text) -> { keyword: "url with {}" } from qutebrowser's
// autoconfig.yml. qutebrowser stores url.searchengines as a nested map — usually
// settings: -> url.searchengines: -> global: — but a hand-written file may nest
// it less. The block under the `searchengines:` key is read wherever it sits:
// every leaf `key: url` line is an engine, while a structural line whose value is
// empty (`global:`, a per-site pattern) is a group header and is skipped.
var SE_KEY = /^(\s*)(?:url\.)?searchengines:\s*(?:#.*)?$/;

function parseSearchengines(text) {
  var lines = String(text == null ? "" : text).split("\n");
  var open = lines.findIndex(function (line) { return SE_KEY.test(line); });
  if (open === -1) return {};

  var base = SE_KEY.exec(lines[open])[1].length;
  var out = {};
  lines.slice(open + 1).some(function (line) {
    if (!line.trim()) return false;          // a blank line never ends a block
    var indent = line.length - line.replace(/^\s+/, "").length;
    if (indent <= base) return true;         // the searchengines block ended
    var body = line.slice(indent);
    if (body.charAt(0) === "#") return false;// a comment line
    var colon = body.indexOf(":");
    if (colon === -1) return false;          // not a mapping entry
    var key = body.slice(0, colon).trim();
    var value = unquote(body.slice(colon + 1).trim());
    if (key && value) out[key] = value;      // a group header has no value
    return false;                            // keep reading the block
  });
  return out;
}

// unquote(s) strips one layer of matching surrounding quotes, so a YAML value
// written as 'https://…' or "https://…" reads the same as the bare form.
function unquote(s) {
  var t = String(s);
  var end = t.charAt(t.length - 1);
  if (t.length > 1 && t.charAt(0) === end && (end === '"' || end === "'")) {
    return t.slice(1, -1);
  }
  return t;
}

if (typeof module !== "undefined") {
  module.exports = {
    parseBookmarks: parseBookmarks,
    parseQuickmarks: parseQuickmarks,
    parseHistory: parseHistory,
    parseSearchengines: parseSearchengines
  };
}
