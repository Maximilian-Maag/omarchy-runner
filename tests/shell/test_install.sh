#!/bin/bash
# Shell: install.sh against a throwaway XDG tree, and the --uninstall round trip.
#
# The two things that matter here, and that a re-worded `rm` can quietly break:
#   * an install -> uninstall cycle leaves the user's own hyprland.lua byte-identical
#     (sha256) — the require line is added as a block (blank line, marker, line), so
#     the whole block must come back out, or every cycle stacks another marker; and
#   * a file that is not ours is left alone on the way out (the bindings fragment, the
#     plugin tree, a hand-added require line above the user's own).
# Never touches the real session: XDG_CONFIG_HOME and HOME point at a temp tree.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

export XDG_CONFIG_HOME="$TMP/config"
export HOME="$TMP/home"
export OMARCHY_RUNNER_SKIP_IPC=1
mkdir -p "$HOME" "$XDG_CONFIG_HOME/hypr"

fail=0
ok()  { printf '  PASS %s\n' "$1"; }
bad() { printf '  FAIL %s\n' "$1"; fail=1; }
check() {  # check <name> <expected> <actual>
  if [ "$2" = "$3" ]; then ok "$1"; else bad "$1 (want [$2] got [$3])"; fi
}
check_gone() {  # check_gone <name> <path>
  if [ -e "$2" ]; then bad "$1 ($2 still exists)"; else ok "$1"; fi
}
check_alive() {  # check_alive <name> <path>
  if [ -e "$2" ]; then ok "$1"; else bad "$1 ($2 was removed)"; fi
}

DEST="$XDG_CONFIG_HOME/omarchy/plugins/maximilian-maag.runner"
BIND="$XDG_CONFIG_HOME/hypr/runner-bindings.lua"
MAIN="$XDG_CONFIG_HOME/hypr/hyprland.lua"
run() { bash "$ROOT/install.sh" "$@"; }

# The user's own config, and a foreign file that must survive everything below.
printf -- '-- my own hyprland.lua\nhl.monitor({ output = "eDP-1" })\n' > "$MAIN"
main_before="$(sha256sum "$MAIN" | cut -d' ' -f1)"
printf 'a file of my own\n' > "$TMP/keepme"

printf '=== install.sh (throwaway XDG) ===\n'
if ! run >"$TMP/out.log" 2>&1; then
  echo "  FAIL install.sh exited non-zero"; cat "$TMP/out.log"; exit 1
fi

test -f "$DEST/manifest.json"          && ok 'manifest copied'            || { bad 'manifest'; }
test -f "$DEST/Runner.qml"             && ok 'Runner.qml copied'          || { bad 'Runner.qml'; }
test -f "$DEST/lib/engine.js"          && ok 'lib/engine.js copied'       || { bad 'lib/engine.js'; }
test -f "$DEST/lib/runners/web.js"     && ok 'lib/runners copied'         || { bad 'lib/runners'; }
test -x "$DEST/bin/omarchy-runner-context" && ok 'context CLI executable' || { bad 'context CLI'; }
test -x "$DEST/bin/omarchy-runner-record"  && ok 'record CLI executable'  || { bad 'record CLI (frecency recorder missing from install)'; }

# Every bin/<name> the shipped sources shell out to must be installed and
# executable — so a new helper added to the repo cannot be silently dropped.
missing=0
for name in $(grep -rhoE 'bin/[A-Za-z0-9._-]+' "$ROOT/Runner.qml" "$ROOT/lib" | sed 's#bin/##' | sort -u); do
  if [ ! -x "$DEST/bin/$name" ]; then echo "  FAIL sources reference bin/$name but it is missing/not executable"; missing=1; fi
done
if [ "$missing" -eq 0 ]; then ok 'every bin/ path referenced by the sources is installed'; else fail=1; fi

if grep -q 'ALT + SPACE' "$BIND" && grep -q 'maximilian-maag.runner' "$BIND"; then
  ok 'keybinding fragment'
else
  bad 'keybinding fragment'
fi

# The plugin manager rejects symlinks inside a plugin — the copy must be real files.
if find "$DEST" -type l | grep -q .; then bad 'symlink inside plugin dir'
else ok 'no symlinks in plugin dir'; fi

# Re-running does not stack a second require block (an install is also an update).
run >/dev/null 2>&1
check 'installing twice adds the require line exactly once' '1' \
  "$(grep -c 'require("hypr.runner-bindings")' "$MAIN" | tr -d ' ')"

printf '=== install.sh --uninstall ===\n'
out="$(run --uninstall 2>&1)"; code=$?
check 'uninstalling succeeds' '0' "$code"
check_gone 'the plugin tree copy is gone' "$DEST"
check_gone 'the bindings fragment is gone' "$BIND"
check 'no runner marker is left behind to stack up' '0' \
  "$(grep -c -- '-- omarchy-runner' "$MAIN" | tr -d ' ')"
check "the user's own config survived the edit" "$main_before" \
  "$(sha256sum "$MAIN" | cut -d' ' -f1)"
check_alive 'and the foreign file was never touched' "$TMP/keepme"
if printf '%s' "$out" | grep -q 'took the require line back out'; then ok 'it reports the require-line removal'; else bad 'it reports the require-line removal'; fi

# Uninstalling when nothing is installed is not an error.
out="$(run --uninstall 2>&1)"; code=$?
check 'uninstalling nothing succeeds' '0' "$code"

