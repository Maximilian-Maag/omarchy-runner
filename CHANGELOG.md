# Changelog

All notable changes to omarchy-runner are documented here.
The format follows Keep a Changelog; versions are `MAJOR.MINOR.PATCH`.

## [0.7.0] — run a command, and KRunner's key map

### Added
- **A command typed on its own runs.** KRunner runs shell commands "including starting
  binaries" without a prefix; `htop` now yields a `Run htop` row (with `Run in terminal`
  as its second action) as well as the fuzzy application matches. The row appears only
  for an exact `$PATH` name — a partial name or anything containing shell syntax
  (`; | > $ \` ( )`) is left to the explicit `>` mode, so a stray `;` typed while
  searching can never execute. New `command` runner (`lib/runners/command.js`), fed by
  the `$PATH` scan the context CLI now ships as `executables`.

### Changed
- **Key map matches KRunner's.** Tab / Shift+Tab / Ctrl+J / Ctrl+K move between results;
  the arrow keys step the selected result's options. Because a row with a single action
  has nothing to step through, the arrows fall back to moving the list there
  (`View.arrowTarget`) instead of dead-ending on almost every application row.
  Left / Right still cycle actions as an alias.

## [0.6.1]

### Fixed
- **Reopening kept the last query.** `open()` reset `filterText` but not the `TextField`
  itself, which owns the visible input and is what emits `onTextChanged`: the launcher
  reopened with the previous session's text in the box and the first keystroke appended
  to it. The same omission meant `initialQuery` never appeared in the box at all. Both
  now come from one value (`initial`), so a reopen starts empty unless the caller seeds
  a query.

## [0.6.0] — the surface behaves like KRunner

The engine answered like KRunner; the surface it drew did not. This release is about
what the launcher looks and feels like to use, not what it knows.

### Added
- **Real icons.** Application, place and file rows carried the `.desktop` `Icon=`
  *name* ("firefox", "text-x-generic"), which the view tried to draw as a file and
  rendered as a blank box, falling back to a single letter. Names are now resolved
  through the shell's own `appLibrary.iconSource()` — the same lookup the Omarchy menu
  uses — so an application looks identical in both surfaces.
- **Pointer support.** Rows highlight under the pointer and activate on a left click
  (KRunner's primary interaction, previously missing entirely: the list could be seen
  but not clicked). A middle click runs a row's secondary action directly (copy path,
  run in terminal) without arming it first.
- **Down on an empty query shows the defaults** the engine already computed — your
  most-used applications, places and the syntax tips — exactly as KRunner reveals
  recent entities there, instead of leaving a dead list under the input line.

### Fixed
- The keyboard selection no longer walks below the fold: `View.ensureVisible()` scrolls
  the list so the highlighted row stays in view (`rowStride` = row height + list spacing).
- The status line says "Searching…" while an async source (fd, hunspell, qalc) is still
  answering, instead of claiming "No matches" and then contradicting itself.
- File and place rows no longer draw `file:///` (the root directory) as their icon.

### Changed
- `iconKind()` now distinguishes three cases — `image` (a path/URL), `name` (a
  freedesktop icon name for the shell to resolve) and `glyph` (a printable character) —
  instead of treating every non-path as a letter.

## [0.5.0] — configurability and dictionary

### Added
- **Config file.** `~/.config/omarchy-runner/config.json` (see [`docs/CONFIG.md`](docs/CONFIG.md))
  sets the result count, per-runner cap, surface position, disabled runners and per-runner weights.
  Every field is optional and validated by `lib/config.js`, so a bad file falls back to the defaults
  and can never break the launcher.
- **Dictionary.** `define <word>` (`definition` / `dictionary` / `dict` also work) looks the word up.
  This box ships no local dictionary data (no wordnet/dict/sdcv), so the lookup is online; the help
  catalogue now also lists `define`, `kill`, `man` and `install`.
