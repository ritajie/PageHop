// Test the browser's real extensions manager. Each route has its own empty profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { execFile, execFileSync } = require('node:child_process');
const runFile = require('node:util').promisify(execFile);
const { setTimeout: delay } = require('node:timers/promises');

const output = path.resolve(process.argv[2]);
const archive = path.resolve(__dirname, '../outputs/PageHop.zip');
const id = 'lnbgmaflbofedbnmmdogjkijiapenoae';
const version = require('../outputs/PageHop/manifest.json').version;
// An old environment variable must never give a normal regression control of a Mac desktop.
const macDesktop = process.platform === 'darwin' && process.argv[3] === '--mac-desktop';
const xvfb = process.platform === 'linux' && process.argv[3] === '--xvfb'
  && process.env.PAGEHOP_XVFB === '1' && /^:\d+(\.\d+)?$/.test(process.env.DISPLAY || '');
const nativeDrag = macDesktop || xvfb;
const toolsDir = path.resolve(__dirname, '../work/regression-tools');
const helper = path.join(toolsDir, 'drag');
const ours = worker => worker.url() === 'chrome-extension://' + id + '/manual.js';
const requested = (process.env.PAGEHOP_BROWSERS ?? 'chrome,msedge').split(',').map(x => x.trim());
const channels = ['chrome', 'msedge'].filter(c => requested.includes(c));
const report = {started: new Date(), version, id, desktop: xvfb ? 'Xvfb' : macDesktop ? 'macOS' : 'none', results: []};
const managerURL = channel => channel === 'msedge' ? 'edge://extensions/' : 'chrome://extensions/';
const article = 'http://127.0.0.1:64011/article';
const content = '<!doctype html><title>Article</title><h1>PageHop installation test</h1>' +
  '<p style="margin:120px;font-size:24px">An ordinary article without game scripts.</p>';

async function waitFor(test, timeout = 6000) {
  const end = Date.now() + timeout;
  do {
    if (await test()) return true;
    await delay(100);
  } while (Date.now() < end);
  return false;
}

async function launch(channel, profile, visible = false) {
  const {chromium} = require('../work/regression-tools/node_modules/playwright-core');
  const context = await chromium.launchPersistentContext(profile, {
    channel, viewport: null, headless: !visible, chromiumSandbox: true, ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--window-size=1160,820', '--enable-unsafe-extension-debugging', '--disable-sync', '--no-proxy-server',
      ...(visible && xvfb ? ['--ozone-platform=x11', '--force-renderer-accessibility', '--lang=en-US'] : []),
      '--host-resolver-rules=MAP * ~NOTFOUND'],
  });
  context.setDefaultTimeout(6000);
  await context.route('**/*', route => route.request().url() === article
    ? route.fulfill({contentType: 'text/html', body: content}) : route.abort());
  return context;
}

async function extensions(browser) {
  return (await browser.send('Extensions.getExtensions')).extensions.filter(e => e.id === id);
}

async function verify(browser, enabled) {
  assert(await waitFor(async () => {
    const list = await extensions(browser);
    return list.length === 1 && list[0].enabled === enabled && list[0].version === version;
  }), 'Expected one PageHop ' + version + ' with enabled=' + enabled);
}

async function play(context, browser, existing, native) {
  const page = existing || await context.newPage();
  if (existing) await existing.reload();
  else await page.goto(article);
  await page.bringToFront();
  assert.equal(await page.locator('#hop').count(), 0);
  if (native) {
    const pid = await browserPID(browser);
    const args = [String(pid), existing ? 'menu' : 'toolbar'];
    const {stdout} = xvfb
      ? await runFile('/usr/bin/python3', [path.join(__dirname, 'regression_toolbar.py'), ...args], {timeout: 18000})
      : await runFile(helper, args, {timeout: 10000});
    native.checks.push(...stdout.trim().split('\n'));
  } else {
    const {targetInfos} = await browser.send('Target.getTargets', {filter: [{type: 'tab'}]});
    const tabs = targetInfos.filter(t => t.url === article);
    assert.equal(tabs.length, 1);
    await browser.send('Extensions.triggerAction', {id, targetId: tabs[0].targetId});
  }
  await page.locator('#hop').waitFor({state: 'attached'});
  assert.equal(await page.locator('#hop').count(), 1);
  await page.keyboard.press('Escape');
  await page.locator('#hop').waitFor({state: 'detached'});
  await page.close();
}

