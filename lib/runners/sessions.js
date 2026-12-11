// runners/sessions.js — power: lock, log out, reboot, shut down, suspend,
// hibernate, and screen brightness.
//
// The Omarchy session commands, so this follows the machine rather than a
// generic systemd/D-Bus guess. Log out, reboot and "shut down" are verbs of the
// one `omarchy-system` command — the separate `omarchy-system-logout` &c. binaries
// do not exist (three of these rows were dead until #11). Static, so it also serves as the empty-query
// default screen. Brightness is keyword-driven ("brightness 40"). Pure; node +
// QML compatible.

var SESSIONS = [
  { id: "session:lock", title: "Lock", cmd: "omarchy-system-lock", icon: "L", keywords: "lock screen" },
  { id: "session:logout", title: "Log out", cmd: "omarchy-system logout", icon: "Q", keywords: "logout log out sign out" },
  { id: "session:suspend", title: "Suspend", cmd: "omarchy-toggle-suspend", icon: "Z", keywords: "suspend sleep" },
  { id: "session:hibernate", title: "Hibernate", cmd: "systemctl hibernate", icon: "H", keywords: "hibernate disk" },
  { id: "session:reboot", title: "Reboot", cmd: "omarchy-system reboot", icon: "R", keywords: "reboot restart" },
  { id: "session:shutdown", title: "Shut down", cmd: "omarchy-system shutdown", icon: "P", keywords: "shutdown shut down power off" }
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
      matchText: s.title + " " + s.keywords,
      actions: [{ title: s.title, type: "command", value: s.cmd }]
    });
  }
  return out;
}

// brightness(text) -> a row for "brightness 40" / "brightness up|down".
// Only matches the brightness phrase, so the row never appears for other
// queries (the engine keeps an explicit score unconditionally).
function brightness(text) {
  var s = String(text == null ? "" : text).trim().toLowerCase();
  var out = [];
  var m = /^(?:screen\s+|display\s+)?brightness\s+(\d{1,3})\s*%?$/.exec(s);
  if (m) {
    var pct = Math.max(1, Math.min(100, parseInt(m[1], 10)));
    out.push({
      id: "brightness:set:" + pct,
      title: "Set brightness to " + pct + "%",
      subtitle: "Brightness",
      icon: "B",
      category: "Power",
      score: 700,
      actions: [{ title: "Set brightness", type: "command", value: "brightnessctl set " + pct + "%" }]
    });
  }
  var d = /^brightness\s+(up|down)$/.exec(s);
  if (d) {
    var value = d[1] === "up" ? "+10%" : "10%-";
    out.push({
      id: "brightness:" + d[1],
      title: "Brightness " + d[1] + " 10%",
      subtitle: "Brightness",
      icon: "B",
      category: "Power",
      score: 700,
      actions: [{ title: "Adjust brightness", type: "command", value: "brightnessctl set " + value }]
    });
  }
  return out;
}

function query(text) {
  return asCandidates().concat(brightness(text));
}

function defaults() {
  return asCandidates();
}

if (typeof module !== "undefined") {
  module.exports = { id: "sessions", title: "Sessions", query: query, defaults: defaults, brightness: brightness };
}
