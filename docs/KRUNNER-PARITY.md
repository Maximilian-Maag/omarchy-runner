# KRunner parity — the drop-in target

**Requirement (locked):** omarchy-runner is a *drop-in replacement for KRunner*. It must cover
KRunner's functionality; only the **design/shell is adapted to Omarchy** (it renders with `qs.Ui`,
follows the applied theme, and lives in the one Quickshell process — it does not try to look like
Plasma).

This supersedes DESIGN §3's "Out of scope" list: KDE-proprietary integrations are dropped only
where Omarchy has **no analogue at all**, and every such item is named explicitly below (§3), not
quietly omitted.

Source of the target: KDE UserBase "Plasma/Krunner" feature catalogue plus the built-in Plasma 6
runner set. Each KRunner feature is mapped to its Omarchy equivalent and our current state.

**Status (0.4.0):** batches **B1–B10 are implemented**, each with unit + regression + integration +
js/shell + mutation (≥0.80, in practice 1.00) + policy-as-code. The matrix below is kept as the
record of scope; the "no analogue" list in §3 is what remains deliberately out of scope, plus the
cross-repo items (a shared harness repo and theme module) still open in `PROPOSED-IMPROVEMENTS.md`.

## 1. Parity matrix

Legend — **Have** shipped · **Partial** exists but diverges/incomplete · **Gap** missing ·
**N/A** no Omarchy analogue. "Equiv" = the Omarchy backend we would use.

### Launchers & applications
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 1 | Launch applications (fuzzy) | **Have** | `.desktop` scan (`applications.js`) |
| 2 | Empty query → most-recently-used apps (down-arrow) | **Have** | frecency defaults (`applications.defaults`) |
| 3 | Terminate applications by name (SIGTERM/SIGKILL) | **Gap** | `pgrep`/`pkill` by name (kill by PID only, never `-f`) |
| 4 | Install a not-installed app (Software Center) | **Gap** | `omarchy pkg add` (biometric-gated → row, not auto) |

### Command line
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 5 | Run shell command | **Have** | `>` prefix for any shell line; 0.7.0 runs an exact `$PATH` name typed on its own (`command.js`), never a partial name and never shell syntax |
| 6 | Command result action: "run in terminal" | **Gap** | `uwsm-app -- xdg-terminal-exec -- sh -c …` |
| 7 | Command result action: "run as other user" | **N/A** | needs a password prompt; biometric policy forbids |
| 8 | Man page (`#cmd`, `man:/cmd`) | **Gap** | render `man` output / open `man:` in browser |

### Web
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 9 | Web search keywords | **Partial** | `g text` today; KRunner syntax is `gg:KDE` (`engine:query`) |
| 10 | Type a URL/domain → open in browser | **Partial** | web runner opens known forms only |
| 11 | Bookmarks | **Have** | qutebrowser `bookmarks/urls`, `quickmarks` |
| 12 | Browser history | **Gap** | qutebrowser `history.sqlite` (already a source in DESIGN) |
| 13 | Download a URL (KGet) | **N/A** | no KGet analogue |

