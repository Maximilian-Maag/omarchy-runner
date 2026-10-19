// runners/tmux.js — attach to a tmux session.
//
// This machine's analogue of KRunner's saved-session runner is tmux (there is no
// Konsole/Kate session store): each row attaches a terminal to an existing
// session, plus one row to start a new terminal session. Pure; node + QML
// compatible.

function sessionRow(t) {
  return {
    id: "tmux:" + t.name,
    title: String(t.name),
    subtitle: (Number(t.windows) || 0) + " window(s)" + (t.attached ? " · attached" : ""),
    icon: "T",
    category: "Terminal",
    matchText: "terminal session tmux " + t.name,
    actions: [{ title: "Attach", type: "launch", value: "tmux attach -t '" + t.name + "'", terminal: true }]
  };
}

function query(text, ctx) {
  var sessions = (ctx && ctx.tmux) || [];
  var out = [];
  sessions.forEach(function (t) {
    if (t && t.name) out.push(sessionRow(t));
  });
  out.push({
    id: "tmux:new",
    title: "New terminal session",
    subtitle: "tmux",
    icon: "T",
    category: "Terminal",
    matchText: "new terminal session tmux shell",
    actions: [{ title: "New terminal session", type: "command", value: "omarchy-launch-terminal-tmux" }]
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "tmux", title: "Terminal sessions", query: query, sessionRow: sessionRow };
}
