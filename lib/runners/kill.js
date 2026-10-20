// runners/kill.js — terminate an application by name (KRunner's Terminate
// Applications runner).
//
// Uses `pkill` by process NAME (comm), never `pkill -f`: matching the full
// command line would let a stray pattern hit unrelated processes (and an agent's
// own shell). The name is validated so nothing but a program name is passed.
// Pure; node + QML compatible.

var PREFIX = /^(?:kill|terminate|quit)\s+(\S.*)$/i;
var SAFE = /^[A-Za-z0-9._+-]+$/;

function rowsFor(name) {
  return [
    {
      id: "kill:term:" + name,
      title: "Close " + name,
      subtitle: "SIGTERM",
      icon: "K",
      category: "Kill",
      score: 700,
      actions: [{ title: "Close (SIGTERM)", type: "command", value: "pkill -TERM " + name }]
    },
    {
      id: "kill:kill:" + name,
      title: "Force quit " + name,
      subtitle: "SIGKILL",
      icon: "K",
      category: "Kill",
      score: 690,
      actions: [{ title: "Force quit (SIGKILL)", type: "command", value: "pkill -KILL " + name }]
    }
  ];
}

function query(text) {
  var m = PREFIX.exec(String(text == null ? "" : text).trim());
  if (!m) return [];
  var name = m[1].trim();
  if (!SAFE.test(name)) return [];
  return rowsFor(name);
}

if (typeof module !== "undefined") {
  module.exports = { id: "kill", title: "Kill", query: query, rowsFor: rowsFor };
}
