// runners/places.js — open a folder (XDG dirs, a typed path, or a file: URI).
//
// Places come from the context as `{ label, path }`; a typed absolute path, a
// "~/…" path or "file:…" URI opens directly (KRunner's file:/ locations).
// Pure; node + QML compatible.

var FILE_URI = /^file:\/{0,3}(.+)$/i;

// typedPath(text, home) -> a local path for a typed path/URI, or "".
function typedPath(text, home) {
  var raw = String(text == null ? "" : text).trim();
  var m = FILE_URI.exec(raw);
  var path;
  if (m) {
    path = "/" + m[1].replace(/^\/+/, "");
  } else if (raw.charAt(0) === "/") {
    path = raw;
  } else if (raw.charAt(0) === "~") {
    var h = String(home == null ? "" : home);
    if (!h) return "";
    path = h + raw.slice(1);
  } else {
    return "";
  }
  if (/\s/.test(path)) return "";
  return path;
}

function query(text, ctx) {
  var places = (ctx && ctx.places) || [];
  var out = [];
  places.forEach(function (p) {
    if (!p || !p.path) return;
    out.push({
      id: "place:" + p.path,
      title: p.label || p.path,
      subtitle: p.path,
      icon: "folder",
      category: "Places",
      matchText: (p.label || "") + " " + p.path,
      actions: [{ title: "Open", type: "open", value: p.path }]
    });
  });
  var typed = typedPath(text, ctx && ctx.home);
  if (typed) {
    out.push({
      id: "path:" + typed,
      title: typed,
      subtitle: "Open path",
      icon: "folder",
      category: "Places",
      score: 750,
      actions: [{ title: "Open", type: "open", value: typed }]
    });
  }
  return out;
}

function defaults(ctx) {
  return query("", ctx);
}

if (typeof module !== "undefined") {
  module.exports = { id: "places", title: "Places", query: query, defaults: defaults, typedPath: typedPath };
}
