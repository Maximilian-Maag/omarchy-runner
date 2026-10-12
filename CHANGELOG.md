# Changelog

All notable changes to omarchy-runner are documented here.
The format follows Keep a Changelog; versions are `MAJOR.MINOR.PATCH`.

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
