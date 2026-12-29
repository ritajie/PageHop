// Exercise the shipped archives in disposable Chromium profiles. Never connect to an existing browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');

const root = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2]);
const channel = process.argv[3];
const live = process.argv.includes('--live');
const delivery = process.argv.includes('--delivery');
const name = channel + (delivery ? '-delivery' : live ? '-live' : '');
const packages = path.join(root, 'outputs');
const version = require('../outputs/PageHop/manifest.json').version;
const homepage = 'https://ritajie.github.io/PageHop/';
const analytics = 'https://eu.i.posthog.com/i/v0/e/';
const manualId = 'lnbgmaflbofedbnmmdogjkijiapenoae';
const report = { channel, version, live, started: new Date(), checks: [] };

const python = process.env.PAGEHOP_PYTHON || 'python3';
const save = (file, data) => fs.writeFileSync(path.join(output, file), JSON.stringify(data, null, 2) + '\n');
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const unpack = (file, dir) => execFileSync(python, ['-m', 'zipfile', '-e', file, dir]);
const robot = 'div[style*="width: 40px"][style*="cursor: grab"]';
const game = '#hop';
const sequence = ['game_start', 'game_restart', 'game_revive', 'game_end'];
const host = `<!doctype html><meta charset="utf-8"><title>PageHop host</title>
<style>body{font:22px system-ui;margin:65px}p{margin:70px 0}input{font:inherit}</style>
<input autofocus placeholder="Search"><textarea placeholder="Details"></textarea>
<select><option>One</option><option>Two</option></select><button>Submit</button>
<p contenteditable>Editable text</p><p data-pagehop-start>One stable line of ordinary text to land on</p>
<p>More words on the page and a <a href="#anchor">working link</a>.</p>`;

function passed(check) {
  report.checks.push(check);
  console.log(name, check);
}

async function until(test, message, timeout = 5000) {
  const end = Date.now() + timeout;
  do {
    if (await test()) return;
    await delay(80);
  } while (Date.now() < end);
  throw new Error(message);
}

async function snap(p, label) {
  await p.screenshot({path: path.join(output, name + '-' + label + '.png'), timeout: 5000});
}

async function playing(p) {
  await p.waitForSelector(robot, {state: 'visible'});
  assert.equal(await p.locator(game).count(), 1);
  assert.equal(await p.locator(robot).count(), 1);
}

async function stopped(p) {
  await p.waitForSelector(game, {state: 'detached'});
  assert.equal(await p.locator('#recovery').count(), 0);
}

async function jump(p) {
  const figure = p.locator(robot);
  const {y} = await figure.boundingBox();
  await p.keyboard.press('ArrowUp');
  await until(async () => (await figure.boundingBox())?.y < y - 10, 'Jump failed');
}

async function drown(p) {
  const {x, y} = await p.locator(robot).boundingBox();
  await p.mouse.move(x + 20, y + 18);
  await p.mouse.down();
  await p.mouse.move(22, p.viewportSize().height - 2, {steps: 6});
  await p.mouse.up();
  await p.locator('#continue').waitFor();
}

async function language(p) {
  await p.locator(robot).click();
  await p.locator('#globe').click();
  const alternative = p.locator('#languages button[aria-pressed="false"]');
  const lang = await alternative.getAttribute('lang');
  await alternative.click();
  await p.locator('#hop[lang^="' + lang + '"]').waitFor();
  await p.keyboard.press('Escape');
  await p.locator(game).waitFor({state: 'hidden'});
  return lang;
}

// This delivers a browser action to the tab. It does not evaluate worker.js or inject game.js.
async function action(browser, page, id) {
  await page.bringToFront();
  const {targetInfos} = await browser.send('Target.getTargets', {filter: [{type: 'tab'}]});
  const tabs = targetInfos.filter(info => info.url === page.url());
  assert.equal(tabs.length, 1, 'Need one unambiguous tab');
  await browser.send('Extensions.triggerAction', {id, targetId: tabs[0].targetId});
}

