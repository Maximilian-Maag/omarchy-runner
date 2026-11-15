#!/bin/bash
# omarchy-runner installer.
#
# Installs the plugin into the user's Omarchy plugin directory, wires the
# ALT+SPACE keybinding, and (optionally) enables it in the running shell.
#
#   ./install.sh                     install / update everything
#   ./install.sh --uninstall         remove what this script installed, and only that
#
# Everything is user-level, so no root is needed. Two switches exist so the
# installer is safe to exercise in tests and never surprises you:
#   OMARCHY_RUNNER_SKIP_IPC=1     do not talk to the running shell (no rescan/enable)
#   OMARCHY_RUNNER_INSTALL_DEPS=1 install optional backend deps (libqalculate, hunspell dictionary)
set -euo pipefail

PLUGIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ID="Maximilian-Maag.runner"
CONFIG_HOME="${XDG_CONFIG_HOME:-$HOME/.config}"
DEST="$CONFIG_HOME/omarchy/plugins/$PLUGIN_ID"
HYPR_DIR="$CONFIG_HOME/hypr"
BINDINGS="$HYPR_DIR/runner-bindings.lua"
BINDINGS_MARKER='-- omarchy-runner:'
MAIN="$HYPR_DIR/hyprland.lua"
REQUIRE_LINE='require("hypr.runner-bindings")'
REQUIRE_MARKER='-- omarchy-runner'

say() { printf '  %s\n' "$1"; }
warn() { printf 'WARNING: %s\n' "$1" >&2; }

# Remove an installed file only when it is this plugin's. The plugin tree is
# identified by the id in its manifest, the bindings fragment by the marker line
# install.sh writes as its first line, so a file somebody else put at either path
# is left alone rather than deleted.
uninstall() {
  echo "omarchy-runner: uninstalling $PLUGIN_ID"

  if [ -f "$DEST/manifest.json" ] && grep -q "\"id\": *\"$PLUGIN_ID\"" "$DEST/manifest.json"; then
    rm -rf "$DEST"
    say "removed $DEST"
  elif [ -e "$DEST" ]; then
    warn "$DEST is not this plugin — left alone."
  fi

  if [ -f "$BINDINGS" ] && head -1 "$BINDINGS" | grep -qF -- "$BINDINGS_MARKER"; then
    rm -f "$BINDINGS"
    say "removed $BINDINGS"
  elif [ -f "$BINDINGS" ]; then
    warn "$BINDINGS is not ours — left alone."
  fi

  if [ -f "$MAIN" ] && grep -qF "$REQUIRE_LINE" "$MAIN"; then
    # Remove the require line by exact content, never with `sed -i`, so the user's
    # config is only ever rewritten one block smaller. install.sh appends the line
    # as a block — a blank line, a `-- omarchy-runner` marker, then the line — so the
    # whole block comes back out: leaving the marker (and its blank line) behind
    # would stack another one on the file at every install/uninstall cycle.
    kept="$(mktemp)"
    mapfile -t lines < "$MAIN"
    out=()
    for line in "${lines[@]}"; do
      if [ "$line" = "$REQUIRE_LINE" ]; then
        if [ "${#out[@]}" -gt 0 ] && [ "${out[-1]}" = "$REQUIRE_MARKER" ]; then
          unset 'out[-1]'
          if [ "${#out[@]}" -gt 0 ] && [ -z "${out[-1]}" ]; then
            unset 'out[-1]'
          fi
        fi
        continue
      fi
      out+=("$line")
    done
    for line in ${out[@]+"${out[@]}"}; do
      printf '%s\n' "$line"
    done > "$kept"
    mv "$kept" "$MAIN"
    say "took the require line back out of $MAIN"
  fi

  if [ -z "${OMARCHY_RUNNER_SKIP_IPC:-}" ] && command -v omarchy >/dev/null 2>&1; then
    omarchy plugin disable "$PLUGIN_ID" >/dev/null 2>&1 || true
    say "disabled in the shell"
  fi

  echo ""
  echo "Done. Reload Hyprland config:  hyprctl reload"
}

if [ "${1:-}" = "--uninstall" ]; then
  uninstall
  exit 0
fi

