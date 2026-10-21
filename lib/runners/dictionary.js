// runners/dictionary.js — look up a word's definition.
//
// This machine has no local dictionary data (wordnet/dict/sdcv are absent; the
// box only has hunspell and /usr/share/dict/cracklib-small), so a lookup opens
// the word on a dictionary site — the equivalent of KRunner's dictionary runner
// with an online backend. A local backend could be added behind the same
// contract without changing the row shape. Pure; node + QML compatible.

var PREFIX = /^(?:define|definition|dictionary|dict)\s+(\S+)$/i;
var WORD = /^[A-Za-z][A-Za-z'-]*$/;
var BASE = "https://www.thefreedictionary.com/";

function query(text) {
  var m = PREFIX.exec(String(text == null ? "" : text).trim());
  if (!m) return [];
  var word = m[1];
  if (!WORD.test(word)) return [];
  return [{
    id: "dict:" + word.toLowerCase(),
    title: "Define " + word,
    subtitle: "Dictionary",
    icon: "?",
    category: "Dictionary",
    score: 700,
    actions: [{ title: "Look up online", type: "open", value: BASE + encodeURIComponent(word) }]
  }];
}

if (typeof module !== "undefined") {
  module.exports = { id: "dictionary", title: "Dictionary", query: query };
}
