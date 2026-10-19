// runners/unicode.js — "#03b2" -> the character β.
//
// KRunner lets you type the hexadecimal code point of a character. Pure; node +
// QML compatible. Invalid code points (including the surrogate range) yield
// nothing rather than a broken glyph.

function toHex(cp) {
  var hex = cp.toString(16).toUpperCase();
  while (hex.length < 4) hex = "0" + hex;
  return hex;
}

function query(text) {
  var s = String(text == null ? "" : text).trim();
  var m = /^#([0-9a-fA-F]{1,6})$/.exec(s);
  if (!m) return [];
  var cp = parseInt(m[1], 16);
  if (cp <= 0 || cp > 0x10FFFF) return [];
  if (cp >= 0xD800 && cp <= 0xDFFF) return [];     // lone surrogate: not a character
  var hex = toHex(cp);
  var ch = String.fromCodePoint(cp);
  return [{
    id: "unicode:" + hex,
    title: ch,
    subtitle: "U+" + hex,
    icon: "#",
    category: "Unicode",
    score: 700,
    actions: [{ title: "Copy character", type: "copy", value: ch }]
  }];
}

if (typeof module !== "undefined") {
  module.exports = { id: "unicode", title: "Unicode", query: query, toHex: toHex };
}
