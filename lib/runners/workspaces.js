// runners/workspaces.js — switch Hyprland workspaces.
//
// Follows THIS Hyprland (Lua dispatch): switching is
// `hyprctl dispatch 'hl.dsp.focus({ workspace = "N" })'` — the old
// `hyprctl dispatch workspace N` no longer parses. Pure; node + QML compatible.

function focusCmd(target) {
  return "hyprctl dispatch 'hl.dsp.focus({ workspace = \"" + target + "\" })'";
}

function switchRow(num, name) {
  return {
    id: "workspace:" + num,
    title: "Workspace " + (name || num),
    subtitle: "Switch",
    icon: "W",
    category: "Workspaces",
    matchText: "workspace desktop ws " + num + " " + (name || ""),
    actions: [{ title: "Switch", type: "command", value: focusCmd(num) }]
  };
}

function query(text, ctx) {
  var s = String(text == null ? "" : text).trim().toLowerCase();
  var wss = (ctx && ctx.workspaces) || [];
  var out = [];
  var seen = {};
  wss.forEach(function (w) {
    if (!w || typeof w.id !== "number") return;
    var named = (w.name && w.name !== String(w.id)) ? w.name : "";
    out.push(switchRow(w.id, named));
    seen[String(w.id)] = true;
  });
  // "7", "ws 7", "workspace 7" switches even to a not-yet-created workspace.
  var m = /^(?:workspace|desktop|ws)?\s*(\d{1,2})$/.exec(s);
  if (m && !seen[m[1]]) out.push(switchRow(parseInt(m[1], 10), ""));
  out.push({
    id: "workspace:next", title: "Next workspace", subtitle: "Switch", icon: "W",
    category: "Workspaces", matchText: "next workspace desktop ws",
    actions: [{ title: "Next workspace", type: "command", value: focusCmd("e+1") }]
  });
  out.push({
    id: "workspace:previous", title: "Previous workspace", subtitle: "Switch", icon: "W",
    category: "Workspaces", matchText: "previous prev workspace desktop ws",
    actions: [{ title: "Previous workspace", type: "command", value: focusCmd("e-1") }]
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "workspaces", title: "Workspaces", query: query, focusCmd: focusCmd };
}
