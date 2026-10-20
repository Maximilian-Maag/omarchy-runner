// sources/menu.js — parse the Omarchy menu definition into routable entries.
//
// omarchy-menu.jsonc is JSONC with one entry per line ("id": {"label":…,"action":…}),
// so a line-oriented scan is simpler and more robust than a full JSON parse (the
// file has comments and trailing commas). Entries with an "action" are runnable;
// the rest are submenus opened with "omarchy menu toggle <id>". The patterns are
// built per call so the shared RegExp state (lastIndex) can never leak between
// calls. Pure; node + QML compatible.

function parseMenuRoutes(text) {
  var src = String(text == null ? "" : text);
  var entry = /"([A-Za-z0-9_.-]+)"\s*:\s*\{([^{}]*)\}/g;
  var labelRe = /"label"\s*:\s*"([^"]*)"/;
  var actionRe = /"action"\s*:\s*"([^"]*)"/;
  var out = [];
  var m;
  while ((m = entry.exec(src)) !== null) {
    var label = labelRe.exec(m[2]);
    if (!label) continue;
    var action = actionRe.exec(m[2]);
    out.push({ id: m[1], label: label[1], action: action ? action[1] : "" });
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { parseMenuRoutes: parseMenuRoutes };
}
