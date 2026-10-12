// runners/sessions.js — lock, log out, reboot, shut down, suspend.
//
// The Omarchy session commands, so this follows the machine rather than a
// generic systemd/D-Bus guess. Static, so it also serves as the empty-query
// default screen. Pure; node + QML compatible.

var SESSIONS = [
  { id: "session:lock", title: "Lock", cmd: "omarchy-system-lock", icon: "L" },
  { id: "session:logout", title: "Log out", cmd: "omarchy-system-logout", icon: "Q" },
  { id: "session:suspend", title: "Suspend", cmd: "omarchy-toggle-suspend", icon: "Z" },
  { id: "session:reboot", title: "Reboot", cmd: "omarchy-system-reboot", icon: "R" },
  { id: "session:shutdown", title: "Shut down", cmd: "omarchy-system-shutdown", icon: "P" }
];

function asCandidates() {
  var out = [];
  for (var i = 0; i < SESSIONS.length; i++) {
    var s = SESSIONS[i];
    out.push({
      id: s.id,
      title: s.title,
      subtitle: "Session",
      icon: s.icon,
      category: "Sessions",
      matchText: s.title,
      actions: [{ title: s.title, type: "command", value: s.cmd }]
    });
  }
  return out;
}

function query() {
  return asCandidates();
}

function defaults() {
  return asCandidates();
}

if (typeof module !== "undefined") {
  module.exports = { id: "sessions", title: "Sessions", query: query, defaults: defaults };
}
