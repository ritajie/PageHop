.PHONY: check package stores
check:
	@for file in outputs/PageHop/*.js; do node --check "$$file" || exit 1; done
	@for test in tests/*.cjs; do node "$$test" || exit 1; done
	@python3 scripts/package.py --check
	@PYTHONPATH=. python3 tests/stores.py

package: check
	@python3 scripts/package.py

stores: check
	@python3 scripts/package.py --with-360

# Standalone homepage review, separate from the published playground.
.PHONY: preview
preview:
	mkdir -p work/home/PageHop
	ln -sfn ../../web/home.html work/home/index.html
	ln -sfn ../../web/index.html work/home/demo.html
	ln -sfn ../../web/home.css work/home/home.css
	ln -sfn ../../web/assets work/home/assets
	cp outputs/PageHop/*.js outputs/PageHop/*.png work/home/PageHop/
	python3 -m http.server 4173 --bind 127.0.0.1 --directory work/home
