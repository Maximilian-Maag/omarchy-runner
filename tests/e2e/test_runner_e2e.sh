#!/bin/bash
# E2E: install into a throwaway tree, then exercise the INSTALLED plugin's own
# engine end to end. Runs anywhere node does (no live compositor required), and
# additionally validates the manifest with `omarchy` when it is present.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

export XDG_CONFIG_HOME="$TMP/config"
export HOME="$TMP/home"
mkdir -p "$HOME" "$TMP/apps"
export OMARCHY_RUNNER_SKIP_IPC=1

fail=0
printf '=== e2e: install then run the installed engine ===\n'

if ! bash "$ROOT/install.sh" >"$TMP/out.log" 2>&1; then
  echo "  FAIL install.sh"; cat "$TMP/out.log"; exit 1
fi
DEST="$XDG_CONFIG_HOME/omarchy/plugins/Maximilian-Maag.runner"

# 1. an app fixture the installed context CLI can see
cat > "$TMP/apps/firefox.desktop" <<'DESKTOP'
[Desktop Entry]
Type=Application
Name=Firefox
Exec=firefox
Keywords=web;browser;
DESKTOP

# 2. run the INSTALLED context CLI and the INSTALLED engine against its output
ROWS="$(OMARCHY_RUNNER_APPS_DIRS="$TMP/apps" \
        OMARCHY_RUNNER_WINDOWS_JSON='[]' \
        OMARCHY_RUNNER_SEARCHENGINES='{"g":"https://g/?q={}"}' \
        node -e '
          const {execFileSync} = require("child_process");
          const path = require("path");
          const dest = process.argv[1];
          const ctx = JSON.parse(execFileSync(process.execPath, [path.join(dest, "bin/omarchy-runner-context")], {encoding:"utf8"}));
          const Engine = require(path.join(dest, "lib/engine.js"));
          const Query  = require(path.join(dest, "lib/query.js"));
          const Fuzzy  = require(path.join(dest, "lib/fuzzy.js"));
          const dir    = path.join(dest, "lib/runners");
          const runners = require("fs").readdirSync(dir).filter(f=>f.endsWith(".js")).sort().map(f=>require(path.join(dir,f)));
          const rows = Engine.run({query:Query.parse("fire"), fuzzy:Fuzzy, runners, ctx, max:40});
          process.stdout.write(JSON.stringify(rows));
        ' "$DEST")"

if printf '%s' "$ROWS" | grep -q '"app:firefox"'; then
  printf '  PASS installed engine answered a query\n'
else
  echo "  FAIL installed engine produced no app row: $ROWS"; fail=1
fi

# 3. validate the installed manifest when the tool is available
if command -v omarchy >/dev/null 2>&1; then
  if omarchy plugin validate "$DEST"; then printf '  PASS installed manifest validates\n'
  else echo "  FAIL installed manifest"; fail=1; fi
else
  printf '  SKIP omarchy not present (CI) — manifest validated by policy instead\n'
fi

exit "$fail"
