// runners/applications.js — launch installed applications.
//
// Candidates carry `matchText` (name + keywords) and let the engine score them.
// It also provides the empty-query screen: the applications the user actually
// launches, most used first (frecency), so the launcher opens on something
// useful instead of an empty list. Pure; node + QML compatible.

var MAX_DEFAULTS = 8;

function candidate(e) {
  return {
    id: "app:" + e.exec,
    title: e.name,
    subtitle: e.comment || e.exec,
    icon: e.icon || "",
    category: "Applications",
    matchText: e.name + " " + (e.keywords || ""),
    actions: [{ title: "Launch", type: "launch", value: e.exec, terminal: !!e.terminal }]
  };
}

function query(text, ctx) {
  var entries = (ctx && ctx.desktopEntries) || [];
  var out = [];
  entries.forEach(function (e) {
    if (!e || !e.name || !e.exec) return;
    out.push(candidate(e));
  });
  return out;
}

// defaults(ctx) -> the most-used applications, at most MAX_DEFAULTS of them.
// Needs usage (recorded by bin/omarchy-runner-record); with none it is empty.
function defaults(ctx) {
  var entries = (ctx && ctx.desktopEntries) || [];
  var usage = (ctx && ctx.usage) || {};
  var scored = [];
  entries.forEach(function (e) {
    if (!e || !e.name || !e.exec) return;
    var u = usage["app:" + e.exec];
    if (!u) return;
    scored.push({ entry: e, count: Number(u.count) || 0 });
  });
  scored.sort(function (a, b) { return b.count - a.count; });
  var out = [];
  for (var i = 0; i < scored.length && out.length < MAX_DEFAULTS; i++) {
    out.push(candidate(scored[i].entry));
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = {
    id: "applications",
    title: "Applications",
    query: query,
    defaults: defaults,
    candidate: candidate
  };
}
