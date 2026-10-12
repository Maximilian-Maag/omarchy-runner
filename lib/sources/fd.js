// sources/fd.js — build the fd invocation and parse its output.
//
// File search is the one runner that needs an external process, so the process
// side is kept here as two pure functions: the view builds an argv vector from
// them and feeds the stdout lines back through `ctx.fileHits`. That keeps the
// filesystem out of the engine and everything here unit-testable.
//
// fd is scoped to $HOME on purpose: a whole-filesystem search is slow and
// noisy, and the user's own files are what a launcher should find. Cache and
// dependency trees are excluded because a query like "youtube" otherwise
// returns hundreds of `.static` fixtures from `.cache/` and `site-packages/`
// (measured) and drowns the real hits.

var EXCLUDES = [
  "**/.git",
  "**/.cache",
  "**/node_modules",
  "**/site-packages",
  "**/__pycache__",
  "**/.venv",
  "**/.local/share/mise"
];

function buildArgs(text, home, max) {
  var t = String(text == null ? "" : text).trim();
  if (t.length < 2) return null;      // one character matches everything
  if (!home) return null;
  var args = [
    "fd",
    "--search-path", String(home),
    "--max-results", String(max || 50),
    "--hidden",
    "--type", "f",
    "--ignore-case"
  ];
  EXCLUDES.forEach(function (e) { args.push("--exclude", e); });
  args.push(t);
  return args;
}

function parseOutput(stdout) {
  var out = [];
  String(stdout == null ? "" : stdout).split("\n").forEach(function (line) {
    var p = line.trim();
    if (p) out.push(p);
  });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { buildArgs: buildArgs, parseOutput: parseOutput };
}