async function timed(promise, label, ms = 12000) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Timeout: ' + label)), ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

async function install(ctx, browser, dir, expectedVersion, expectedId) {
  const {id} = await timed(browser.send('Extensions.loadUnpacked', {path: dir}), 'extension install');
  if (expectedId) assert.equal(id, expectedId);
  await ready(ctx, browser, id, expectedVersion);
  return id;
}

async function ready(ctx, browser, id, expectedVersion) {
  const list = async () => (await browser.send('Extensions.getExtensions')).extensions.filter(e => e.id === id);
  await until(async () => {
    const items = await list();
    return items.length === 1 && items[0].version === expectedVersion && items[0].enabled;
  }, 'Extension registration or version mismatch');
  await until(async () => {
    for (const worker of ctx.serviceWorkers()) {
      if (!worker.url().startsWith('chrome-extension://' + id + '/')) continue;
      try {
        if (await timed(worker.evaluate(() => chrome.runtime.getManifest().version), 'read manifest', 2000) === expectedVersion) return true;
      } catch { /* An update can replace the worker during this check. */ }
    }
  }, 'Extension background not ready');
}

async function round(p) {
  await playing(p);
  await p.keyboard.press('r');
  await playing(p);
  await drown(p);
  await p.locator('#continue').click();
  await playing(p);
  await p.locator(robot).click();
  await p.locator('#stop').waitFor();
  await p.keyboard.press('Escape');
  await p.locator(game).waitFor({state: 'hidden'});
  await p.keyboard.press('Escape');
  await stopped(p);
}

function monitor(ctx, online) {
  const events = [], pending = new Map(), violations = [], versions = [];
  const headers = [], receipts = new Map();
  const state = {events, versions, violations, headers, receipts, networkDown: false};
  ctx.on('request', req => {
    const url = req.url();
    if (url.endsWith('/favicon.ico') && req.headers().referer) violations.push('favicon referrer');
    if (url === homepage + 'version.json') versions.push(req.serviceWorker() ? 'extension' : 'site');
    if (url !== analytics || req.method() !== 'POST') return;
    headers.push(req.headerValue('cookie').then(value => {
      if (value) violations.push('analytics cookie');
    }).catch(() => violations.push('unreadable analytics headers')));
    let body;
    try { body = req.postDataJSON(); } catch { /* Invalid data is never written. */ }
    if (!body?.properties) return violations.push('missing event properties');
    const {uuid, distinct_id, event, properties} = body;
    const {channel, version} = properties;
    const detailed = ['site_visit', 'download_click', 'game_start'].includes(event);
    const allowed = ['channel', 'version', 'duration_seconds', '$process_person_profile',
      ...(detailed ? ['$browser', '$browser_version', '$os'] : ['$geoip_disable', '$ip'])];
    if (detailed) {
      if (!['Edge', 'Chrome', 'Other'].includes(properties.$browser)
        || (properties.$browser !== 'Other' && !Number.isInteger(properties.$browser_version))
        || !['macOS', 'Linux', 'Windows', 'Chrome OS'].includes(properties.$os))
        violations.push('unexpected browser or system');
    } else if (properties.$geoip_disable !== true || properties.$ip !== null) {
      violations.push('unexpected location enrichment');
    }
    const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
    const format = channel === 'manual' ? /^\d{1,10}(?:-\d{1,10}){3}$/ : guid;
    if (!guid.test(uuid) || !format.test(distinct_id) || !['home', 'demo', 'manual'].includes(channel)
      || !['site_visit', 'store_click', 'demo_click', 'download_click', 'releases_click', ...sequence].includes(event)
      || (version !== undefined && !/^\d{1,5}(?:\.\d{1,5}){0,3}$/.test(version)))
      return violations.push('invalid event fields');
    if (req.headers().referer || Object.keys(properties).some(k => !allowed.includes(k))
      || Object.keys(body).some(k => !['api_key', 'uuid', 'distinct_id', 'event', 'properties'].includes(k))
      || properties.$process_person_profile !== false)
      violations.push('unexpected analytics metadata');
    if (Boolean(req.serviceWorker()) !== (channel === 'manual')) violations.push('wrong analytics source');
    const row = {uuid, distinct_id, event, channel, version};
    events.push(row);
    pending.set(req, row);
    if (online) save('events.json', events);
  });
  ctx.on('response', res => {
    const row = pending.get(res.request());
    if (row && !receipts.get(row.uuid)?.ok) receipts.set(row.uuid, {ok: res.ok(), status: res.status()});
  });
  return state;
}

