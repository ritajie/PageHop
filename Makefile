.PHONY: check package stores regression regression-setup regression-live regression-cloud regression-guides
check:
	@for file in outputs/PageHop/*.js scripts/regression*.cjs; do node --check "$$file" || exit 1; done
	@for test in tests/*.cjs; do node "$$test" || exit 1; done
	@python3 scripts/package.py --check
	@PYTHONPATH=. python3 tests/stores.py
	@PYTHONPATH=. python3 tests/manual_usage.py
	@PYTHONPATH=. python3 tests/regression_posthog.py

package: check
	@python3 scripts/package.py

stores: check
	@python3 scripts/package.py --with-360

regression-setup:
	npm install --prefix work/regression-tools --no-save --no-audit --no-fund --ignore-scripts playwright-core@1.61.1

regression-guides:
	@echo "回归前请先阅读九层清单 docs/regression.md 和浏览器说明 docs/browser-regression.md"

regression: regression-guides
	@python3 scripts/regression.py

regression-live: regression-guides
	@python3 scripts/regression.py --live

regression-cloud: regression-guides
	@test "$$(uname -s)" = Linux || { echo 'Use the Linux cloud runner with Xvfb. No local desktop will be opened.'; exit 2; }
	@$(MAKE) preview-files
	@mkdir -p work/regression
	@run=$$(mktemp -d work/regression/desktop-XXXXXXXX) && \
	  echo "Cloud installation report $$run/install.json" && \
	  xvfb-run -a -s "-screen 0 1440x1000x24 -nolisten tcp" dbus-run-session -- \
	    env PAGEHOP_BROWSERS=chrome,msedge PAGEHOP_XVFB=1 ACCESSIBILITY_ENABLED=1 NO_AT_BRIDGE=0 \
	    node scripts/regression_install.cjs "$$run" --xvfb

# Standalone homepage review, separate from the published playground.
.PHONY: preview preview-files
preview-files:
	python3 scripts/package.py --version-file work/home/version.json
	mkdir -p work/home/PageHop
	ln -sfn ../../web/home.html work/home/index.html
	ln -sfn ../../web/index.html work/home/demo.html
	ln -sfn ../../web/home.css work/home/home.css
	ln -sfn ../../outputs/store/privacy.html work/home/privacy.html
	ln -sfn ../../web/assets work/home/assets
	cp outputs/PageHop/*.js outputs/PageHop/*.png work/home/PageHop/
	cp outputs/PageHop.zip outputs/Install-PageHop*.zip work/home/

preview: preview-files
	python3 -m http.server 4173 --bind 127.0.0.1 --directory work/home
