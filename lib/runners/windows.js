// runners/windows.js — switch to an open window (Hyprland clients).
//
// Windows come from the context as `{ title, class, address }`; the action
// carries the address so the view can focus it. Pure; node + QML compatible.

function query(text, ctx) {
  var windows = (ctx && ctx.windows) || [];
  var out = [];
  windows.forEach(function (w) {
    if (!w || !w.title) return;
    out.push({
      id: "window:" + (w.address || w.title),
      title: w.title,
      subtitle: w.class || "Window",
      icon: "@",
      category: "Windows",
      matchText: w.title + " " + (w.class || ""),
      actions: [{ title: "Focus", type: "focus", value: w.address || "" }]
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "windows", title: "Windows", query: query };
}