function unique(events) {
  const byId = new Map(), retried = new Set();
  for (const row of events) {
    if (byId.has(row.uuid)) {
      assert.deepEqual(row, byId.get(row.uuid), 'Changed retry fields');
      assert(!retried.has(row.uuid), 'More than one retry');
      retried.add(row.uuid);
    }
    byId.set(row.uuid, row);
  }
  return [...byId.values()];
}

async function assertRound(log, source) {
  const rows = () => unique(log.events).filter(e => e.channel === source && e.event.startsWith('game_'));
  await until(() => rows().length >= 4, source + ' missing events', 12000);
  const entries = rows();
  assert.deepEqual(entries.map(e => e.event), sequence);
  assert.equal(new Set(entries.map(e => e.distinct_id)).size, 1);
  assert.equal(new Set(entries.map(e => e.uuid)).size, 4);
  if (source === 'manual') assert(entries.every(e => e.version === version));
  assert.deepEqual(log.violations, []);
}

async function manual({ctx, browser, page, log, base, dir}) {
  const ext = path.join(dir, 'manual');
  unpack(path.join(packages, 'PageHop.zip'), ext);
  await page.goto(base);
  const id = await install(ctx, browser, ext, version, manualId);
  report.manualId = id;
  await page.reload();
  await page.locator('input').focus();
  const idle = Number(process.env.PAGEHOP_IDLE_SECONDS ?? 61);
  assert(Number.isFinite(idle) && idle >= 0);
  await delay(idle * 1000);
  report.idleSeconds = idle;
  await stopped(page);
  assert(await page.locator('input').evaluate(el => el === document.activeElement));
  assert.equal(log.events.length + log.versions.length, 0);
  passed('I07/G01 installed, no automatic injection, focus retained, no version or event request');
  await snap(page, 'before');
  await action(browser, page, id);
  await playing(page);
  await snap(page, 'injected');
  await round(page);
  await assertRound(log, 'manual');
  await until(() => log.versions.includes('extension'), 'Missing first version check');
  await snap(page, 'after');
  passed('G02/G07/G08/C05/C06/N02 action, R, water, revive, pause, resume, Esc, four events');
  await action(browser, page, id);
  await playing(page);
  await jump(page);
  await page.keyboard.press('p');
  await page.keyboard.press('p');
  await page.locator('input').click();
  await page.keyboard.type('test');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Backspace');
  assert.equal(await page.locator('input').inputValue(), 'tet');
  await page.locator('textarea').fill('test');
  await page.locator('select').selectOption({index: 1});
  await page.locator('[contenteditable]').fill('test');
  await action(browser, page, id);
  await playing(page);
  const lang = await language(page);
  await until(async () => {
    const worker = ctx.serviceWorkers().find(w => w.url().includes(id));
    const data = await worker.evaluate(() => chrome.storage.local.get('pagehop.language'));
    return data['pagehop.language'] === lang;
  }, 'Extension preference not persisted');
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  const second = await ctx.newPage();
  await second.goto(base + 'second');
  await action(browser, second, id);
  await playing(second);
  assert((await second.locator(game).getAttribute('lang')).startsWith(lang));
  await second.keyboard.press('Escape');
  await stopped(second);
  await second.close();
  await page.bringToFront();
  await playing(page);
  await page.keyboard.press('Escape');
  await stopped(page);
  assert.equal(await page.locator('input').inputValue(), 'tet');
  assert.equal(await page.locator('textarea').inputValue(), 'test');
  await page.locator('a').click();
  assert(page.url().endsWith('#anchor'));
  assert.equal(log.versions.length, 1);
  assert.notEqual(log.events[0].distinct_id, log.events[4].distinct_id);
  assert.deepEqual(log.violations, []);
  passed('G02/G04/C04/P02/P08/U04/N03 jump, input, single reset, language, independent tabs, links, cached version');
  const restricted = await ctx.newPage();
  await restricted.goto('chrome://version/');
  await action(browser, restricted, id);
  const worker = ctx.serviceWorkers().find(w => w.url().includes(id));
  await until(() => worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
    return (await chrome.action.getBadgeText({tabId:tab.id})) === '!';
  }), 'No restricted-page badge');
  await stopped(restricted);
  await restricted.close();
  passed('G03 restricted page refused with !');
  await browser.send('Extensions.uninstall', {id});
  assert(!(await browser.send('Extensions.getExtensions')).extensions.some(x => x.id === id));
  await page.reload();
  await stopped(page);
  passed('U05 uninstall and refresh');
}

