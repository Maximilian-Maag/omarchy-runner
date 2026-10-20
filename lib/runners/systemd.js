// runners/systemd.js — user units: status / start / stop / restart.
//
// The units come from ctx.units (systemctl --user list-units). Pure; node + QML
// compatible.

var VERBS = [
  { label: "Status", verb: "status" },
  { label: "Start", verb: "start" },
  { label: "Stop", verb: "stop" },
  { label: "Restart", verb: "restart" }
];

function query(text, ctx) {
  var units = (ctx && ctx.units) || [];
  var out = [];
  units.forEach(function (u) {
    if (!u || !u.name) return;
    var actions = VERBS.map(function (v) {
      return { title: v.label, type: "command", value: "systemctl --user " + v.verb + " " + u.name };
    });
    var sub = [];
    if (u.active) sub.push(u.active);
    if (u.description) sub.push(u.description);
    out.push({
      id: "unit:" + u.name,
      title: u.name,
      subtitle: sub.join(" · "),
      icon: "U",
      category: "Services",
      matchText: "service unit systemd " + u.name + " " + (u.description || ""),
      actions: actions
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "systemd", title: "Services", query: query };
}
