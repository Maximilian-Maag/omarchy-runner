// runners/spell.js — "spell <word>" suggestions as rows.
//
// The suggestions come from ctx.spellHits, filled asynchronously by the view via
// bin/omarchy-runner-spell (hunspell). An explicit descending score keeps the
// hunspell order. Pure; node + QML compatible.

var PREFIX = /^spell\s+/i;

function query(text, ctx) {
  var s = String(text == null ? "" : text).trim();
  if (!PREFIX.test(s)) return [];
  var hits = (ctx && ctx.spellHits) || [];
  var out = [];
  for (var i = 0; i < hits.length; i++) {
    out.push({
      id: "spell:" + hits[i],
      title: String(hits[i]),
      subtitle: "Spelling",
      icon: "S",
      category: "Spelling",
      score: 650 - i,
      actions: [{ title: "Copy word", type: "copy", value: String(hits[i]) }]
    });
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "spell", title: "Spelling", query: query };
}
