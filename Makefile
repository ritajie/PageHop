.PHONY: check package
check:
	@for file in outputs/PageHop/*.js; do node --check "$$file" || exit 1; done
	@for test in tests/*.cjs; do node "$$test" || exit 1; done
	@python3 scripts/package.py --check

package: check
	@python3 scripts/package.py