# A bindings fragment that is not ours (no marker on the first line) is left alone.
printf 'something else entirely\n' > "$BIND"
out="$(run --uninstall 2>&1)"
check_alive 'a foreign bindings fragment survives' "$BIND"
if printf '%s' "$out" | grep -q 'is not ours'; then ok 'and the refusal is reported'; else bad 'and the refusal is reported'; fi
rm -f "$BIND"

# A plugin tree whose manifest is not ours is not deleted either.
mkdir -p "$DEST"
printf '{ "id": "Somebody.else" }\n' > "$DEST/manifest.json"
out="$(run --uninstall 2>&1)"
check_alive 'a plugin tree that is not ours survives' "$DEST/manifest.json"
rm -rf "$DEST"

# ── the round trip ───────────────────────────────────────────────────────────
# A full install/uninstall cycle leaves hyprland.lua exactly as it was. Twice, so a
# removal that only works on the first pass (or leaves a marker behind) is caught.
printf -- '-- my own hyprland.lua\nhl.monitor({ output = "eDP-1" })\n' > "$MAIN"
main_before="$(sha256sum "$MAIN" | cut -d' ' -f1)"
run >/dev/null 2>&1; run --uninstall >/dev/null 2>&1
check 'a round trip leaves hyprland.lua byte-identical' "$main_before" \
  "$(sha256sum "$MAIN" | cut -d' ' -f1)"
run >/dev/null 2>&1; run --uninstall >/dev/null 2>&1
check 'a second round trip leaves it byte-identical again' "$main_before" \
  "$(sha256sum "$MAIN" | cut -d' ' -f1)"

# A require line with no marker above it (added by hand, or by an older version):
# only that line goes — the check must not become "drop whatever line is above it".
printf -- '-- my own hyprland.lua\nrequire("hypr.runner-bindings")\n' > "$MAIN"
run --uninstall >/dev/null 2>&1
check 'a hand-added require line is removed without touching the line above it' \
  '-- my own hyprland.lua' "$(cat "$MAIN")"

# A marker with no blank line before it must not eat the user's own line above it.
printf -- '-- my own hyprland.lua\n-- omarchy-runner\nrequire("hypr.runner-bindings")\n' > "$MAIN"
run --uninstall >/dev/null 2>&1
check "a marker with no blank line before it does not eat the user's own line" \
  '-- my own hyprland.lua' "$(cat "$MAIN")"

# A config whose only line is ours is emptied, not left holding the line.
printf 'require("hypr.runner-bindings")\n' > "$MAIN"
out="$(run --uninstall 2>&1)"; code=$?
check 'a config holding only our line is cleaned up too' '0' "$code"
check 'and the line is gone from it' '0' "$(grep -c 'runner-bindings' "$MAIN" | tr -d ' ')"

# A config without our line is not rewritten at all.
printf -- '-- a config without our line\n' > "$MAIN"
before="$(sha256sum "$MAIN" | cut -d' ' -f1)"
out="$(run --uninstall 2>&1)"
check 'a config without our line is left byte-identical' "$before" \
  "$(sha256sum "$MAIN" | cut -d' ' -f1)"
if printf '%s' "$out" | grep -q 'took the require line'; then bad 'nothing is claimed about removing a line that was not there'; else ok 'nothing is claimed about removing a line that was not there'; fi

# ── the rename ───────────────────────────────────────────────────────────────
# The plugin shipped as `Maximilian-Maag.runner` before the marketplace listing,
# which requires lowercase ids. An upgrade must move the install rather than sit
# beside it: the old tree goes, the new one lands, and the shell state names the
# new id, or the widget silently drops out of a working bar.
OLD_DEST="$XDG_CONFIG_HOME/omarchy/plugins/Maximilian-Maag.runner"
STATE="$XDG_CONFIG_HOME/omarchy/shell.json"
printf '=== upgrading an install that predates the rename ===\n'
mkdir -p "$OLD_DEST" "$XDG_CONFIG_HOME/omarchy"
printf '{ "id": "Maximilian-Maag.runner" }\n' > "$OLD_DEST/manifest.json"
cat > "$STATE" <<'JSON'
{
  "bar": { "layout": { "left": [
    { "id": "omarchy.clock" },
    { "id": "Maximilian-Maag.runner" }
  ] } },
  "plugins": [
    { "id": "Maximilian-Maag.runner" },
    { "id": "Somebody.else" }
  ]
}
JSON
chmod 600 "$STATE"
run >/dev/null 2>&1
check_gone 'the pre-rename tree is gone' "$OLD_DEST"
check_alive 'the renamed tree is installed' "$DEST/manifest.json"
check 'the bar entry and plugins[] name the new id' '2' \
  "$(grep -c 'maximilian-maag.runner' "$STATE" | tr -d ' ')"
check 'no old id is left in the shell state' '0' \
  "$(grep -c 'Maximilian-Maag.runner' "$STATE" | tr -d ' ')"
check 'another plugin in the same file is untouched' '1' \
  "$(grep -c 'Somebody.else' "$STATE" | tr -d ' ')"
check 'the rewritten shell.json keeps its mode' '600' "$(stat -c %a "$STATE")"

# A directory that merely shares the old name is not ours to delete.
mkdir -p "$OLD_DEST"
printf '{ "id": "Somebody.else" }\n' > "$OLD_DEST/manifest.json"
run >/dev/null 2>&1
check_alive 'a tree at the old path that is not ours survives' "$OLD_DEST/manifest.json"
rm -rf "$OLD_DEST"

exit "$fail"
