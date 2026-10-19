// runners/history.js — browser history (qutebrowser) as openable rows.
//
// Items come from ctx.history (parsed from qutebrowser's History table).
// Pure; node + QML compatible.

function query(text, ctx) {
  var items = (ctx && ctx.history) || [];
  var out = [];
  items.forEach(function (h) {
    if (!h || !h.url) return;
    var title = h.title || h.url;
    out.push({
      id: "history:" + h.url,
      title: title,
      subtitle: h.url,
      icon: "H",
      category: "History",
      matchText: "history " + title + " " + h.url,
      actions: [{ title: "Open", type: "open", value: h.url }]
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "history", title: "History", query: query };
}
