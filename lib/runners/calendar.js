// runners/calendar.js — upcoming calendar events, plus an "agenda" row.
//
// Events come from ctx.events (parsed from "omarchy-calendar list"). The agenda
// row opens the aggregated view the way the plugin's own keybinding does.
// Pure; node + QML compatible.

var AGENDA = "uwsm-app -- xdg-terminal-exec --app-id=org.omarchy.calendar --title=Calendar -- omarchy-calendar list --days 14";

function query(text, ctx) {
  var events = (ctx && ctx.events) || [];
  var out = [];
  events.forEach(function (e) {
    if (!e || !e.title) return;
    out.push({
      id: "calendar:" + e.title,
      title: e.title,
      subtitle: "Calendar",
      icon: "K",
      category: "Calendar",
      matchText: "calendar event " + e.title,
      actions: [{ title: "Copy", type: "copy", value: e.title }]
    });
  });
  out.push({
    id: "calendar:agenda",
    title: "Upcoming events",
    subtitle: "Calendar",
    icon: "K",
    category: "Calendar",
    matchText: "calendar upcoming events agenda",
    actions: [{ title: "Open agenda", type: "command", value: AGENDA }]
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "calendar", title: "Calendar", query: query };
}
