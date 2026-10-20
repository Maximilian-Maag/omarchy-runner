#!/bin/bash
# Shell: bin/omarchy-runner-qalc against a stub qalc. qalc itself is optional
# (libqalculate), so the helper is exercised with a stand-in on PATH.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

fail=0
pass() { printf '  PASS %s\n' "$1"; }
notpass() { printf '  FAIL %s\n' "$1"; fail=1; }

stub() {
  printf '%s\n' "$@" >"$TMP/qalc"
  chmod 755 "$TMP/qalc"
}

printf '=== bin/omarchy-runner-qalc (stub qalc) ===\n'

# A stub that prints a warning line then the answer: the last line wins.
stub '#!/bin/bash' 'echo "warning: units" >&2' 'echo "warning line"' 'echo "42"'
out="$(OMARCHY_RUNNER_QALC="$TMP/qalc" node "$ROOT/bin/omarchy-runner-qalc" '= 6*7')"
if [[ $out == "42" ]]; then pass "prints the last non-empty line"; else notpass "expected 42, got '$out'"; fi

# A stub that fails: the helper stays silent.
stub '#!/bin/bash' 'exit 3'
out="$(OMARCHY_RUNNER_QALC="$TMP/qalc" node "$ROOT/bin/omarchy-runner-qalc" '1+1')"
if [[ -z $out ]]; then pass "silent when qalc fails"; else notpass "expected empty, got '$out'"; fi

# A stub that reports an error: the helper stays silent.
stub '#!/bin/bash' 'echo "error: unknown unit"'
out="$(OMARCHY_RUNNER_QALC="$TMP/qalc" node "$ROOT/bin/omarchy-runner-qalc" '1 bogus')"
if [[ -z $out ]]; then pass "silent on an error line"; else notpass "expected empty, got '$out'"; fi

# No expression: nothing to do.
out="$(node "$ROOT/bin/omarchy-runner-qalc" '')"
if [[ -z $out ]]; then pass "silent with no expression"; else notpass "expected empty, got '$out'"; fi

exit "$fail"