### Files, locations, devices
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 14 | File search by name | **Have** | `fd` scoped to `$HOME` (KRunner uses the Baloo index) |
| 15 | Recent documents | **Gap** | XDG recent (`recently-used.xbel`) |
| 16 | Places / XDG dirs | **Have** | `places.js` |
| 17 | `file:`/`fish:`/`smb:` kioslaves, remote browse | **Partial/N-A** | `file:`+`~`/abs paths yes; remote = N/A |
| 18 | Devices: mount/unmount/open (udisks) | **Gap** | `udisksctl` (present) |
| 19 | Result actions: open containing folder, copy path | **Gap** | DESIGN item 10 (Tab actions exist, these don't) |

### Windows, desktops, sessions
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 20 | Window switcher (focus by title) | **Have** | `hyprctl clients` |
| 21 | Virtual desktop switch | **Gap** | Hyprland workspaces |
| 22 | Activities | **N/A** | Hyprland has no activities concept |
| 23 | Saved sessions (Konsole/Kate) | **Gap** | tmux sessions (`omarchy-tmux`); zellij absent |
| 24 | Switch / start a new X session | **N/A** | Wayland-only session |

### Power & session management
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 25 | Lock / logout / reboot / shutdown / suspend | **Have** | `sessions.js` |
| 26 | Hibernate | **Gap** | `systemctl hibernate` (guarded by support) |
| 27 | Screen brightness (`screen brightness 100`) | **Gap** | `brightnessctl` (present) |
| 28 | Switch user | **N/A** | single-seat session |

### Media
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 29 | Media keys: play/pause/next/prev/stop | **Gap** | `playerctl` (**missing** → add pkg, or drive mpv) |
| 30 | Volume up/down, mute | **Gap** | `wpctl`/`pactl`, or media service |
| 31 | Music library search/play (Amarok) | **N/A** | no library |

### Time & information
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 32 | `date` / `time` (+ time zone) | **Gap** | `date`, TZ database |
| 33 | Calendar events ("next events") | **Gap** | omarchy-calendar (installed) |
| 34 | Contacts (name → actions; email → compose) | **Gap** | omarchy-contacts vdir (installed) + Thunderbird |
| 35 | Dictionary | **Gap** | needs a word source (maybe skip) |
| 36 | Spell check (`spell word`) | **Gap** | `hunspell` (present) |
| 37 | Unicode characters (`#03b2` → β) | **Gap** | emoji/symbols overlay (`omarchy-symbols`) or direct |
| 38 | Environment variables (`=HOME`) | **Gap** | `env` |

### System
| # | KRunner feature | State | Omarchy equivalent / note |
|---|-----------------|-------|---------------------------|
| 39 | System settings modules (KCM) | **Gap** | Omarchy settings menu rows / `omarchy menu` |
| 40 | systemd units (start/stop/status) | **Gap** | `systemctl` |
| 41 | Calculator: arithmetic/scientific/combinatorics | **Have** | `qalc` (**missing** → built-in fallback) |
| 42 | Calculator: units + currency | **Partial** | needs `qalc`; fallback is arithmetic-only |
| 43 | Calculator: symbolic (integrate/diff/solve) | **Gap** | needs `qalc` |
| 44 | `= expr` calculator trigger (start or end) | **Gap** | our `=` currently means *command* — divergence |

### UX / interaction parity
| # | KRunner behaviour | State | Note |
|---|-------------------|-------|------|
| 45 | Tab/Ctrl+J, Shift+Tab/Ctrl+K move results | **Have** | Tab / Shift+Tab / Ctrl+J / Ctrl+K (`Runner.qml`) |
| 51 | Left click activates a result; hover shows what a click would hit | **Have** | 0.6.0: row `MouseArea` (hover + click), middle click runs the secondary action |
| 46 | Arrow keys move between a result's options | **Have** | 0.7.0: Up/Down step the options, Tab/Ctrl+J/K move the list; a single-action row falls back to the list (deliberate: otherwise the arrows are dead on almost every app) |
| 47 | Runner/category filter (`app:foo`, `win:foo`) | **Gap** | needs a `:` prefix in `query.js` |
| 48 | `?` full syntax help for every runner | **Partial** | tips row exists; not the full catalogue |
| 49 | Single-runner mode + pre-seeded shortcuts | **Gap** | optional |
| 50 | Config UI (toggle runners, position, style) | **N/A/N** | in-shell; could be a config file |

## 2. Deliberate divergences to resolve

**A. `=` overload.** KRunner's `=` is the calculator. We use `>` *and* `=` for command mode. Keep
`>` for commands (Omarchy-flavoured, matches the tips row) but make `=` the calculator, matching
KRunner — and detect a bare command by its first token being an executable.

**B. Web-search syntax.** KRunner uses `gg:KDE`. Keep `g text` as an alias but accept `engine:query`
so muscle memory transfers.

## 3. No-analogue items (explicitly dropped, not silently)

KDE Connect · Plasma Activities · KCM settings modules (replaced by Omarchy's own settings) ·
Konsole profiles (replaced by tmux sessions) · Plasma widgets-as-windows · Amarok library ·
KGet downloads · `fish:`/`smb:`/remote kioslaves · switch/new X session · "run as other user".

Everything else in §1 is in scope.

## 4. Verified batches

Each batch lands as a coherent commit with unit + regression + integration + js/shell + mutation
(≥0.80) + policy-as-code, no gaps — logic in `lib/*.js`, QML stays a thin view.

| Batch | Contents (matrix #) | Deps | Effort |
|-------|--------------------|------|--------|
| **B1 Query & UX spine** | `:` runner filter (47), Ctrl+J/K + Shift+Tab (45), full `?` help (48), `=`→calculator divergence fix (44, §2.A), `engine:query` web syntax (§2.B) | none | M |
| **B2 Power** | hibernate (26), brightness (27), power keywords | none | S |
| **B3 Time & text** | date/time+tz (32), unicode `#hex` (37), spell (36), env `=VAR` (38) | hunspell(present) | M |
| **B4 Media** | play/pause/next/prev/stop (29), volume/mute (30) | `playerctl` + `wpctl` | S–M |
| **B5 Desktops & sessions** | workspace switch (21), tmux sessions (23) | tmux(present) | M |
| **B6 Integrations** | contacts (34), calendar next-events (33), browser history (12), recent docs (15) | present | M–L |
| **B7 System** | systemd units (40), settings-menu rows (39), pkg install (4) | none | M |
| **B8 Actions & terminate** | run-in-terminal (6), open-containing-folder/copy-path (19), terminate apps (3), man (8) | none | S–M |
| **B9 Calculator depth** | units/currency/symbolic via `qalc` (42,43) + `omarchy pkg add libqalculate` | `qalc` (install, gated) | S (+dep) |
| **B10 Devices** | udisks mount/unmount/open (18), `file:` URI (17) | udisksctl(present) | S–M |

Order is by value/effort; B1 first (it changes the query contract every later batch builds on).
