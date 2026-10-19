// sources/calendar.js — parse "omarchy-calendar list" output into events.
//
// The CLI prints upcoming events (one per line), or a sentinel when there are
// none. The exact human format is the CLI's business, so this keeps each
// non-empty line as an event title and drops the "none" sentinel. Pure; node +
// QML compatible.

var NONE = /^no upcoming events\.?$/i;

function parseEvents(text) {
  var out = [];
  var lines = String(text == null ? "" : text).split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;
    if (NONE.test(line)) continue;
    out.push({ title: line });
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { parseEvents: parseEvents };
}