async function offline({ctx, browser, page, dir, log, base}) {
  const kit = path.join(dir, 'kit');
  unpack(path.join(packages, 'Install-PageHop.zip'), kit);
  await ctx.setOffline(true);
  await page.goto(pathToFileURL(path.join(kit, '试玩.html')).href);
  assert(await page.evaluate(() => location.protocol === 'file:' && !navigator.onLine));
  await playing(page);
  await jump(page);
  await page.locator('#restart').click();
  await language(page);
  await snap(page, 'offline');
  await page.keyboard.press('Escape');
  await stopped(page);
  await page.locator('#restart').click();
  await playing(page);
  await page.keyboard.press('Escape');
  await stopped(page);
  assert.equal(log.versions.length + log.events.length, 0);
  passed('D04 file:// offline, jump, language, exit, restart, no update or analytics');
  await ctx.setOffline(false);
  await page.goto(base);
  const id = await install(ctx, browser, path.join(kit, 'PageHop'), version, manualId);
  await page.reload();
  log.networkDown = true;
  await ctx.setOffline(true);
  await action(browser, page, id);
  await playing(page);
  await jump(page);
  await until(() => log.events.length >= 2, 'Offline event retry not seen', 9000);
  assert.equal(log.events[0].uuid, log.events[1].uuid);
  await ctx.setOffline(false);
  log.networkDown = false;
  await delay(2000);
  assert.equal(log.events.length, 2);
  await page.keyboard.press('Escape');
  await stopped(page);
  passed('I09/N05 offline kit action, offline retry same UUID, no delayed start after reconnect');
}

async function store({ctx, browser, page, dir, log, base}) {
  const ext = path.join(dir, 'store');
  unpack(path.join(packages, 'PageHop-' + version + '-store.zip'), ext);
  await page.goto(base);
  const id = await install(ctx, browser, ext, version);
  await page.reload();
  await action(browser, page, id);
  await playing(page);
  await page.locator(robot).click();
  assert.equal(await page.locator('#home').getAttribute('href'), homepage + '#store');
  await page.locator('#stop').click();
  await stopped(page);
  await browser.send('Extensions.uninstall', {id});
  await page.reload();
  await stopped(page);
  await install(ctx, browser, ext, version, id);
  await page.reload();
  await action(browser, page, id);
  await playing(page);
  await page.keyboard.press('Escape');
  await stopped(page);
  assert.equal(log.versions.length + log.events.length, 0);
  passed('U05/C02/N01 store archive installed unpacked, #store, uninstall and reinstall, no manual network');
}

