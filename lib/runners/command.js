// runners/command.js — run an installed command without a prefix.
//
// KRunner runs "as well applications in the menu … shell commands, including
// starting binaries": typing `htop` there offers `Run htop` next to the matching
// applications. This runner gives the same affordance, but only for an exact
// first token that is on `$PATH` (KRunner "doesn't accept partial commands"), and
// it leaves anything that looks like shell syntax to the explicit ">" mode — a
// stray `|` or `;` typed while searching must not execute.
//
// The executable list arrives in `ctx.executables` (the context CLI scans $PATH
// once per open), so this module stays pure and testable.
// Pure; node + QML compatible.

// Shell metacharacters: an input containing one is a script, not a command name,
// and the user who means it types ">" first.
var SYNTAX = /[;&|<>$`()\\\n]/;

// executable(name, list) -> true when `name` is a bare command on $PATH. A value
// containing "/" is a path: opening it is the places runner's job, not this one.
function executable(name, list) {
  var n = String(name == null ? "" : name);
  if (!n || n.indexOf("/") !== -1) return false;
  if (!Array.isArray(list)) return false;
  return list.indexOf(n) !== -1;
}

function query(text, ctx) {
  var t = String(text == null ? "" : text).trim();
  if (!t) return [];
  var first = t.split(/\s+/)[0];
  if (!executable(first, ctx && ctx.executables)) return [];
  if (SYNTAX.test(t)) return [];
  return [{
    id: "run:" + t,
    title: t,
    subtitle: "Run a command",
    icon: "utilities-terminal",
    category: "Command",
    // Scored on the whole line, which IS the query: the fuzzy scorer needs every
    // query character in the target, so matching only the command name would score
    // 0 for "ls ~/Documents" and the engine would drop the row (and with it the
    // exact-title bonus, which only applies to a positive score).
    matchText: t,
    actions: [
      { title: "Run", type: "command", value: t },
      { title: "Run in terminal", type: "terminal", value: t }
    ]
  }];
}

if (typeof module !== "undefined") {
  module.exports = { id: "command", title: "Command", query: query, executable: executable, SYNTAX: SYNTAX };
}
