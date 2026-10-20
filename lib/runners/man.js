// runners/man.js — open a command's manual page ("man <cmd>", "#<cmd>" or
// "man:/<cmd>"), mirroring KRunner's man-page affordance.
//
// The page opens in a terminal (argv, not a shell string). The command is
// validated so only a program name reaches `man`. Pure; node + QML compatible.

var PREFIX = /^(?:man\s+|man:\/{0,2}|#)(\S+)$/i;
var SAFE = /^[A-Za-z0-9._+-]+$/;

function query(text) {
  var m = PREFIX.exec(String(text == null ? "" : text).trim());
  if (!m) return [];
  var cmd = m[1];
  if (!SAFE.test(cmd)) return [];
  return [{
    id: "man:" + cmd,
    title: "man " + cmd,
    subtitle: "Manual page",
    icon: "?",
    category: "Help",
    score: 700,
    actions: [{ title: "Open man page", type: "terminal", value: "man " + cmd }]
  }];
}

if (typeof module !== "undefined") {
  module.exports = { id: "man", title: "Manual", query: query };
}
