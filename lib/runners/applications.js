// runners/applications.js — launch installed applications.
//
// Candidates carry `matchText` (name + keywords + comment) and let the engine
// score them. Pure; node + QML compatible.

function query(text, ctx) {
  var entries = (ctx && ctx.desktopEntries) || [];
  var out = [];
  entries.forEach(function (e) {
    if (!e || !e.name || !e.exec) return;
    out.push({
      id: "app:" + e.exec,
      title: e.name,
      subtitle: e.comment || e.exec,
      icon: e.icon || "",
      category: "Applications",
      matchText: e.name + " " + (e.keywords || "") + " " + (e.comment || ""),
      actions: [{ title: "Launch", type: "launch", value: e.exec, terminal: !!e.terminal }]
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "applications", title: "Applications", query: query };
}