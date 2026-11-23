// runners/files.js — files found by fd (see lib/sources/fd.js).
//
// The paths arrive already filtered in `ctx.fileHits`; this module only turns
// them into ranked candidates, so it stays pure. Matches on the basename (the
// engine scores it) and shows the path with $HOME shortened to `~`.
// Pure; node + QML compatible.

function baseName(p) {
  var s = String(p == null ? "" : p);
  var i = s.lastIndexOf("/");
  if (i < 0) return s;
  return s.slice(i + 1);
}

// dirName(p) -> the containing folder, or "/" when the path is root-relative.
function dirName(p) {
  var s = String(p == null ? "" : p);
  var i = s.lastIndexOf("/");
  if (i <= 0) return "/";
  return s.slice(0, i);
}

function displayPath(p, home) {
  var s = String(p == null ? "" : p);
  var h = String(home == null ? "" : home);
  if (h && s.indexOf(h) === 0) return "~" + s.slice(h.length);
  return s;
}

function query(text, ctx) {
  var hits = (ctx && ctx.fileHits) || [];
  var home = (ctx && ctx.home) || "";
  var out = [];
  hits.forEach(function (p) {
    if (!p) return;
    var shown = displayPath(p, home);
    out.push({
      id: "file:" + p,
      title: baseName(p),
      subtitle: shown,
      icon: "text-x-generic",
      category: "Files",
      matchText: baseName(p) + " " + shown,
      actions: [
        { title: "Open", type: "open", value: p },
        { title: "Open containing folder", type: "open", value: dirName(p) },
        { title: "Copy path", type: "copy", value: p }
      ]
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = {
    id: "files",
    title: "Files",
    query: query,
    baseName: baseName,
    dirName: dirName,
    displayPath: displayPath
  };
}
