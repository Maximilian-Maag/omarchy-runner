# omarchy-runner

A KRunner-style command launcher for the Omarchy shell. `Alt+Space` opens a
centered, theme-following search box that fuzzy-matches across *runners*:
applications, calculations, web searches, files, windows, sessions, places,
and your own plugin commands. `Super+Space` stays the Omarchy menu.

Built as a QML `menu`-kind plugin inside `omarchy-shell`, so it reuses the
shell's own components (`qs.Ui` / `qs.Commons`) and follows the applied theme
instead of reimplementing it.

| Field | Value |
|-------|-------|
| Plugin id | `maximilian-maag.runner` |
| Kind | `menu` — entry point `Runner.qml` |
| Licence | MIT |
| Requires | Omarchy with `omarchy-shell`, Hyprland (for the `Alt+Space` binding) |
| Optional | `libqalculate` (`qalc`) for units, currency and symbolic maths; a hunspell dictionary for `spell <word>` |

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
git clone https://github.com/Maximilian-Maag/omarchy-runner ~/Work/omarchy-runner
cd ~/Work/omarchy-runner
bash install.sh
```

`omarchy plugin add` alone is not enough for this plugin: the launcher needs its
`bin/` helpers on disk beside the QML and a keybinding in `hyprland.lua`, and the
plugin manager never runs an install script. Run `install.sh` after `omarchy
plugin add` (or after `git pull`) for the same reason.

`install.sh` keeps everything user-level — no root:

1. validates `manifest.json` with `omarchy plugin validate`;
2. moves an install that still carries the pre-listing id (`Maximilian-Maag.runner`)
   — the old copy leaves, and the id in `~/.config/omarchy/shell.json` is renamed,
   so the launcher keeps its place;
3. copies the runtime into `~/.config/omarchy/plugins/maximilian-maag.runner/`;
4. writes `~/.config/hypr/runner-bindings.lua` and requires it from `hyprland.lua`
   as a marked block, leaving the rest of the file byte-identical;
5. enables the plugin in the running shell (skip with `OMARCHY_RUNNER_SKIP_IPC=1`).

For units/currency maths and `spell <word>`, opt into the backend packages
(`omarchy pkg add` is biometric-gated, so it is never done implicitly):

```bash
OMARCHY_RUNNER_INSTALL_DEPS=1 bash install.sh
```

### Upgrade from `Maximilian-Maag.runner`

The marketplace requires lowercase community ids, so the id changed. Re-run
`install.sh` from the updated checkout rather than deleting anything by hand: it
removes the old plugin tree and renames the id in the shell state. The
`Alt+Space` binding keeps working because the fragment is rewritten on install.

## Remove

```bash
bash install.sh --uninstall
```

That reverses exactly what the install added — the plugin copy (under either id),
the `runner-bindings.lua` fragment, and the `require` block in `hyprland.lua` —
and leaves a file that is not ours alone.

## Licence

MIT — see [LICENSE](LICENSE).
