// runners/web.js — web-search keywords and bare URLs/domains.
//
// Search engines come from the context (`{ keyword: "https://…/search?q={}" }`),
// so they follow the user's own configuration rather than a hardcoded list.
// Pure; node + QML compatible.

function looksLikeUrl(text) {
  var s = String(text == null ? "" : text).trim();
  if (/\s/.test(s)) return false;
  if (/^https?:\/\//i.test(s)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s);
}

function normalizeUrl(text) {
  var s = String(text == null ? "" : text).trim();
  return /^https?:\/\//i.test(s) ? s : "https://" + s;
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

// Split an input into (keyword, rest) for both the "keyword rest" and the
// KRunner "keyword:rest" forms. A URL scheme ("https://…") also parses as
// keyword:rest, but a scheme is never a known search keyword, so it is ignored.
function splitKeyword(s) {
  var m = /^([A-Za-z][A-Za-z0-9_-]*):(.*)$/.exec(s);
  if (m) return { keyword: m[1], rest: m[2].trim() };
  var parts = s.split(/\s+/);
  return { keyword: parts[0], rest: parts.slice(1).join(" ") };
}

function query(text, ctx) {
  var se = (ctx && ctx.searchengines) || {};
  var out = [];
  var s = String(text == null ? "" : text).trim();
  var kw = splitKeyword(s);
  var keyword = kw.keyword;
  var rest = kw.rest;

  if (rest.length > 0 && hasOwn(se, keyword)) {
    out.push({
      id: "web:" + keyword + ":" + rest,
      title: rest,
      subtitle: "Search " + keyword,
      icon: "W",
      category: "Web",
      score: 850,
      actions: [{
        title: "Open in browser",
        type: "open",
        value: String(se[keyword]).replace("{}", encodeURIComponent(rest))
      }]
    });
  }

  if (looksLikeUrl(s)) {
    var url = normalizeUrl(s);
    out.push({
      id: "url:" + url,
      title: s,
      subtitle: "Open URL",
      icon: "U",
      category: "Web",
      score: 880,
      actions: [{ title: "Open", type: "open", value: url }]
    });
  }

  return out;
}

if (typeof module !== "undefined") {
  module.exports = {
    id: "web",
    title: "Web",
    query: query,
    looksLikeUrl: looksLikeUrl,
    normalizeUrl: normalizeUrl,
    splitKeyword: splitKeyword
  };
}
