// runners/places.js — open a folder (XDG dirs and other places).
//
// Places come from the context as `{ label, path }`. Pure; node + QML
// compatible.

function query(text, ctx) {
  var places = (ctx && ctx.places) || [];
  var out = [];
  places.forEach(function (p) {
    if (!p || !p.path) return;
    out.push({
      id: "place:" + p.path,
      title: p.label || p.path,
      subtitle: p.path,
      icon: "/",
      category: "Places",
      matchText: (p.label || "") + " " + p.path,
      actions: [{ title: "Open", type: "open", value: p.path }]
    });
  });
  return out;
}

function defaults(ctx) {
  return query("", ctx);
}

if (typeof module !== "undefined") {
  module.exports = { id: "places", title: "Places", query: query, defaults: defaults };
}
