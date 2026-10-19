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

if (typeof module !== "undefined") {
  module.exports = { parseBookmarks: parseBookmarks, parseQuickmarks: parseQuickmarks, parseHistory: parseHistory };
}
