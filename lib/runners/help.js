// runners/help.js — the tips row, so the prefixes are discoverable.
//
// An empty query shows it (via `defaults`), and a leading "?" forces it. It
// lists the ">" command affordance and the live web-search keywords, read from
// the context rather than a hardcoded list. Pure; node + QML compatible.

var TIP_SCORE = 100;      // an explicit score, so the tips survive the engine's scoring
var MAX_KEYWORDS = 8;

function tips(searchengines) {
  var out = [{
    id: "help:command",
    title: "> <command>",
    subtitle: "Run a shell command",
    icon: ">",
    category: "Help",
    matchText: "command run shell",
    actions: []
  }];
  var se = searchengines || {};
  var keys = Object.keys(se).slice(0, MAX_KEYWORDS);
  for (var i = 0; i < keys.length; i++) {
    out.push({
      id: "help:web:" + keys[i],
      title: keys[i] + " <text>",
      subtitle: "Web search",
      icon: "W",
      category: "Help",
      matchText: keys[i] + " web search",
      actions: []
    });
  }
  return out;
}

function scored(ctx) {
  return tips(ctx && ctx.searchengines).map(function (c) {
    c.score = TIP_SCORE;
    return c;
  });
}

function query(text, ctx) {
  var s = String(text == null ? "" : text).trim();
  if (s.charAt(0) !== "?") return [];
  return scored(ctx);
}

function defaults(ctx) {
  return tips(ctx && ctx.searchengines);
}

if (typeof module !== "undefined") {
  module.exports = { id: "help", title: "Help", query: query, defaults: defaults, tips: tips };
}