async function prepareDrag() {
  if (!nativeDrag) return 'Headless run. Use the isolated cloud desktop for native drag and toolbar tests.';
  if (xvfb) {
    // Refuse an ordinary X session before launching a visible browser.
    const display = process.env.DISPLAY.slice(1).split('.')[0];
    try {
      const server = fs.readFileSync('/tmp/.X' + display + '-lock', 'utf8').trim();
      if (!/^\d+$/.test(server) || fs.readFileSync('/proc/' + server + '/comm', 'utf8').trim() !== 'Xvfb')
        return 'Expected a private Xvfb server';
    } catch {
      return 'Cannot verify the Xvfb display';
    }
    return;
  }
  try {
    fs.mkdirSync(toolsDir, {recursive: true});
    await runFile('swiftc', ['-swift-version', '6', '-module-cache-path', path.join(toolsDir, 'swift-cache'),
      path.join(__dirname, 'regression_drag.swift'), '-o', helper], {timeout: 90000});
  } catch (err) {
    return 'Cannot build AppKit helper: ' + (err.stderr || err.message).split('\n')[0].slice(0, 180);
  }
}

async function browserPID(browser) {
  const {processInfo} = await browser.send('SystemInfo.getProcessInfo');
  const pid = processInfo.find(info => info.type === 'browser')?.id;
  assert(Number.isInteger(pid) && pid > 1);
  return pid;
}

// A native drag must deliver the file path to the browser process as well as the DOM.
async function nativeDrop(page, browser, row, target) {
  await page.bringToFront();
  const pid = await browserPID(browser);
  const signal = path.join(path.dirname(target), 'dragover');
  if (macDesktop) await page.exposeFunction('pageHopHover', x => {
    if (!Number.isFinite(x)) return;
    fs.writeFileSync(signal + '.tmp', String(x));
    fs.renameSync(signal + '.tmp', signal);
  });
  await page.evaluate(() => {
    window.addEventListener('dragover', event => {
      if (window.pageHopHover && event.isTrusted && event.dataTransfer?.types.includes('Files')) {
        // Relative to page center. OS and browser screen origins can differ across displays.
        window.pageHopHover(event.clientX - innerWidth / 2);
      }
    }, {capture: true, passive: true});
    window.addEventListener('drop', event => {
      const files = event.dataTransfer?.files;
      if (event.isTrusted && files?.length === 1) {
        window.pageHopDrop = {name: files[0].name, size: files[0].size};
      }
    }, {capture: true, once: true, passive: true});
  });
  for (let attempt = 1; attempt <= 2; attempt++) {
    row.attempts = attempt;
    try {
      const {stdout} = xvfb
        ? await runFile('/usr/bin/python3', [path.join(__dirname, 'regression_xdnd.py'), target,
          '--pid', String(pid)], {timeout: 18000})
        : await runFile(helper, [String(pid), target], {timeout: 12000});
      row.drag = stdout.trim();
      break;
    } catch (err) {
      const reason = (err.stderr || err.stdout || err.message).trim().slice(0, 200);
      // Only retry a cancelled hover, never a submitted installation.
      if (attempt === 1 && reason.includes('No verified hover') &&
          !await page.evaluate(() => !!window.pageHopDrop) && !(await extensions(browser)).length) {
        row.checks.push('hover cancelled before drop, retrying once');
        await delay(500);
        fs.rmSync(signal, {force: true});
        continue;
      }
      row.reason = reason;
      return false;
    }
  }
  if (!await waitFor(() => page.evaluate(() => !!window.pageHopDrop), 2500)) {
    row.reason = row.transport + ' drag ended but no trusted DOM drop was observed';
    return false;
  }
  const received = await page.evaluate(() => window.pageHopDrop);
  assert.equal(received.name, path.basename(target));
  if (target.endsWith('.zip')) assert.equal(received.size, fs.statSync(target).size);
  row.checks.push('trusted native file drop: ' + received.name);
  row.status = 'failed';
  assert(await waitFor(async () => (await extensions(browser)).length, 12000),
    'Native drop observed but PageHop did not register with the expected ID');
  return true;
}

