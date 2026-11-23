// sources/context.js — parse the context JSON produced by
// bin/omarchy-runner-context into the object the engine consumes.
//
// Defensive on purpose: a missing or malformed blob must yield an empty-but-
// valid context, never a throw, because it runs on every launcher open. Pure;
// node + QML compatible.

function empty() {
  return {
    desktopEntries: [],
    windows: [],
    places: [],
    searchengines: {},
    bookmarks: [],
    workspaces: [],
    tmux: [],
    contacts: [],
    history: [],
    recent: [],
    events: [],
    units: [],
    menu: [],
    devices: [],
    executables: [],
    usage: {},
    env: {},
    config: {},
    home: ""
  };
}

function parseContext(jsonText) {
  var data = null;
  try { data = JSON.parse(String(jsonText == null ? "" : jsonText)); }
  catch (e) { data = null; }
  if (!data || typeof data !== "object") return empty();

  return {
    desktopEntries: arrayOf(data.desktopEntries, function (e) {
      return !!(e && typeof e === "object" && e.name && e.exec);
    }),
    windows: arrayOf(data.windows, function (w) {
      return !!(w && typeof w === "object" && w.title);
    }),
    places: arrayOf(data.places, function (p) {
      return !!(p && typeof p === "object" && p.path);
    }),
    bookmarks: arrayOf(data.bookmarks, function (b) {
      return !!(b && typeof b === "object" && b.url);
    }),
    workspaces: arrayOf(data.workspaces, function (w) {
      return !!(w && typeof w === "object" && typeof w.id === "number");
    }),
    tmux: arrayOf(data.tmux, function (t) {
      return !!(t && typeof t === "object" && t.name);
    }),
    contacts: arrayOf(data.contacts, function (c) {
      return !!(c && typeof c === "object" && (c.name || c.email || c.tel));
    }),
    history: arrayOf(data.history, function (h) {
      return !!(h && typeof h === "object" && h.url);
    }),
    recent: arrayOf(data.recent, function (r) {
      return !!(r && typeof r === "object" && r.path);
    }),
    events: arrayOf(data.events, function (e) {
      return !!(e && typeof e === "object" && e.title);
    }),
    units: arrayOf(data.units, function (u) {
      return !!(u && typeof u === "object" && u.name);
    }),
    menu: arrayOf(data.menu, function (m) {
      return !!(m && typeof m === "object" && m.label);
    }),
    devices: arrayOf(data.devices, function (d) {
      return !!(d && typeof d === "object" && d.name);
    }),
    // $PATH command names: plain strings, so a non-string entry is dropped rather
    // than passed to the command runner as an object.
    executables: arrayOf(data.executables, function (e) {
      return typeof e === "string" && e.length > 0;
    }),
    searchengines: (data.searchengines && typeof data.searchengines === "object")
      ? data.searchengines : {},
    usage: (data.usage && typeof data.usage === "object" && !Array.isArray(data.usage))
      ? data.usage : {},
    env: (data.env && typeof data.env === "object" && !Array.isArray(data.env))
      ? data.env : {},
    config: (data.config && typeof data.config === "object" && !Array.isArray(data.config))
      ? data.config : {},
    home: typeof data.home === "string" ? data.home : ""
  };
}

function arrayOf(value, ok) {
  if (!Array.isArray(value)) return [];
  var out = [];
  value.forEach(function (item) {
    if (ok(item)) out.push(item);
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { parseContext: parseContext };
}
