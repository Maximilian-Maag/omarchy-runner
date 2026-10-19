// runners/env.js — "=HOME" shows the value of an environment variable.
//
// KRunner's "=" environment runner. The engine's query parser consumes the "="
// and puts this runner in calculator mode, so the text it receives is already
// the bare variable name; the engine also keeps this runner out of plain search,
// so a bare word never shows an environment value by accident. Pure; node + QML
// compatible. The variables come from ctx.env.

function query(text, ctx) {
  var name = String(text == null ? "" : text).trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return [];
  var env = (ctx && ctx.env) || {};
  if (!Object.prototype.hasOwnProperty.call(env, name)) return [];
  var value = String(env[name]);
  return [{
    id: "env:" + name,
    title: value,
    subtitle: name,
    icon: "E",
    category: "Environment",
    score: 700,
    actions: [{ title: "Copy value", type: "copy", value: value }]
  }];
}

if (typeof module !== "undefined") {
  module.exports = { id: "env", title: "Environment", query: query };
}