async function download(page, dir) {
  await page.locator('#guide-toggle').click();
  await page.locator('#setup-next').click();
  await page.locator('#setup-next').click();
  const downloading = page.waitForEvent('download');
  await page.locator('#archive').click();
  const archive = await downloading;
  assert.equal(archive.suggestedFilename(), 'PageHop.zip');
  const zip = path.join(dir, 'download.zip');
  await archive.saveAs(zip);
  report.download = digest(zip);
  assert(report.download === digest(path.join(packages, 'PageHop.zip')), 'Published ZIP differs from this build');
  passed('I05 download via real published guide matches working tree');
  return zip;
}

async function followHome(ctx, page, selector) {
  const [site] = await Promise.all([ctx.waitForEvent('page'), page.locator(selector).click()]);
  await site.waitForURL(homepage);
  await site.locator('#get-update').waitFor();
  assert.equal(await site.evaluate(() => document.referrer), '');
  return site;
}

async function upgrade({ctx, browser, page, dir, log, base}) {
  const edge = channel === 'msedge';
  let next = path.join(packages, 'PageHop.zip');
  if (delivery) {
    await page.goto(homepage);
    const detected = await page.locator('#browsers button[data-current]').getAttribute('data-browser');
    assert.equal(detected, edge ? 'edge' : 'chrome');
    assert(await page.locator('#get-update[hidden]').count());
    next = await download(page, dir);
    await page.locator('#drag-help summary').click();
    assert.match(await page.locator('#drag-help p').innerText(), /manifest\.json/);
    await snap(page, 'guide');
    passed('W05/W08 real browser detected, no update before installation, unzip help');
  }
  const ext = path.join(dir, 'upgrade');
  const old = JSON.parse(execFileSync(python, ['scripts/regression_old.py', ext]));
  report.previous = {version: old.version, commit: old.commit, sha256: old.sha256};
  await page.goto(base);
  const id = await install(ctx, browser, ext, old.version, manualId);
  await page.reload();
  await action(browser, page, id);
  await playing(page);
  await page.locator('#home.new').waitFor({state: 'attached'});
  if (delivery) {
    await page.locator(robot).click();
    const card = await followHome(ctx, page, '#home');
    await card.close();
    await page.bringToFront();
    await page.keyboard.press('Escape');
    await playing(page);
  }
  const lang = await language(page);
  await drown(page);
  await page.locator('#water-home').waitFor();
  await snap(page, 'old-water');
  passed('U01 older ' + old.version + ' has both update indicators');
  const site = delivery ? await followHome(ctx, page, '#water-home') : await ctx.newPage();
  await page.bringToFront();
  await page.locator('#quit').click();
  await stopped(page);
  await site.bringToFront();
  if (!delivery) await site.goto(homepage);
  await site.locator('#get-update').waitFor();
  await site.locator('#get-update').click();
  await site.locator('#steps[open]').waitFor();
  await snap(site, 'old-guide');
  if (!delivery) await site.close();
  passed(delivery ? 'C02/U01/U02 both home links, published update guide and messages'
    : 'U02 real extension messaging to locally replayed homepage and update guide');
  unpack(next, path.join(dir, 'next'));
  // Use the manager's Reload button. Some releases keep a command-line
  // install only for this process or hang on a second load of the same path.
  if (delivery) {
    // Playwright pins document.visibilityState in its own CDP session. Undo that
    // setting there (a second session cannot clear it) to test real tab switches.
    const session = site._connection.toImpl(site).delegate._mainFrameSession._client;
    await session.send('Emulation.setFocusEmulationEnabled', {enabled: false});
  }
  const manager = await ctx.newPage();
  await manager.goto(edge ? 'edge://extensions/' : 'chrome://extensions/');
  await manager.locator(edge ? '#dev-switch:visible' : '#devMode').click();
  const reload = edge ? manager.locator('fluent-button').filter({hasText: /^\s*(Reload|重新加载)\s*$/i})
    : manager.locator('extensions-item#' + id + ' #dev-reload-button');
  await reload.waitFor();
  if (delivery) {
    await until(() => site.evaluate(() => document.hidden), 'Homepage never went into the background');
    const toggle = edge ? manager.locator('fluent-switch.toggle-switch[aria-label*="PageHop"]')
      : manager.locator('extensions-item#' + id + ' #enableToggle');
    await toggle.click();
    await until(async () => (await browser.send('Extensions.getExtensions')).extensions
      .some(e => e.id === id && !e.enabled), 'Old version still enabled');
    await site.bringToFront();
    await until(() => site.evaluate(() => !document.hidden), 'Homepage never came back into view');
    await site.keyboard.press('Escape');
    await site.locator('#get-update').waitFor({state: 'hidden'});
    await site.reload();
    await site.locator('#get-update[hidden]').waitFor({state: 'attached'});
    await site.close();
    await manager.bringToFront();
    await toggle.click();
    await ready(ctx, browser, id, old.version);
    passed('U02 disabled old extension, published site cleared reminder on tab switch');
  }
  // Preserve the registered directory itself, but replace its entire contents.
  for (const item of fs.readdirSync(ext)) {
    if (item !== '_metadata') fs.rmSync(path.join(ext, item), {recursive: true});
  }
  fs.cpSync(path.join(dir, 'next'), ext, {recursive: true});
  await reload.click();
  await timed(ready(ctx, browser, id, version), 'upgraded extension registration');
  await manager.close();
  await page.bringToFront();
  await page.reload();
  await action(browser, page, id);
  await playing(page);
  await until(() => log.events.some(e => e.channel === 'manual' && e.version === version), 'New worker did not start');
  assert((await page.locator(game).getAttribute('lang')).startsWith(lang));
  const after = await ctx.newPage();
  await after.goto(homepage + '#update');
  await after.locator('#setup-status').filter({hasText: /up to date|已是最新版本/}).waitFor();
  await until(() => log.versions.filter(v => v === 'site').length >= 2, 'Homepage did not query upgraded extension');
  assert(await after.locator('#get-update').isHidden());
  await after.close();
  await page.bringToFront();
  assert.equal(await page.locator('#home.new').count(), 0);
  await drown(page);
  assert(await page.locator('#water-home').isHidden());
  await page.locator('#quit').click();
  await stopped(page);
  passed('U03 same path and ID upgraded to ' + version + ', language retained, both badges and site reminder cleared');
}

