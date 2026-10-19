# omarchy-runner — design

A KRunner-style command launcher for the Omarchy shell. `ALT+SPACE` opens a
centered, theme-following search box that fuzzy-matches across *runners*
(applications, calculations, files, windows, sessions, web search, plugin
commands). `SUPER+SPACE` remains the Omarchy menu.

Plugin id: `Maximilian-Maag.runner`
Repo: `omarchy-runner`
Keybind: `ALT + SPACE` → `omarchy-shell shell toggle Maximilian-Maag.runner '{}'`

---

## 1. Platform facts (measured on this box, 2026-10-12)

These were verified, not assumed — the whole design rests on them.

- `omarchy-shell` is **one long-lived Quickshell instance**
  (`quickshell -n -p /usr/share/omarchy/shell`), started at login. The bar,
  every panel, the overlays (image picker, emoji, clipboard), the OSD, the
  lock screen and the menu all run **inside that one process** as QML plugins.
- The Omarchy menu is the first-party plugin `omarchy.menu` (kinds
  `menu` + `bar-widget`, `entryPoints.menu = menu/Menu.qml`), summoned by
  `omarchy-menu toggle` → `omarchy-shell shell toggle omarchy.menu '{"menu":"root"}'`.
- Plugin kinds the host understands: `bar-widget`, `panel`, `overlay`,
  `menu`, `service`, `bar`. Third-party plugins live in
  `~/.config/omarchy/plugins/<id>/` (a plain git checkout, no symlinks).
- The shell's own source dir (`$OMARCHY_PATH/shell`) is exposed to the shared
  QML engine as the module namespace **`qs`**: `import qs.Commons`
  (`Color`, `Style`, `Border`, `Util`) and `import qs.Ui` (`BorderSurface`,
  `TextField`, `Button`, `PopupCard`, `KeyboardPanel`, …).
- **A third-party plugin CAN import `qs.Ui` / `qs.Commons`.** Confirmed by
  the scaffold: a plugin at `~/.config/omarchy/plugins/Maximilian-Maag.runner/`
  rendered a centered card using `BorderSurface` with the applied theme's
  accent border and menu background. This is the linchpin — it means
  "match the menu style" is *reuse*, not reimplementation, and the launcher
  follows theme changes for free.
- The `menu` summon/toggle lifecycle works for a non-`omarchy.*` id:
  `rescanPlugins` → `enable` → `summon <id> '{}'` → rendered → `hide`.
- The menu's surface pattern (copy this): a fullscreen `PanelWindow` with
  `WlrLayershell.layer = Overlay`, `keyboardFocus = Exclusive`,
  `exclusionMode = Ignore`, a translucent scrim `Rectangle`, an outside-click
  `MouseArea`, and a centered `BorderSurface` card
  (`width = min(cardWidth, panel.width - Style.gapsOut*2)`, `y = centered`).
- Menu colour tokens: `Color.menu.{background,text,border,scrim,
  selectedBackground,selectedText}`; structure from `Style.font.*`,
  `Style.spacing.*`, `Style.space(px)`, `Style.cornerRadius`;
  borders via `Border.surfaceSpec("menu","border", …)`.
- Backends present: `fd`, `plocate`, `rg`, `jq`, `wl-paste`, `socat`. NOT
  present: `qalc`, `cliphist`. qutebrowser `history.sqlite` is live.
- `ALT+SPACE` is free (only `SUPER+ALT+SPACE` = Apps menu is bound).

## 2. Architecture

A `menu`-kind QML plugin. Two layers, deliberately split for testability:

```
Runner.qml            thin view: layer-shell surface, card, list, key handling
lib/*.js              ALL logic: descriptor parsing, fuzzy scoring, ranking,
                      one module per runner; each returns candidate rows
```

The QML only renders rows the JS produces and routes keys. Reasoning below
(§4) — this is what makes the standing test rule (unit + regression +
integration + e2e/mutation + policy-as-code, ≥0.80, no gaps) satisfiable
for a QML plugin: logic lives in `.js` and is tested with `node:test` +
the vendored mutator, exactly like the shell's own `MenuModel.js`.

A runner is a pure function:

```js
// lib/runners/applications.js
function query(text, ctx) -> [{ id, title, subtitle, icon, category,
                                score, actions: [{title, run}] }]
```

The aggregator (`lib/engine.js`) is pure: given a list of runner descriptors
and a query, it asks each, merges, de-dups, fuzzy-scores and sorts. Async
runners (files, web) are the exception — they are settled out-of-band and the
view re-renders on results, so typing never blocks.

## 3. Runner inventory (scope)

