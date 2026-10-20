// query.js — turn a raw input string into a structured query.
//
// Modes (KRunner-compatible):
//   ">" prefix        -> command mode; the rest runs in a shell
//   "=" prefix        -> calculator mode; the rest is an expression
//   "<runner>:" head  -> search mode, restricted to that runner ("app:fire")
//   anything else     -> search mode; matched by every runner
//
// The "<runner>:" filter is only recognised for a known alias (see ALIASES);
// an unknown head (a URL scheme, a web keyword like "g:KDE") falls through to
// plain search text so those keep working.
//
// Pure and dependency-free (node + QML, no require, no DOM).

// Canonical values are the runner ids used by lib/engine.js and lib/runners/*.js.
var ALIASES = {
  app: "applications", apps: "applications", application: "applications", applications: "applications",
  win: "windows", window: "windows", windows: "windows",
  file: "files", files: "files",
  web: "web", url: "web",
  calc: "calculator", calculator: "calculator",
  place: "places", places: "places",
  session: "sessions", sessions: "sessions", power: "sessions",
  bookmark: "bookmarks", bookmarks: "bookmarks",
  plugin: "plugins", plugins: "plugins",
  help: "help", tips: "help"
};

var FILTER_RE = /^([A-Za-z][A-Za-z0-9-]*):(.*)$/;

// filterFor(token) -> a canonical runner id, or "" when the token is not a
// known alias.
function filterFor(token) {
  var key = String(token == null ? "" : token).toLowerCase();
  return Object.prototype.hasOwnProperty.call(ALIASES, key) ? ALIASES[key] : "";
}

function parse(raw) {
  var text = String(raw == null ? "" : raw);
  var leading = text.replace(/^\s+/, "");
  var head = leading.charAt(0);
  if (head === ">") {
    return { mode: "command", text: leading.slice(1).trim(), filter: "", raw: text };
  }
  if (head === "=") {
    return { mode: "calculator", text: leading.slice(1).trim(), filter: "", raw: text };
  }
  var m = FILTER_RE.exec(leading);
  if (m) {
    var canonical = filterFor(m[1]);
    // "file:///x" is a URI, not the "file:" runner filter: only treat the head as
    // a filter when what follows is not a path.
    if (canonical && m[2].charAt(0) !== "/") {
      return { mode: "search", text: m[2].trim(), filter: canonical, raw: text };
    }
  }
  return { mode: "search", text: leading.trim(), filter: "", raw: text };
}

if (typeof module !== "undefined") {
  module.exports = { parse: parse, filterFor: filterFor, ALIASES: ALIASES };
}
