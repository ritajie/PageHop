# PageHop

PageHop (路小跳) is a Manifest V3 browser extension that turns text and icons on the current page into platforms when the player clicks the toolbar icon. The extension, online demo, and offline playground share the same game code. Keep the host page usable during play and restore it when the player exits.

## Where to make changes

**`outputs/PageHop/` contains the extension source and can be loaded directly as an unpacked extension.** Never clean the entire `outputs/` directory. See the [development guide](docs/guide.md) for gameplay rules and tuning values, and the [store checklist](outputs/store/发布清单.md) for submission requirements.

| Area | Source | Tests in `tests/` |
| --- | --- | --- |
| Permissions, toolbar, and launch | `outputs/PageHop/manifest.json`, `worker.js`, `start.js` | `inactive.cjs`, `toolbar.cjs` |
| Controls, jumping, bugs, pause, and exit | `outputs/PageHop/game.js` | `game.cjs`, `jump.cjs`, `bugs.cjs` |
| Page layout, placeholders, and favicons | `scan()`, `placeholderRects()`, and `updateIcon()` in `game.js` | `viewport.cjs`, `placeholder.cjs`, `icons.cjs` |
| Language preferences and extension messages | `outputs/PageHop/language.js`, `_locales/*/messages.json` | `language.cjs` |
| Homepage, installation guide, and demo videos | `web/home.html`, `web/home.css`, `web/assets/browser.js` | `browser.cjs`, `home-video.cjs` |
| Store and manual installation packages | `scripts/package.py`, `scripts/store360.py` | `stores.py` |

GitHub Pages publishes `web/home.html` as `index.html` and `web/index.html` as `demo.html`. The Chromium manual installation package includes the offline playground at `outputs/试玩.html`. The extension and offline playground launch through `start.js`. The online demo handles its own first-run instructions and calls `window.__pageHopStart()` directly.

## Game behavior and host page safety

- **Launch on demand.** Only a toolbar click should trigger `worker.js` to inject `language.js`, `game.js`, and `start.js`, in that order. Installation, browser startup, and language changes only update the toolbar title. Avoid background polling, automatic injection, and tab listeners. Loading `game.js` alone must leave the UI, observers, and animation loop inactive.
- **Keep one game per page.** `window.__pageHopStart()` reuses `window.__pageHop_v1`. Pressing R or clicking the toolbar again resets a live game and restores missing text. After the player falls into water, the same action revives them while preserving bugs, score, and gaps. Esc closes an open pause card first. Pressing it again exits the game.
- **Protect the host page.** Keep the game UI in the shadow DOM. Return movement keys to the page when the player focuses an input. Respect IME composition and keyboard shortcuts. Use `on()` or `controller.signal` for new listeners. In `stop()`, disconnect observers, cancel animation frames, remove temporary styles, restore text and icons, and clear the game instance.
- **Limit work per frame.** Mark layout changes with `dirty` so `frame()` can batch scans. Avoid traversing the whole page on every frame. Use the existing time steps for physics and bug movement so speed stays consistent across refresh rates.
- **Follow the [privacy policy](outputs/store/privacy.html).** Keep permissions limited to `activeTab`, `scripting`, and `storage`. Keep game state in page memory. The extension persists only the language preference. Preserve `no-referrer` for favicon requests. Never transmit page content, user input, or scores. Review privacy disclosures, store declarations, and package validation together when changing permissions, networking, or storage.

## Editing conventions

- Run `git status --short` before editing and preserve existing work. Follow [.editorconfig](.editorconfig). Use two spaces by default, four for Python, and tabs for Makefile recipes. Stick to plain JavaScript, HTML, and CSS. Avoid unrelated reformatting.
- Update Simplified Chinese and English copy together. Keep keys in both `_locales` catalogs in sync. Game text lives in `game.js`. PageHop pages use `data-en` and `data-en-*` for translations. Only PageHop's own pages should load `language.js` with `data-pagehop-page`. This keeps the extension from translating the host page or writing to its local storage.
- When gameplay or installation changes, review the [Chinese README](README.md), [English README](README.en.md), [development guide](docs/guide.md), and [installation instructions](outputs/安装说明.txt).
- Add a regression test that reproduces each bug you fix. Some tests extract sections of `game.js` using function names and nearby source text. After moving or renaming functions, check the extraction boundaries and preserve the behavioral assertions.

## Testing and preview

### When the user requests regression testing

Treat a request such as “执行一下回归测试” as a request for the full nine-layer regression unless the user explicitly limits the scope. Test the current working tree by default, even if nothing changed or was pushed. The post-push skip rules below apply only to automatic runs.

**Before choosing a command, open and read both the [nine-layer checklist](docs/regression.md) and the [browser regression runbook](docs/browser-regression.md) from the version under test.** Do this for user requests and for automatic full regressions after a push. Use the checklist to track coverage and the runbook to choose local, live and cloud checks. Keep the local desktop free.

### Decide whether to run full regression after a push

