// query.js — turn a raw input string into a structured query.
//
// Two modes, mirroring KRunner's "run a command" affordance:
//   ">" or "=" prefix  -> command mode; the rest runs in a shell
//   anything else       -> search mode; the text is matched by every runner
//
// Pure and dependency-free (node + QML, no require, no DOM).

function parse(raw) {
  var text = String(raw == null ? "" : raw);
  var leading = text.replace(/^\s+/, "");
  var head = leading.charAt(0);
  if (head === ">" || head === "=") {
    return { mode: "command", text: leading.slice(1).trim(), raw: text };
  }
  return { mode: "search", text: leading.trim(), raw: text };
}

if (typeof module !== "undefined") {
  module.exports = { parse: parse };
}
