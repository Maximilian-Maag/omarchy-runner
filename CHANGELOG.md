# Changelog

All notable changes to omarchy-runner are documented here.
The format follows Keep a Changelog; versions are `MAJOR.MINOR.PATCH`.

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