async function observeResponses(log) {
  const end = Date.now() + 8000;
  while (Date.now() < end && unique(log.events).some(e => !log.receipts.get(e.uuid)?.ok)) await delay(100);
}

async function published({ctx, browser, page, dir, log, base}) {
  await page.goto(homepage);
  const zip = await download(page, dir);
  await page.keyboard.press('Escape');
  await page.locator('a[href="demo.html"]').first().click();
  await page.waitForURL(homepage + 'demo.html');
  await page.locator('#demo-controls button').click();
  await round(page);
  await assertRound(log, 'demo');
  passed('D01/N02 published demo first run and events');
  // Keep the document alive to observe keepalive responses separately from ingestion.
  await observeResponses(log);
  await page.goto(base);
  const ext = path.join(dir, 'download');
  unpack(zip, ext);
  const id = await install(ctx, browser, ext, version, manualId);
  await page.reload();
  await action(browser, page, id);
  await round(page);
  await assertRound(log, 'manual');
  await observeResponses(log);
  const distinct = unique(log.events);
  report.attempts = log.events.length;
  report.requests = distinct.length;
  report.httpAccepted = distinct.filter(e => log.receipts.get(e.uuid)?.ok).length;
  report.noResponseObserved = distinct.filter(e => !log.receipts.has(e.uuid)).map(e => e.channel + '.' + e.event);
  report.rejected = [...log.receipts.values()].filter(e => !e.ok).map(e => e.status);
  assert.deepEqual(report.rejected, [], 'PostHog HTTP failures without a successful retry');
  assert.deepEqual(log.violations, []);
  assert.deepEqual(log.versions, ['extension']);
  assert.deepEqual(distinct.filter(e => e.channel === 'home').map(e => e.event).sort(),
    ['demo_click', 'download_click', 'site_visit']);
  assert.equal(report.requests, 12);
  passed('N02/N03 live manual extension and website requests, verify receipts and ingestion separately');
}

