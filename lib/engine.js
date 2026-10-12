// engine.js — the aggregator. Ask every runner, score, merge, rank.
//
// Pure and dependency-free. The caller injects the query parser, the scorer and
// the runner list, so this file has no imports and is trivial to test:
//
//   Engine.run({ query: Query.parse(text), fuzzy: Fuzzy,
//                runners: [Apps, Calc, Web, ...], ctx: context, max: 40 })
//
// A runner is any object with `id`, `title` and `query(text, ctx)` returning an
// array of candidates:
//
//   { id, title, subtitle, icon, category, matchText?, score?, actions: [] }
//
// If a candidate carries an explicit numeric `score` the engine trusts it;
// otherwise the engine fuzzy-scores `matchText` (falling back to `title`).
// Candidates that do not match are dropped. The result is sorted by score
// (descending, ties broken by title), deduplicated by id, and capped at `max`.

function run(opts) {
  var query = opts.query || { mode: "search", text: "" };
  var ctx = opts.ctx;
  if (!ctx) ctx = {};
  var fuzzy = opts.fuzzy;
  var runners = opts.runners || [];
  var max = opts.max || 40;

  if (query.mode === "command") {
    var cmd = query.text;
    if (!cmd) return [];
    return [{
      id: "command:" + cmd,
      title: cmd,
      subtitle: "Run command",
      icon: ">",
      category: "Command",
      score: 2000,
      actions: [{ title: "Run", type: "command", value: cmd }]
    }];
  }

  var text = query.text || "";
  var out = [];

  if (text === "") {
    // No input yet: show each runner's defaults (useful-first).
    for (var d = 0; d < runners.length; d++) {
      var r0 = runners[d];
      if (typeof r0.defaults !== "function") continue;
      var dvals = safe(r0.defaults, ctx);
      for (var k = 0; k < dvals.length; k++) out.push(normalize(dvals[k], r0, 0));
    }
    return finish(out, max);
  }

  for (var i = 0; i < runners.length; i++) {
    var r = runners[i];
    var cands = safe(r.query, text, ctx);
    for (var j = 0; j < cands.length; j++) {
      var c = cands[j];
      var s = (typeof c.score === "number") ? c.score
              : (fuzzy ? fuzzy.score(text, c.matchText || c.title) : 0);
      if (!(s > 0)) continue;
      out.push(normalize(c, r, s));
    }
  }
  return finish(out, max);
}

function safe(fn, a, b) {
  try { return fn(a, b) || []; } catch (e) { return []; }
}

function normalize(c, runner, s) {
  return {
    id: c.id || (runner.id + ":" + c.title),
    title: String(c.title == null ? "" : c.title),
    subtitle: String(c.subtitle == null ? "" : c.subtitle),
    icon: String(c.icon == null ? "" : c.icon),
    category: c.category || runner.title || runner.id,
    score: s,
    actions: c.actions || []
  };
}

function finish(rows, max) {
  rows.sort(function (a, b) {
    if (b.score !== a.score) return b.score - a.score;
    return a.title.localeCompare(b.title);   // total order; ties stay stable
  });
  var seen = {};
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    if (seen[rows[i].id]) continue;
    seen[rows[i].id] = true;
    out.push(rows[i]);
    if (out.length >= max) break;
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { run: run };
}
