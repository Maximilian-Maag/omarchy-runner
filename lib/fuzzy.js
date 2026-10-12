// fuzzy.js — subsequence scoring for the runner.
//
// Pure, dependency-free, and identical under node and the QML JS engine:
// no `require`, no DOM, no globals. Everything is a plain function, so the
// file loads both as a QML import (`import "lib/fuzzy.js" as Fuzzy`) and as a
// CommonJS module in tests.
//
// Every query character must appear in the target, in order. The score rewards
// matches at a word boundary, runs of consecutive characters, and an exact
// prefix; longer targets score slightly lower so a short, exact name beats a
// long one that merely contains the letters. A non-match scores 0. Scores are
// integers, so the contract can be pinned exactly by the tests.

function isBoundary(ch) {
  return ch === "" || ch === " " || ch === "-" || ch === "_" ||
         ch === "/" || ch === "." || ch === ":" || ch === ",";
}

// score(query, target) -> integer >= 0; 0 means "not a match".
function score(query, target) {
  var q = String(query == null ? "" : query).toLowerCase();
  var raw = String(target == null ? "" : target);
  var t = raw.toLowerCase();
  if (q.length === 0) return 0;
  if (t.length < q.length) return 0;

  var cursor = 0;
  var total = 0;
  var streak = 0;
  for (var i = 0; i < q.length; i++) {
    var c = q.charAt(i);
    var found = t.indexOf(c, cursor);
    if (found === -1) return 0;
    var bonus = 1;
    if (isBoundary(t.charAt(found - 1))) bonus += 3;
    streak = (found === cursor && i > 0) ? streak + 1 : 0;
    bonus += streak;
    total += bonus;
    cursor = found + 1;
  }
  if (t.indexOf(q) === 0) total += 6;
  total += Math.max(0, 20 - t.length);
  return total;
}

// rank(items, query, keyFn) -> the items that match, best first. Stable: equal
// scores keep their input order.
function rank(items, query, keyFn) {
  var key = keyFn || function (x) { return x; };
  var scored = [];
  for (var i = 0; i < items.length; i++) {
    var s = score(query, key(items[i]));
    if (s > 0) scored.push({ item: items[i], score: s, index: i });
  }
  scored.sort(function (a, b) { return b.score - a.score || a.index - b.index; });
  return scored.map(function (e) { return e.item; });
}

if (typeof module !== "undefined") {
  module.exports = { score: score, rank: rank, isBoundary: isBoundary };
}