- **Deps installer.** `OMARCHY_RUNNER_INSTALL_DEPS=1 bash install.sh` now also installs a hunspell
  dictionary (when none is present), so `spell` works alongside qalc for units/currency.
  Installed on this box: `qalc` (libqalculate) and `hunspell-en_us`. Note qalc converts with `to`,
  not `in` — `= 5 gal to L`, since `in` is the inch unit (`= 5 gallon in liter` returns nonsense).

## [0.4.0] — KRunner drop-in parity

Working towards a drop-in replacement for KRunner: cover its functionality, adapt only the
look/shell to Omarchy. See [`docs/KRUNNER-PARITY.md`](docs/KRUNNER-PARITY.md).

### Added
- **Query & UX spine.** A runner filter — `app:`, `win:`, `file:`, `web:`, `place:`, `session:`,
  `bookmark:`, `plugin:`, `help:` (and aliases) — restricts a search to one source (`lib/query.js`,
  `lib/engine.js`). `?` now lists the full syntax catalogue, not just the tips.
- **Keyboard parity.** Tab / Shift+Tab and Ctrl+J / Ctrl+K move between results (as in KRunner);
  Left / Right cycle the selected row's actions.
- **Web search** accepts the KRunner `keyword:query` form (`g:KDE`) as well as `g KDE`.
- **Power.** Hibernate joins the session list, and `brightness 40` / `brightness up|down` sets or
  steps the screen brightness via `brightnessctl` (`lib/runners/sessions.js`).
- **Time, text & environment.** New runners: `date` / `time` / `time UTC` (`datetime.js`), unicode
  `#03b2` → β (`unicode.js`), `spell <word>` suggestions via hunspell (`sources/spell.js`,
  `runners/spell.js`, `bin/omarchy-runner-spell`), and `=HOME` environment lookup (`env.js`). The
  context CLI now carries `env`.
- **Media.** Play/pause, next/previous track and volume up/down/mute, driven by Omarchy's own
  `omarchy-shell media` and `omarchy-audio-output-volume` (which raises the OSD) rather than
  playerctl, which is absent (`lib/runners/media.js`).
- **Workspaces & sessions.** `lib/runners/workspaces.js` switches Hyprland workspaces (including
  next/previous) using this compositor's Lua dispatch; `lib/runners/tmux.js` attaches to a tmux
  session or starts a new terminal session. The context CLI now carries `workspaces` and `tmux`.
- **Integrations.** Contacts (`runners/contacts.js`), browser history (`runners/history.js`,
  qutebrowser's History table via sqlite3), recent documents (`runners/recent.js`,
  recently-used.xbel) and upcoming calendar events (`runners/calendar.js`, via `omarchy-calendar
  list`), with parsers in `lib/sources/{vcard,xbel,calendar}.js`.
- **System.** `runners/systemd.js` starts/stops/restarts user units (context carries `units`);
  `runners/settings.js` surfaces Omarchy menu routes read live from omarchy-menu.jsonc
  (`lib/sources/menu.js`); `runners/packages.js` turns `install <pkg>` into a gated
  `omarchy pkg add` row.
- **Actions & terminate.** File rows gain open-containing-folder and copy-path; command rows gain
  run-in-terminal; `runners/kill.js` closes or force-quits an app by name (via `pkill` by name,
  never `-f`); `runners/man.js` opens `man <cmd>` / `#cmd` pages.
- **Calculator depth.** Inputs beyond plain arithmetic (units, currency, functions, symbolic) are
  answered by qalc through `bin/omarchy-runner-qalc` (async, token-guarded), falling back to the
  in-process arithmetic when qalc is absent. Install libqalculate to enable it
  (`OMARCHY_RUNNER_INSTALL_DEPS=1 bash install.sh`).
- **Devices.** `runners/devices.js` mounts/unmounts/opens block devices via `udisksctl`
  (context carries `devices`, from `lsblk -J` → `lib/sources/lsblk.js`); `Places` now opens a typed
  absolute path, `~/…` path or `file:` URI.

