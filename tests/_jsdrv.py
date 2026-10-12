"""Drive the JavaScript engine from Python for the unit/integration kinds.

A thin bridge: it runs node with a small program that loads the real lib/*.js
and lib/runners/*.js and prints the engine's rows as JSON. Nothing is mocked —
this exercises the shipped engine, so the Python kinds cover the same code the
`js` kind does, from the harness's side.
"""
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent

_SCRIPT = r"""
const fs = require("fs"), path = require("path");
const root = process.argv[1];
const Engine = require(path.join(root, "lib/engine.js"));
const Query = require(path.join(root, "lib/query.js"));
const Fuzzy = require(path.join(root, "lib/fuzzy.js"));
const dir = path.join(root, "lib/runners");
const runners = fs.readdirSync(dir).filter(f => f.endsWith(".js")).sort()
  .map(f => require(path.join(dir, f)));
const rows = Engine.run({
  query: Query.parse(process.argv[2]),
  fuzzy: Fuzzy,
  runners: runners,
  ctx: JSON.parse(process.argv[3]),
  max: parseInt(process.argv[4], 10)
});
process.stdout.write(JSON.stringify(rows));
"""


def engine(query, ctx=None, max_results=40):
    """Return the engine's rows for `query` against `ctx` (a dict)."""
    proc = subprocess.run(
        ["node", "-e", _SCRIPT, str(ROOT), query, json.dumps(ctx or {}), str(max_results)],
        capture_output=True, text=True, check=True)
    return json.loads(proc.stdout)


def run_cli(env_overrides, timeout=30):
    """Run bin/omarchy-runner-context with a controlled environment."""
    import os
    env = dict(os.environ)
    env.update(env_overrides)
    proc = subprocess.run(["node", str(ROOT / "bin" / "omarchy-runner-context")],
                          capture_output=True, text=True, check=True, env=env, timeout=timeout)
    return json.loads(proc.stdout)
