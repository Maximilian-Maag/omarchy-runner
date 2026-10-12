// frecency.js — a bounded, monotonic usage bonus for ranking.
//
// Pure and dependency-free, like the rest of lib/. The only input is how often
// an entry has been chosen; recency is folded into that number by the recorder
// (bin/omarchy-runner-record decays every count on each use), so ranking stays
// a pure function of the stored value and can be pinned exactly by the tests.
//
// `bonus` grows with the logarithm of the count and saturates, so the launcher
// surfaces what the user actually picks without letting one old favourite
// dominate a category forever.

var CAP = 600;
var STEP = 60;

// bonus(count) -> integer in [0, CAP]; 0 for anything non-positive or non-numeric.
function bonus(count) {
  var n = Number(count);
  if (!isFinite(n) || n < 1) return 0;
  return Math.min(CAP, Math.round(STEP * Math.log(1 + n)));
}

if (typeof module !== "undefined") {
  module.exports = { bonus: bonus };
}
