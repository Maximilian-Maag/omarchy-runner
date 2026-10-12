#!/bin/bash
# Shell: install.sh against a throwaway XDG tree. Never touches the real session.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

XDG_CONFIG_HOME="$TMP/config"
HOME="$TMP/home"
mkdir -p "$HOME"
export XDG_CONFIG_HOME HOME
export OMARCHY_RUNNER_SKIP_IPC=1

fail=0
check() { if "$@"; then printf '  PASS %s\n' "$1 $2"; else printf '  FAIL %s %s\n' "$1" "$2"; fail=1; fi; }

printf '=== install.sh (throwaway XDG) ===\n'
if ! bash "$ROOT/install.sh" >"$TMP/out.log" 2>&1; then
  echo "  FAIL install.sh exited non-zero"; cat "$TMP/out.log"; exit 1
fi

DEST="$XDG_CONFIG_HOME/omarchy/plugins/Maximilian-Maag.runner"
BIND="$XDG_CONFIG_HOME/hypr/runner-bindings.lua"

test -f "$DEST/manifest.json"          && printf '  PASS manifest copied\n'            || { echo "  FAIL manifest"; fail=1; }
test -f "$DEST/Runner.qml"             && printf '  PASS Runner.qml copied\n'          || { echo "  FAIL Runner.qml"; fail=1; }
test -f "$DEST/lib/engine.js"          && printf '  PASS lib/engine.js copied\n'       || { echo "  FAIL lib/engine.js"; fail=1; }
test -f "$DEST/lib/runners/web.js"     && printf '  PASS lib/runners copied\n'         || { echo "  FAIL lib/runners"; fail=1; }
test -x "$DEST/bin/omarchy-runner-context" && printf '  PASS context CLI executable\n' || { echo "  FAIL context CLI"; fail=1; }

if grep -q 'ALT + SPACE' "$BIND" && grep -q 'Maximilian-Maag.runner' "$BIND"; then
  printf '  PASS keybinding fragment\n'
else
  echo "  FAIL keybinding fragment"; fail=1
fi

# The plugin manager rejects symlinks inside a plugin — the copy must be real files.
if find "$DEST" -type l | grep -q .; then echo "  FAIL symlink inside plugin dir"; fail=1
else printf '  PASS no symlinks in plugin dir\n'; fi

exit "$fail"