**Tier 1 — the core (ship first):**
- Applications — `.desktop` scan over XDG dirs + the host AppLibrary facade.
- Calculator + unit conversion — `qalc` (libqalculate) subprocess, with a
  pure-JS fallback evaluator for arithmetic so it degrades gracefully.
- Web search — keyword prefixes (`g`/`ddg`/`gh`/…) → default browser
  (qutebrowser); searchengines read from qutebrowser's config where present.
- Command runner — a `>`/`=` prefix runs a shell command detached.
- Windows — `hyprctl clients -j` → focus a window by title/class.
- Sessions — lock / logout / reboot / shutdown / suspend (omarchy + loginctl).
- Places — XDG dirs and `~` descendants; open in the file manager.

**Tier 2 — integrations (this box's advantage):**
- qutebrowser bookmarks + history (`history.sqlite`, quickmarks) → open URL.
- Files — `fd` limited to `$HOME` (decision), depth- and count-capped.
- Contacts — omarchy-contacts vdir / CardDAV.
- Calendar — omarchy-calendar / Thunderbird store, "next events".
- Plugin commands as runners — invert toggle, pdf-night, captcha,
  passkey-broker sites, nextcloud.

**Tier 3 — parity tail:**
- Per-result actions (KRunner's Tab): open, open containing folder, copy path,
  run in terminal.
- Currency conversion (network), environment variables, recent documents,
  dictionary, media control, clipboard history.

**Drop-in target:** the goal is full KRunner parity — see
[`KRUNNER-PARITY.md`](KRUNNER-PARITY.md) for the feature-by-feature matrix and the verified
batches. The list below is superseded: KDE-proprietary items are dropped only where Omarchy has
no analogue at all, and each such item is named there

## 4. Why logic-in-JS

- The standing rule requires unit + regression + integration + mutation and
  policy-as-code with ≥0.80 kill rate and no unmutated source. QML is not
  unit-testable in that harness; a `source_globs` that includes `.qml` would
  produce an un-mutatable gap.
- So: `.js` under `lib/` is the mutation target set (mutator already handles
  JS via node), the QML is a thin, `exempt`ed view with a stated reason.
- `Runner.qml` stays small enough that an e2e (summon in the live shell,
  screenshot, assert a row rendered) plus the JS unit/mutation tests cover it.

## 5. Repo layout

```
omarchy-runner/
  manifest.json
  Runner.qml
  lib/
    engine.js            pure aggregator (fuzzy score, merge, rank)
    query.js             parsed query -> {raw, prefix, rest, mode}
    runners/
      applications.js  calculator.js  web.js  command.js
      windows.js       sessions.js    places.js  files.js
      bookmarks.js     contacts.js    calendar.js  plugins.js
    sources/
      desktop.js         parse .desktop entries
      qutebrowser.js     read history.sqlite / quickmarks (via a helper CLI)
      hypr.js            wrap hyprctl clients -j (injected for tests)
  tools/                 vendored run_tests.sh + mutator.py + policy_check.py
  tests/                 unit / regression / integration (node:test + unittest)
  docs/DESIGN.md
  install.sh             keybind wiring + (future) qalc pkg
```

## 6. Decisions (locked)

1. Architecture: in-shell QML `menu` plugin — **yes** (de-risked, §1).
2. Scope: Tier 1 + the rest (Tier 2 integrations planned from the start).
3. Calculator: add libqalculate (`omarchy pkg add libqalculate`, biometric-gated).
4. File search: `fd`, limited to `$HOME`.
5. Name: `omarchy-runner` / `Maximilian-Maag.runner`.

## 7. Open / risks

- ~~Ranking quality~~ **addressed in 0.3.0**: per-runner weights, an exact-title bonus and a
  per-runner cap in `lib/engine.js`, plus frecency from what you activate. Still worth tuning by feel.
- ~~The per-result actions layer (Tab)~~ **shipped in 0.3.0** (`View.cycleIndex`, rows show the
  active action).
- Async runners must never block input; files/web are settled out-of-band. **0.3.0 adds a token
  guard** so a stale result cannot overwrite a newer query.
- `qalc` missing at runtime → calculator must fall back, not error. (Unchanged.)
- No `cliphist`: **0.3.0 routes Clipboard/Emoji to the first-party overlays**
  (`omarchy.clipboard`, `omarchy.emojis`) instead of duplicating them.
- Remaining: a shared harness repo (stop re-vendoring `tools/`) and a shared theme module across
  plugins — both cross-repo (see `PROPOSED-IMPROVEMENTS.md` items 15–16).
