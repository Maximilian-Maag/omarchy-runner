// runners/settings.js — Omarchy menu routes as launcher rows.
//
// KRunner opens a KCM; here the equivalent is the Omarchy menu, whose routes are
// read live from omarchy-menu.jsonc (ctx.menu), so this follows the machine
// rather than a hardcoded list. Pure; node + QML compatible.

function query(text, ctx) {
  var routes = (ctx && ctx.menu) || [];
  var out = [];
  routes.forEach(function (r) {
    if (!r || !r.label) return;
    var value = r.action ? r.action : "omarchy menu toggle " + r.id;
    out.push({
      id: "settings:" + r.id,
      title: r.label,
      subtitle: r.action ? "Omarchy" : "Omarchy submenu",
      icon: "S",
      category: "Settings",
      matchText: "omarchy settings " + r.label + " " + r.id,
      actions: [{ title: r.action ? "Run" : "Open", type: "command", value: value }]
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "settings", title: "Settings", query: query };
}
