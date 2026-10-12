# omarchy-runner — canonical entry points.
# `make test` runs every kind (incl. the slow mutation pass);
# `make check` is the fast policy + unit + regression gate for a pre-push hook.

.PHONY: test check policy js shell unit regression integration e2e mutation

test:
	bash tools/run_tests.sh

check: policy unit regression js

policy:
	python3 tools/policy_check.py

unit:
	python3 -m unittest discover -s tests -p 'test_unit_*.py' -q

regression:
	python3 -m unittest discover -s tests -p 'test_regression_*.py' -q

integration:
	python3 -m unittest discover -s tests -p 'test_integration_*.py' -q

js:
	@for f in tests/js/*.test.js; do node --test "$$f" || exit 1; done

shell:
	@for f in tests/shell/test_*.sh; do bash "$$f" || exit 1; done

e2e:
	@for f in tests/e2e/test_*.sh; do bash "$$f" || exit 1; done

mutation:
	python3 tools/mutator.py
