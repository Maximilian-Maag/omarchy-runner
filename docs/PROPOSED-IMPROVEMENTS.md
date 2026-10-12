# omarchy-runner — proposed improvements

**Status (0.3.0): implemented 1–13 and 14 for the items below; 15–16 remain (they are cross-repo).**
Per item: 1 ✅ token guard · 2 ✅ `fd.shouldSearch` · 3 ✅ shallow-copy context · 4 ✅
`Desktop.execArgv` · 5 ✅ `Applications.defaults` · 6 ✅ frecency · 7 ✅ weights + exact bonus · 8 ✅
per-runner cap · 9 ✅ icons rendered · 10 ✅ Tab actions · 11 ✅ tips row · 12 ✅ clipboard/emoji rows
· 13 ✅ query→hits cache · 14 ✅ logic moved into tested `lib/*.js` (`lib/view.js`) · 15 ⏳ shared
harness repo · 16 ⏳ shared theme module.

Prioritised, evidence-based (file:line), so each item can be judged on its own. Ordering is by
value/effort, not by section.

Legend: **P0** bug / wrong output · **P1** feel & ranking (the thing that makes it KRunner) ·
**P2** feature · **P3** process / cross-repo.

---

## P0 — correctness

### 1. Stale async file results overwrite fresh ones  *(real bug)*
`Runner.qml:105` fires `fd` for a query; `Runner.qml:154` consumes whatever comes back. If the query
changes while `fd` is still running, the **old** result lands in `fileHits` and `rebuild()` renders
file rows for the *previous* query. The 250 ms debounce hides it on slow typing and shows it on fast
typing (wrong rows, flicker).
**Fix:** tag each run with the query text (a generation counter); in `onStreamFinished`, drop the
result unless its tag still equals `filterText`.

### 2. `fd` runs when the query isn't a file search
`onTextChanged` (`Runner.qml:204`) always calls `scheduleFileSearch()`, and `Fd.buildArgs`
(`lib/sources/fd.js:24`) only bails for `< 2` chars. So `>somecmd` and `g some search` still spawn
`fd` and inject file rows into a query that means something else. **Fix:** skip the file search when
`Query.parse(filterText).mode === "command"`, and when the first token is a known search keyword.
The *decision* belongs in a pure `fd.shouldSearch(query, searchengines)` so it is unit- and
mutation-covered (today it is untested QML logic).

### 3. `rebuild()` mutates the `context` property in place
`Runner.qml:87` does `var ctx = context; ctx.fileHits = fileHits` — writing a new field into the
bound `context` object on every rebuild (binding churn; `context` drifts from its declared shape at
`Runner.qml:40`). **Fix:** build a shallow copy (`ctx = Object.assign({}, context, {fileHits:
fileHits})`) so `context` stays the parsed blob and `fileHits` stays separate.

### 4. Launches go through a shell string
`Runner.qml:125` runs `Util.execDetached(a.value)` where `a.value` is the raw desktop `Exec`
(`lib/runners/applications.js:18`). A `.desktop` `Exec` with `%U`/quoting breaks, and it is a shell
parse of page-influenced-ish data. **Fix:** parse the `Exec` into argv (strip `%U %F %f %u …` field
codes) and use `Util.execArgv`; keep `execDetached` only for the explicit `>` command mode.

---

## P1 — feel & ranking (the KRunner gap DESIGN §7 names)

### 5. Empty query shows almost nothing
Only `places` and `sessions` define `defaults()` (grep), so opening the launcher gives a handful of
rows and no applications. KRunner opens on what you use. **Fix:** add frecency (#6) and an
`applications.defaults` (top-N most-used), plus a "recent files" default; aim for a useful list
before a single key is typed.

### 6. No frecency — the single biggest "feels like KRunner" win
Ranking is pure fuzzy score; the launcher never learns what you pick. **Fix:** record activation
counts (small JSON under `~/.local/state/omarchy-runner/usage.json`), and add a bounded bonus
(e.g. `+ log(uses)` scaled) inside the engine. Keep it a pure function (`frecency(uses, recency)`)
so it is testable and mutation-covered, with the file I/O in the view/context CLI.

### 7. No cross-runner weighting, so categories don't compete fairly
`engine.finish` (`lib/engine.js:85`) sorts purely by raw score. A fuzzy file hit can outrank an
**exact** application name. **Fix:** (a) add a per-runner `weight` (applications & command high,
files lower) applied to the score; (b) an exact-full-name bonus in `fuzzy.score`; (c) a stable
category tiebreak. This is the difference between "substring match" and KRunner.

### 8. One runner can flood the list
`fd` returns up to 50 (`Runner.qml:106`); the engine caps the **total** at 40 (`lib/engine.js:96`)
but nothing caps a per-runner share, so files can fill the view. **Fix:** keep only the top-N per
runner (≈8) before the merge, so the list stays mixed.

### 9. `icon` is collected and thrown away
Every runner sets `icon` (`applications.js:16`, `web.js`, `files.js:33`) but `Runner.qml` never
renders it — the field is dead and the launcher looks plainer than the menu it lives in. **Fix:**
render icons (theme-aware; `Image` for a path, a glyph fallback), or remove the field. Rendering is
the nicer answer and matches the shell's own look.

---

## P2 — features

### 10. Frecency/recents feed + "open containing folder" / "run in terminal" actions
Rows already carry `actions[]` but only `actions[0]` runs (`Runner.qml:122`). Implement Tab to cycle
a row's actions with a hint, and add the obvious second actions for file rows (open containing
folder, copy path, run in terminal). DESIGN Tier 3.

### 11. A help/tips row
No affordance for `>`/`=` or the search keywords. Add a row (on empty query, or on a leading `?`)
listing the prefixes read from the live `searchengines` — discovery without documentation.

### 12. Clipboard history — reuse, don't rebuild
No `cliphist` on this box (DESIGN §1). Rather than add a store, offer the first-party
`omarchy.clipboard` overlay through a runner row. Same for the emoji overlay.

### 13. Signals hot-path
`fd` re-runs per (debounced) keystroke. Add a tiny LRU of query→hits so backspace/typing repeats
don't re-hit the disk, and skip `fd` entirely once the engine already has strong non-file matches.

---

## P3 — process & cross-repo

### 14. Move the async/decision logic out of QML so it is covered
Items 1, 2 and 13 are QML-only logic today, and `Runner.qml` is mutation-`exempt` — so they are
**untested**. Every fix above should land as a pure `lib/*.js` function (with a target in
`tests/mutation.json`) plus a thin QML call, exactly as the rest of the repo already does. That is
what keeps the standing rule honest instead of exempting the part that just got more complex.

### 15. Stop re-vendoring the harness
`tools/{run_tests.sh,mutator.py,policy_check.py}` are a copy of the canonical set (they drift; the
`policy_check v3 <hash>` stamp differs between repos). Extract a shared `omarchy-plugin-tools` repo
and vendor it by reference, or add a CI check that the vendored copies match the source-of-truth
hash.

### 16. Shared theme resolution across plugins
`config/themes.py` (qutebrowser) is copied in spirit by the other plugins' theme handling. A shared
`omarchy-theme` module (reads `~/.local/state/omarchy/current/theme/colors.toml`) would remove the
duplication and the "hardcoded palette" risk the repo already fought once.

---

## Suggested first slice (small, high-value, all testable)

Items **1, 2, 3, 6, 7, 8** — they are all pure-JS-able, they fix a real bug and the three things
that most affect how it *feels* (empty state, ranking, frecency), and each can carry its own unit +
mutation coverage under the existing harness. #5 and #9 follow naturally once #6 exists.