1. **Before pushing**, run `git fetch origin main` and save the SHA from `git rev-parse origin/main` as the baseline. A successful push to `main` can move `origin/main` to the new commit.
2. **After a successful push**, inspect the full diff across all pushed commits. For `main`, use `git diff <saved-main-sha> <pushed-sha>`. For a feature branch, use `git diff <saved-main-sha>...<pushed-sha>` to isolate its changes. If the baseline is missing, recover it from the push output or remote-tracking reflog before deciding. Never infer an empty change from the updated `origin/main`.
3. **Decide by actual impact.** Run full regression automatically only when the diff changes product code or delivery behavior and creates a credible regression risk. Examples include gameplay, page interaction, permissions, privacy, analytics, installation, updates, packaging or deployment. Review the changed lines even in mixed pushes. A version bump alongside a gameplay fix still warrants testing.
4. **Skip full regression** for an empty diff, a version-only bump, documentation, comments, formatting, or test-only changes that leave the product and shipped artifacts functionally unchanged. For a narrow change that a focused check can adequately verify, run that check alone. Report the compared commits, the decision and a short reason.

### Run a full regression

After reading both guides, run `make regression` or `make regression-live` once as described below. Work through all nine layers of the [regression checklist](docs/regression.md). Record results in the generated `work/regression/` directory. After a push to `main`, verify the matching GitHub Pages deployment before checking the live site and downloads. Use the built-in browser by default. Mark unavailable checks as blocked with a reason and continue the rest. Report failures, coverage gaps and the checklist path. The command alone covers only the automated steps.

### Isolated extension regression

For PageHop regressions the user authorizes dedicated test browsers and fresh temporary Chrome, Edge and Firefox profiles. Never attach to a daily profile. Keep using the built-in browser for regular browsing. Follow [the browser runbook](docs/browser-regression.md). Prepare the driver with `make regression-setup` if missing. Keep a full Git checkout for the historical upgrade. Keep local runs headless. Do not open visible test windows, take focus or move the user's pointer. Run ZIP and folder drag, extension menu and pinned toolbar tests only on a dedicated cloud desktop. If unavailable, report that gap. Never fall back to the local GUI or ask the user to drag files. The macOS desktop helper requires a new explicit request to use that desktop. Do not push code or trigger a remote workflow without authorization. Read each browser JSON, including each installation method, and keep incomplete paths visible.

For a requested full regression when the published files match the tested build, run `make regression-live` in place of `make regression` once. It includes local checks and a small real website and manual-extension session. Verify the generated `posthog.sql` using the connected PostHog project, compare the returned rows to `events.json` and record the result. Keep HTTP acknowledgements separate from ingestion. Allow several minutes for ingestion. Do not replay the live session to retry a read. For unpublished changes, test the working tree locally and report the deployed version separately. Never submit an extension or publish a release as part of a test.

### Local checks and preview

Run commands from the repository root with Node.js 18+, Python 3.9+, OpenSSL, and Make. The core checks need no project dependencies. The isolated browser checks use a separate driver under `work/`.

| Command | Purpose |
| --- | --- |
| `node tests/bugs.cjs` | Run the bug behavior tests. Substitute another `.cjs` file to run that suite. |
| `PYTHONPATH=. python3 tests/stores.py` | Check platform packages and signing logic with a temporary test key. |
| `make check` | Run the same syntax checks, tests, and extension validation as CI after code changes. |
| `make regression` | Run checks, build packages, test headless browsers and generate a checklist. |
| `make regression-cloud` | Run native Chrome and Edge installation checks inside Xvfb on a dedicated Linux cloud machine. |
| `make preview` | Build installation packages and serve the [homepage](http://127.0.0.1:4173/) and [online demo](http://127.0.0.1:4173/demo.html) locally. |

The preview uses copies of extension scripts and icons in `work/home/`. After editing those files in `outputs/PageHop/`, run `make preview-files` and refresh the page.

For interaction changes, use the Codex built-in browser to check the affected flows. Typical checks include launching, jumping, switching languages, focusing an input, and restoring text on exit. The demo cannot verify extension permissions or toolbar injection. Report which paths you actually tested.

## Commit messages

- Write the subject in English by default. Start with a capitalized imperative verb such as `Add`, `Keep`, `Let`, or `Update`. Name the affected feature and describe the observable change.
- Keep the subject to one line. Omit the final period and type prefixes such as `feat:`, `fix:`, or `docs:`.
- A subject alone is enough for a straightforward change. When context helps, leave a blank line and add short paragraphs explaining the behavior, rationale, or related changes. Wrap the body at about 72 characters.

Example from the repository history (`f62d2f0`)

```text
Shorten the bug feeding cycle to 15 seconds and improve bubble text

Make speech bubbles easier to read and suggest dragging after repeated
blocked jumps.
```

## Packaging and releases

- When adding extension runtime files, update `FILES` in `scripts/package.py` and the relevant tests. If the website also needs a file, check both the `preview-files` target in the [Makefile](Makefile) and the copy steps in [GitHub Actions](.github/workflows/tests.yml). The preview and deployment use separate file lists.
- `make package` runs checks and builds manual installation archives and store packages for Chrome/Edge, Firefox, and Safari. For 360 submission materials, run `make stores` on a Mac configured for signing. Keep signing keys, generated archives, `outputs/stores/`, `dist/`, and `work/` out of Git.
- Use the version in `outputs/PageHop/manifest.json`. A push to `main` deploys GitHub Pages after checks pass. Pushing a matching `v<version>` tag creates a GitHub Release. Publish only when explicitly requested. Submit to each store separately.
