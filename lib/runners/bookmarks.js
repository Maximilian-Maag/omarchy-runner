// runners/bookmarks.js — qutebrowser bookmarks and quickmarks.
//
// Entries arrive in `ctx.bookmarks` as `{ url, title }` (see
// lib/sources/qutebrowser.js). Opening one uses the system handler, so it lands
// in the default browser (qutebrowser). Pure; node + QML compatible.

function query(text, ctx) {
  var marks = (ctx && ctx.bookmarks) || [];
  var out = [];
  marks.forEach(function (b) {
    if (!b || !b.url) return;
    out.push({
      id: "bookmark:" + b.url,
      title: b.title || b.url,
      subtitle: b.url,
      icon: "B",
      category: "Bookmarks",
      matchText: (b.title || "") + " " + b.url,
      actions: [{ title: "Open", type: "open", value: b.url }]
    });
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { id: "bookmarks", title: "Bookmarks", query: query };
}
