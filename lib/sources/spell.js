// sources/spell.js — the "spell <word>" source: decide, invoke, parse.
//
// Mirrors sources/fd.js: the view runs the helper asynchronously and feeds the
// parsed suggestions back through ctx.spellHits, so all the decisions live here
// and are unit/mutation covered. Pure; node + QML compatible.

var PREFIX = /^spell\s+(\S.*)$/i;

// shouldSearch(query) -> true only for a search-mode "spell <word>" query.
function shouldSearch(query) {
  if (!query || query.mode !== "search") return false;
  return PREFIX.test(String(query.text == null ? "" : query.text).trim());
}

// word(text) -> the word after "spell ", or "".
function word(text) {
  var m = PREFIX.exec(String(text == null ? "" : text).trim());
  return m ? m[1].trim() : "";
}

// buildArgs(word, pluginDir) -> the helper argv, or null when there is no word.
function buildArgs(w, pluginDir) {
  if (!w) return null;
  return ["node", String(pluginDir || "") + "bin/omarchy-runner-spell", w];
}

// accepts(token, current) -> whether an async result is still for the live query.
function accepts(token, current) {
  return token === current;
}

// parseOutput(text) -> the suggestions (a JSON array of strings).
function parseOutput(text) {
  var data = null;
  try { data = JSON.parse(String(text == null ? "" : text)); } catch (e) { data = null; }
  if (!Array.isArray(data)) return [];
  return data.filter(function (x) { return typeof x === "string"; });
}

if (typeof module !== "undefined") {
  module.exports = {
    shouldSearch: shouldSearch, word: word,
    buildArgs: buildArgs, accepts: accepts, parseOutput: parseOutput
  };
}
