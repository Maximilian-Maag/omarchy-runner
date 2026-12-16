#!/bin/bash
# Shell: the view's theme tokens.
#
# Qt 6.12 (Omarchy 4.5 / 4.6+) ships a QtQuick.Color value type that shadows a
# bare `Color` imported from qs.Commons: `Color.menu.background` then resolves
# against that type instead of the menu palette, every token comes out
# transparent, and the marketplace reports the plugin as
# qt612-unqualified-color. Qualifying through `import qs.Commons as Commons` is
# the fix, and this keeps it: a copy-pasted bare lookup fails here instead of on
# a user's desktop.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
QML="$ROOT/Runner.qml"

fail=0
pass() { printf '  PASS %s\n' "$1"; }
notpass() { printf '  FAIL %s\n' "$1"; fail=1; }

printf '=== Runner.qml theme tokens ===\n'

if grep -qF 'import qs.Commons as Commons' "$QML"; then
  pass "the view aliases qs.Commons as Commons"
else
  notpass "Runner.qml does not alias qs.Commons as Commons"
fi

# The palette keys the marketplace's checker knows about. A preceding `.` or word
# character means the lookup is already qualified (`Commons.Color.muted`), so the
# pattern is anchored on a boundary that `Commons.` does not satisfy.
bare=$(grep -nE '(^|[^.A-Za-z0-9_$])Color\.(background|foreground|accent|selection|muted|urgent|bar|popups|menu|osd|lock|border|surface|text|bg|fg)([^A-Za-z0-9_]|$)' "$QML" || true)
if [[ -z $bare ]]; then
  pass "every palette lookup is qualified for Qt 6.12"
else
  notpass "unqualified palette lookups:"
  printf '%s\n' "$bare" >&2
fi

exit "$fail"