async function profile(chromium, base, test) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pagehop-'));
  let ctx;
  try {
    const args = ['--enable-unsafe-extension-debugging', '--disable-sync'];
    if (delivery) args.push('--host-resolver-rules=MAP *.posthog.com ~NOTFOUND');
    else if (!live) args.push('--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1');
    // Playwright uses a private pipe. No debug port, existing browser, or normal profile.
    ctx = await chromium.launchPersistentContext(path.join(dir, 'profile'), {
      channel, headless: true, chromiumSandbox: true, ignoreDefaultArgs: ['--disable-extensions'],
      args, viewport: {width: 1200, height: 800}, locale: 'en-US',
    });
    ctx.setDefaultTimeout(live || delivery ? 20000 : 6000);
    const page = ctx.pages()[0];
    const browser = await ctx.browser().newBrowserCDPSession();
    report.browser = ctx.browser().version();
    const log = monitor(ctx, live);
    if (!live) await ctx.route('**/*', async route => {
      const req = route.request();
      const url = req.url();
      if (url.startsWith(base) || url.startsWith('file:')) return route.continue();
      if (log.networkDown) return route.abort('internetdisconnected');
      if (url === analytics) return route.fulfill({status: 200, body: '{}'});
      if (delivery) return url.startsWith(homepage) && req.method() === 'GET' ? route.continue() : route.abort();
      if (url.startsWith(homepage)) {
        const rel = new URL(url).pathname.slice('/PageHop/'.length) || 'index.html';
        const file = path.resolve(root, 'work/home', rel);
        if (file.startsWith(path.join(root, 'work/home') + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile())
          return route.fulfill({path: file});
      }
      return route.abort();
    });
    const seconds = test === manual ? Number(process.env.PAGEHOP_IDLE_SECONDS ?? 61) : 0;
    await timed(test({ctx, browser, page, dir, base, log}), test.name,
      live || delivery ? 180000 : 45000 + seconds * 1000);
    await timed(Promise.all(log.headers), 'request headers');
    assert.deepEqual(log.violations, []);
  } finally {
    try {
      await timed(ctx?.close(), 'closing temporary profile', 20000);
    } finally {
      fs.rmSync(dir, {recursive: true, force: true, maxRetries: 3});
    }
  }
}

async function main() {
  fs.mkdirSync(output, {recursive:true});
  assert(['chrome', 'msedge', 'chromium'].includes(channel));
  assert(!delivery || (!live && channel !== 'chromium'));
  report.delivery = delivery;
  const chromium = require('../work/regression-tools/node_modules/playwright-core').chromium;
  const server = http.createServer((req, res) => {
    if (req.url === '/favicon.ico') return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(host);
  });
  await new Promise((resolve, reject) => server.on('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  report.errors = [];
  try {
    for (const test of live ? [published] : delivery ? [upgrade] : [manual, offline, upgrade, store]) {
      try {
        await profile(chromium, base, test);
      } catch (e) {
        const message = e.message.split('\n').slice(0, 3).join(' ').slice(0, 350);
        if (!report.browser && /executable doesn't exist|not found|not installed|distribution .* is not found/i.test(message)) throw e;
        report.errors.push({test: test.name, message});
        console.error(name, test.name, message);
      }
    }
  } finally {
    server.close();
  }
  return report.errors.length ? 1 : 0;
}

main().catch(e => {
  report.reason = e.message.split('\n')[0].slice(0, 280);
  console.error(name, report.reason);
  return 2;
}).then(code => {
  report.status = ['passed', 'failed', 'blocked'][code];
  report.finished = new Date();
  save(name + '.json', report);
  process.exitCode = code;
});
