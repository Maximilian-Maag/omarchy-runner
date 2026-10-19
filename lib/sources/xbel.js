// sources/xbel.js — parse the freedesktop recently-used.xbel into recent files.
//
// Keeps only local file:// bookmarks, deduplicated by path, newest first (the
// file is appended oldest-first, so we reverse). The title defaults to the
// basename. Pure; node + QML compatible.

function basename(p) {
  var parts = String(p).split("/");
  return parts[parts.length - 1] || p;
}

function parseXbel(text) {
  var src = String(text == null ? "" : text);
  var re = /<bookmark href="([^"]+)"/g;
  var seen = {};
  var out = [];
  var m;
  while ((m = re.exec(src)) !== null) {
    var href = m[1];
    if (href.indexOf("file://") !== 0) continue;
    var path;
    try { path = decodeURIComponent(href.slice(7)); } catch (e) { path = href.slice(7); }
    if (seen[path]) continue;
    seen[path] = true;
    out.push({ path: path, title: basename(path) });
  }
  out.reverse();
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { parseXbel: parseXbel };
}
