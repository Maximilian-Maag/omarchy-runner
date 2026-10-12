// engine.js — the aggregator. Ask every runner, score, merge, rank.
//
// Pure and dependency-free. The caller injects the query parser, the scorer and
// the runner list, so this file has no imports and is trivial to test:
//
//   Engine.run({ query: Query.parse(text), fuzzy: Fuzzy, frecency: Frecency.bonus,
//                weights: { applications: 1.4 }, perRunnerCap: 8,
//                runners: [Apps, Calc, Web, ...], ctx: context, max: 40 })
//
// A runner is any object with `id`, `title` and `query(text, ctx)` returning an
// array of candidates:
//
//   { id, title, subtitle, icon, category, matchText?, score?, actions: [] }
//
// Scoring, in order:
//   1. a runner's explicit numeric `score`; else the fuzzy score of `matchText`
//      (falling back to `title`);
//   2. an exact-title bonus (a full-name match beats a longer prefix);
//   3. a frecency bonus, when `frecency` and `ctx.usage` are supplied;
//   4. the per-runner `weight` (`opts.weights` by runner id, default 1).
// Candidates that do not match are dropped. Each runner contributes at most
// `perRunnerCap` rows (0 = uncapped) before the merge, so one source cannot
// flood the list. The result is sorted by score (descending, ties broken by
// title), deduplicated by id, and capped at `max`. A runner that throws yields
// nothing and, if `opts.onError` is given, is reported through it instead of
// failing silently.

var EXACT_BONUS = 300;

function run(opts) {
  var query = opts.query || { mode: "search", text: "" };
  var ctx = opts.ctx;
  if (!ctx) ctx = {};
  var fuzzy = opts.fuzzy;
  var frecency = opts.frecency;
  var weights = opts.weights || {};
  var cap = opts.perRunnerCap || 0;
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

  var lower = text.toLowerCase();
  var usage = ctx.usage;

  for (var i = 0; i < runners.length; i++) {
    var r = runners[i];
    var cands = candidates(r, text, ctx, opts);
    var weight = number(weights[r.id], 1);
    var mine = [];
    for (var j = 0; j < cands.length; j++) {
      var c = cands[j];
      var s = (typeof c.score === "number") ? c.score
              : (fuzzy ? fuzzy.score(text, c.matchText || c.title) : 0);
      if (s > 0 && String(c.title == null ? "" : c.title).toLowerCase() === lower) {
        s += EXACT_BONUS;
      }
      if (frecency && usage) {
        var u = usage[c.id];
        s += frecency(u ? u.count : 0);
      }
      s = s * weight;
      if (!(s > 0)) continue;
      mine.push(normalize(c, r, s));
    }
    if (cap > 0 && mine.length > cap) {
      mine.sort(byScore);
      mine = mine.slice(0, cap);
    }
    for (var m = 0; m < mine.length; m++) out.push(mine[m]);
  }
  return finish(out, max);
}

// Ask one runner, never letting it take the engine down; report the failure if
// the caller asked to hear about it.
function candidates(runner, text, ctx, opts) {
  try {
    return runner.query(text, ctx) || [];
  } catch (e) {
    if (typeof opts.onError === "function") {
      try { opts.onError(runner, e); } catch (ignored) { /* reporting must not break the run */ }
    }
    return [];
  }
}

function number(value, dflt) {
  return (typeof value === "number") ? value : dflt;
}

function byScore(a, b) {
  return b.score - a.score;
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
  module.exports = { run: run, EXACT_BONUS: EXACT_BONUS };
}
