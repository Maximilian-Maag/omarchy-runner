// runners/recent.js — recently-used documents as openable rows.
//
// Items come from ctx.recent (parsed from recent-used.xbel). Pure; node + QML
// compatible.

function query(text, ctx) {
  var items = (ctx && ctx.recent) || [];
  var out = [];
  items.forEach(function (r) {
    if (!r || !r.path) return;
    var title = r.title || r.path;
    out.push({
      id: "recent:" + r.path,
      title: title,
      subtitle: r.path,
      icon: "R",
      category: "Recent",
      matchText: "recent document file " + title + " " + r.path,
      actions: [{ title: "Open", type: "open", value: r.path }]
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "recent", title: "Recent", query: query };
}