echo "omarchy-runner: installing $PLUGIN_ID"

# 1. Validate the manifest before touching anything.
if command -v omarchy >/dev/null 2>&1; then
  omarchy plugin validate "$PLUGIN_DIR"
fi

# 2. Copy the runtime files into the plugin directory. The plugin manager
#    rejects symlinks inside a plugin, so this is a copy, not a link.
mkdir -p "$DEST/bin" "$DEST/lib/runners" "$DEST/lib/sources"
cp "$PLUGIN_DIR/manifest.json" "$DEST/manifest.json"
cp "$PLUGIN_DIR/Runner.qml" "$DEST/Runner.qml"
cp "$PLUGIN_DIR"/lib/*.js "$DEST/lib/"
cp "$PLUGIN_DIR"/lib/runners/*.js "$DEST/lib/runners/"
cp "$PLUGIN_DIR"/lib/sources/*.js "$DEST/lib/sources/"
# Every CLI the QML shells out to lives under bin/ — copy them all, so adding a
# new helper never silently breaks a runtime path (frecency's recorder was
# dropped this way in 0.3.0). Executable bit restored explicitly.
cp "$PLUGIN_DIR"/bin/* "$DEST/bin/"
chmod 755 "$DEST"/bin/*
echo "omarchy-runner: installed to $DEST"

# 3. Keybinding: a self-contained fragment required from hyprland.lua, so the
#    user's own bindings.lua is never edited.
mkdir -p "$HYPR_DIR"
cat > "$BINDINGS" <<'LUA'
-- omarchy-runner: ALT+SPACE opens the launcher (SUPER+SPACE stays the menu).
o.bind("ALT + SPACE", "Runner", "omarchy-shell shell toggle Maximilian-Maag.runner '{}'")
LUA
echo "omarchy-runner: wrote $BINDINGS"

MAIN="$HYPR_DIR/hyprland.lua"
REQUIRE_LINE='require("hypr.runner-bindings")'
if [ -f "$MAIN" ] && grep -qF "$REQUIRE_LINE" "$MAIN"; then
  echo "omarchy-runner: hyprland.lua already requires the bindings"
elif [ -f "$MAIN" ]; then
  printf '\n-- omarchy-runner\n%s\n' "$REQUIRE_LINE" >> "$MAIN"
  echo "omarchy-runner: added require to $MAIN (run: hyprctl reload)"
else
  echo "omarchy-runner: $MAIN not found — add this line yourself: $REQUIRE_LINE" >&2
fi

# 4. Optional backend dependencies. Kept off by default: `omarchy pkg add` is
#    biometric-gated and must be a deliberate choice.
if [ -n "${OMARCHY_RUNNER_INSTALL_DEPS:-}" ]; then
  if command -v qalc >/dev/null 2>&1; then
    echo "omarchy-runner: qalc already present"
  else
    echo "omarchy-runner: installing libqalculate (qalc)…"
    omarchy pkg add libqalculate
  fi
  if compgen -G "/usr/share/hunspell/*.dic" >/dev/null 2>&1 ||
     compgen -G "/usr/share/myspell/*.dic" >/dev/null 2>&1; then
    echo "omarchy-runner: hunspell dictionary already present"
  else
    echo "omarchy-runner: installing the hunspell en_US dictionary…"
    omarchy pkg add hunspell-en_us
  fi
else
  echo "omarchy-runner: calculator uses its built-in parser; for units/currency and 'spell' run:"
  echo "    OMARCHY_RUNNER_INSTALL_DEPS=1 bash install.sh    (needs your key/password)"
fi

# 5. Enable in the running shell (optional).
if [ -n "${OMARCHY_RUNNER_SKIP_IPC:-}" ]; then
  echo "omarchy-runner: skipping shell IPC (OMARCHY_RUNNER_SKIP_IPC set)"
elif command -v omarchy-shell >/dev/null 2>&1; then
  omarchy-shell shell rescanPlugins >/dev/null 2>&1 || true
  omarchy plugin enable "$PLUGIN_ID" >/dev/null 2>&1 || true
  echo "omarchy-runner: enabled in the shell"
fi

echo "omarchy-runner: done — press ALT+SPACE"
