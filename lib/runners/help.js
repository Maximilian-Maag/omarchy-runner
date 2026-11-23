// runners/help.js — the syntax catalogue, so every prefix is discoverable.
//
// An empty query shows it (via `defaults`), and a leading "?" forces it. It
// lists the command, calculator and runner-filter affordances plus the live
// web-search keywords, read from the context rather than a hardcoded list.
// Pure; node + QML compatible.

var TIP_SCORE = 100;      // an explicit score, so the tips survive the engine's scoring
var MAX_KEYWORDS = 8;

// The static syntax catalogue. `matchText` carries the searchable aliases so a
// user can type "filter" or "windows" and still find the entry.
var CATALOGUE = [
  { key: "command", title: "> <command>", subtitle: "Run a shell command",
    matchText: "command run shell execute" },
  { key: "run", title: "<command>", subtitle: "Run an installed command, e.g. htop — no prefix needed",
    matchText: "run command executable binary shell program" },
  { key: "calc", title: "= <expression>", subtitle: "Calculate — units/currency via qalc, e.g. = 5 gal to L",
    matchText: "calculator math expression calculate unit currency convert" },
  { key: "filter", title: "<runner>: <text>", subtitle: "Limit to one runner — app: win: file: web: place: session: bookmark: plugin:",
    matchText: "filter runner category apps windows files web places sessions bookmarks plugins" },
  { key: "web", title: "<keyword>: <text>", subtitle: "Web search, e.g. g:KDE or ddg:map",
    matchText: "web search url keyword" },
  { key: "help", title: "?", subtitle: "Show this syntax help",
    matchText: "help tips syntax question" },
  { key: "dict", title: "define <word>", subtitle: "Look up a word's definition",
    matchText: "define dictionary word meaning definition" },
  { key: "kill", title: "kill <app>", subtitle: "Close or force-quit an application",
    matchText: "kill terminate quit close application force" },
  { key: "man", title: "man <cmd>", subtitle: "Open a command's manual page",
    matchText: "man manual page documentation" },
  { key: "install", title: "install <pkg>", subtitle: "Install software (asks for your key)",
    matchText: "install package software add pkg" }
];

function entry(c) {
  return {
    id: "help:" + c.key,
    title: c.title,
    subtitle: c.subtitle,
    icon: c.key === "command" ? ">" : (c.key === "calc" ? "=" : "?"),
    category: "Help",
    matchText: c.matchText,
    actions: []
  };
}

function tips(searchengines) {
  var out = CATALOGUE.map(entry);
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
  module.exports = { id: "help", title: "Help", query: query, defaults: defaults, tips: tips, CATALOGUE: CATALOGUE };
}
