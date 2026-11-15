# omarchy-runner

A KRunner-style command launcher for the Omarchy shell. `Alt+Space` opens a
centered, theme-following search box that fuzzy-matches across *runners*:
applications, calculations, web searches, files, windows, sessions, places,
and your own plugin commands. `Super+Space` stays the Omarchy menu.

Built as a QML `menu`-kind plugin inside `omarchy-shell`, so it reuses the
shell's own components (`qs.Ui` / `qs.Commons`) and follows the applied theme
instead of reimplementing it.

## Layout

```
manifest.json          plugin manifest (kind: menu)
Runner.qml             thin QML view — renders engine rows, routes keys
lib/                   the engine: pure JS, no dependencies, fully tested
  query.js             parse a raw query into {mode, text, keyword}
  fuzzy.js             subsequence scoring with word/prefix bonuses
  engine.js            ask every runner, score, merge, rank
  runners/             one module per result source (applications, calculator, …)
  sources/             parsers for external data (.desktop files, context JSON)
bin/omarchy-runner-context   gathers the context JSON the engine consumes
tools/                 vendored test harness (run_tests.sh, mutator.py, policy_check.py)
tests/                 unit / regression / integration / shell / js / e2e + mutation
```

## Design rule

All logic lives in `lib/*.js` as pure functions — no DOM, no Quickshell, no
subprocesses — so it is testable with `node:test` and mutation-testable with the
repo's own mutator. `Runner.qml` is a thin view; the boundary is the context
object the view passes in and the row list it renders back.

## Development

```bash
make check      # policy + unit + regression + js  (fast)
make test       # every kind, including mutation
```

## Install

```bash
bash install.sh
```

Installs the plugin into `~/.config/omarchy/plugins/Maximilian-Maag.runner/`,
enables it, and wires the `Alt+Space` keybinding.

To remove it again, reversing exactly what the install added (the plugin copy, the
`runner-bindings.lua` fragment, and the `require` block in `hyprland.lua`, leaving a file
that is not ours alone):

```bash
bash install.sh --uninstall
```
