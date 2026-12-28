.PHONY: check package stores regression
check:
	@for file in outputs/PageHop/*.js; do node --check "$$file" || exit 1; done
	@for test in tests/*.cjs; do node "$$test" || exit 1; done
	@python3 scripts/package.py --check
	@PYTHONPATH=. python3 tests/stores.py

package: check
	@python3 scripts/package.py

stores: check
	@python3 scripts/package.py --with-360

regression:
	@python3 scripts/regression.py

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