### Changed
- **`=` is now the calculator** (KRunner convention); `>` remains the shell-command prefix.
- **The surface is a single input line.** Like KRunner, the launcher opens as just the input line
  and blends the result list in as you type — it grows downward, capped so it cannot run off the
  screen; the old always-on empty-query list is gone.

## [0.3.1]

### Fixed
- **Frecency's recorder is actually installed.** `install.sh` copied only
  `bin/omarchy-runner-context`, so on a fresh install the view's call to
  `bin/omarchy-runner-record` (Runner.qml) pointed at a file that was never
  copied and no activation was ever recorded. The installer now copies every
  `bin/*` helper and restores the executable bit, and the install shell test
  asserts every `bin/` path referenced by `Runner.qml` is present and executable
  (a negative control fails against the 0.3.0 installer).

## [0.3.0]

### Added
- **Frecency.** The launcher records what you activate (`bin/omarchy-runner-record`) and lifts
  frequently-used rows (`lib/frecency.js`); the empty-query screen now shows your most-used
  applications (`Applications.defaults`) instead of almost nothing, and the context CLI carries the
  store.
- **Ranking.** The engine gained a per-runner weight map, an exact-title bonus, and a per-runner cap
  (so one source cannot flood the list); `perRunnerCap`/`weights`/`frecency` are all opt-in, so the
  existing contract is unchanged.
- **A tips row** (`lib/runners/help.js`): the `>` command affordance and the live web-search
  keywords, on an empty query or after a leading `?`.
- **Tab cycles a row's actions** (the active one is shown in the row), and the first-party
  `omarchy.clipboard` / `omarchy.emojis` overlays are launcher rows.
- A bounded query->hits cache, and the view's own decisions are now tested (`lib/view.js`:
  `cycleIndex`, `iconKind`, `remember`).

### Fixed
- **Stale async file results** no longer overwrite a newer query's list — each run is tagged and
  only the current tag is accepted.
- **`fd` is skipped** in command mode and for a web-search-keyword query, instead of searching the
  disk for `>cmd` / `g text`.
- `rebuild()` no longer mutates the bound `context` property in place.
- **Launching an application** execs the desktop `Exec` directly (`Desktop.execArgv`) rather than
  handing the whole line to a shell.
- **Icons are rendered** (a path becomes an image, an icon name a glyph) instead of being collected
  and dropped.
- A runner that throws can be reported through the engine's `onError` instead of failing silently.

## [0.2.0]

### Added
- File search: `fd` scoped to `$HOME`, with the cache and dependency trees
  (`.cache`, `site-packages`, `node_modules`, …) excluded — a query like
  "youtube" otherwise returned hundreds of fixtures from those trees.
- Bookmarks: qutebrowser's `bookmarks/urls` and `quickmarks` files, parsed by
  `lib/sources/qutebrowser.js` and opened through the default browser.
- Plugin commands: the machine's own CLIs (invert, PDF night mode, the passkey
  broker, restart-shell) as launcher rows.
- The context CLI now emits bookmarks; the view runs `fd` debounced and feeds
  the hits to the engine through `ctx.fileHits`.

### Fixed
- The integration test read the *real* qutebrowser bookmarks because the agent
  shell exports `XDG_CONFIG_HOME`; it now isolates `XDG_CONFIG_HOME` /
  `XDG_DATA_HOME` into the temp tree.

## [0.1.0]

### Added
- The runner engine: a pure-JS, dependency-free core (`lib/`) that parses a
  query, asks each registered runner, fuzzy-scores and ranks the candidates.
- Tier 1 runners: applications (`.desktop`), calculator + unit conversion
  (`qalc` with a pure-JS fallback), web search keywords, places, sessions
  (lock/logout/reboot/shutdown/suspend), window switching, and a `>`/`=`
  command runner.
- A thin QML `menu`-kind view (`Runner.qml`) that renders the engine's rows in
  the Omarchy shell, reusing `qs.Ui` / `qs.Commons` so it follows the applied
  theme and matches the Omarchy menu.
- The full harness: unit / regression / integration / shell / js / e2e test
  kinds, mutation testing, and policy as code.