async function run(channel, method, blocked) {
  const row = {channel, method, status: 'blocked', checks: []};
  report.results.push(row);
  if (method !== 'unpacked' && blocked) {
    row.reason = blocked;
    console.log(channel, method, row.status, blocked);
    return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pagehop-install-'));
  const profile = path.join(tmp, 'profile');
  let context, page;
  try {
    const dir = path.join(tmp, 'PageHop');
    if (method === 'unpacked' || method === 'folder-drag')
      execFileSync(process.env.PAGEHOP_PYTHON || 'python3', ['-m', 'zipfile', '-e', archive, dir]);
    context = await launch(channel, profile, method !== 'unpacked' && nativeDrag);
    row.browserVersion = context.browser().version();
    let browser = await context.browser().newBrowserCDPSession();
    page = context.pages()[0];
    const before = await context.newPage();
    await before.goto(article);
    await page.bringToFront();
    await page.goto(managerURL(channel));
    const edge = channel === 'msedge';
    await page.locator(edge ? '#dev-switch:visible' : '#devMode').click();
    if (edge) await page.getByText(/^(Load Unpacked|加载解压缩的扩展)$/i).first().waitFor();
    else await page.locator('#devMode[checked]').waitFor();
    assert.equal((await extensions(browser)).length, 0);
    row.checks.push('developer mode in clean profile');
    if (method === 'unpacked') {
      row.status = 'failed';
      const result = await browser.send('Extensions.loadUnpacked', {path: dir});
      assert.equal(result.id, id);
      await verify(browser, true);
      // Finish the first load before waiting for the replacement worker.
      const ready = () => context.waitForEvent('serviceworker', {predicate: ours});
      const first = context.serviceWorkers().find(ours) || await ready();
      assert.equal(await first.evaluate(() => chrome.runtime.getManifest().version), version);
      // A DevTools load alone lasts only for this process. A manager reload makes it persistent.
      const reload = edge ? page.locator('fluent-button').filter({hasText: /^\s*(Reload|重新加载)\s*$/i})
        : page.locator('#dev-reload-button');
      const [worker] = await Promise.all([ready(), reload.click()]);
      assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().version), version);
      row.checks.push('loaded unpacked via DevTools, then clicked Reload in manager');
    } else {
      const target = method === 'zip-drag' ? path.join(tmp, 'PageHop.zip') : dir;
      if (method === 'zip-drag') fs.copyFileSync(archive, target);
      row.transport = xvfb ? 'Xdnd' : 'AppKit';
      if (!await nativeDrop(page, browser, row, target)) return;
      const loaded = context.serviceWorkers().find(ours) || await context.waitForEvent('serviceworker', {predicate: ours});
      assert.equal(await loaded.evaluate(() => chrome.runtime.getManifest().version), version);
      row.checks.push('manager accepted drop');
    }
    row.status = 'failed';
    await verify(browser, true);
    const native = method === 'zip-drag' ? row : null;
    await play(context, browser, before, native);
    await play(context, browser, null, native);
    row.checks.push('single enabled extension, action and exit in refreshed and new tabs');
    await context.close();
    context = await launch(channel, profile);
    browser = await context.browser().newBrowserCDPSession();
    page = context.pages()[0];
    await page.goto(managerURL(channel));
    await verify(browser, true);
    await play(context, browser);
    row.checks.push('restart without a second install, action and exit');
    row.restartScreenshot = channel + '-' + method + '-restart.png';
    await page.screenshot({path: path.join(output, row.restartScreenshot)});
    const toggle = page.locator(edge ? 'fluent-switch.toggle-switch[aria-label*="PageHop"]'
      : 'extensions-item#' + id + ' #enableToggle');
    await toggle.click();
    await verify(browser, false);
    row.checks.push('disabled in manager');
    await toggle.click();
    await verify(browser, true);
    await play(context, browser);
    row.checks.push('enabled in manager, action and exit');
    await browser.send('Extensions.uninstall', {id});
    await page.reload();
    assert.equal((await extensions(browser)).length, 0);
    row.checks.push('uninstalled via DevTools, verified absent');
    row.status = 'passed';
  } catch (err) {
    row.reason = err.message.split('\n').slice(0, 3).join(' ').replaceAll(tmp, '<temp>').slice(0, 240);
    if (err instanceof assert.AssertionError) row.status = 'failed';
  } finally {
    if (page && !page.isClosed() && row.status !== 'passed') {
      row.screenshot = channel + '-' + method + '.png';
      await page.screenshot({path: path.join(output, row.screenshot)}).catch(() => delete row.screenshot);
    }
    try {
      await context?.close();
    } finally {
      fs.rmSync(tmp, {recursive: true, force: true, maxRetries: 3});
    }
    console.log(channel, method, row.status, row.reason || '');
  }
}

(async () => {
  fs.mkdirSync(output, {recursive: true});
  if (channels.length) report.archiveSha256 = createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
  const methods = ['zip-drag', 'folder-drag', 'unpacked'];
  const blocked = channels.length ? await prepareDrag() : null;
  for (const channel of channels) {
    for (const method of methods) await run(channel, method, blocked);
  }
  report.status = ['failed', 'blocked', 'passed'].find(s => report.results.some(r => r.status === s)) || 'skipped';
  fs.writeFileSync(path.join(output, 'install.json'), JSON.stringify(report, null, 2) + '\n');
  process.exitCode = {failed: 1, blocked: 2}[report.status] || 0;
})().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
