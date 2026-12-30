// Run only scripts from the ZIP. Preloading usage.js here would hide broken imports.
const assert = require('node:assert/strict');
const {createHash, webcrypto} = require('node:crypto');
const vm = require('node:vm');
const gamePage = require('./game-page.cjs');
const name = process.argv[2];
const {manifest, scripts} = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const firefox = name.endsWith('-Firefox.zip');
const chromium = !firefox && !name.endsWith('-Safari.zip');
const tick = () => new Promise(resolve => setImmediate(resolve));

function run(file, context) {
  assert.ok(scripts[file], 'Missing packaged script: ' + file);
  return vm.runInContext(scripts[file], context, {filename: file});
}

async function play({incognito = false, consent = true} = {}) {
  const {context: page} = gamePage('en');
  const {window, document} = page;
  const requests = [], events = {};
  const listen = key => ({addListener(fn) { events[key] = fn; }});
  const sender = {id: 'pagehop', frameId: 0, tab: {id: 1, incognito, url: 'https://private.example/'}};
  const api = {
    runtime: {id: sender.id, getManifest: () => manifest,
      onStartup: listen('startup'), onInstalled: listen('installed'), onMessage: listen('message')},
    action: {onClicked: listen('click'), setBadgeText({text}) { assert.equal(text, ''); }},
    permissions: {onRemoved: listen('removed'), async getAll() {
      return {data_collection: firefox && consent ? ['technicalAndInteraction'] : []};
    }},
    scripting: {async executeScript({files}) {
      let result;
      for (const file of files) result = run(file, page);
      await result;
    }},
  };
  const background = vm.createContext({
    [chromium ? 'chrome' : 'browser']: api,
    crypto: webcrypto, AbortController, setTimeout, clearTimeout,
    navigator: {userAgent: 'Macintosh ' + (firefox ? 'Firefox/145.1' :
      chromium ? 'Chrome/142.0' : 'Version/18.4 Safari/605.1')},
    async fetch(url, options) {
      if (url === 'https://ritajie.github.io/PageHop/version.json' && !options.body) {
        return {ok: true, json: async () => ({version: manifest.version})};
      }
      requests.push({url, options});
      return {status: 200};
    },
  });
  if (chromium) {
    background.importScripts = (...files) => files.forEach(file => run(file, background));
    run(manifest.background.service_worker, background);
  } else {
    for (const file of manifest.background.scripts) run(file, background);
  }

  page.crypto = webcrypto;
  window.chrome.runtime = {...api.runtime, sendMessage(message) {
    return new Promise(resolve => {
      if (!events.message(message, sender, resolve)) resolve();
    });
  }};
  page[chromium ? 'chrome' : 'browser'] = window.chrome;
  if (!chromium) delete window.chrome;
  window.addEventListener = (type, fn) => { events[type] = fn; };
  function press(code) {
    events.keydown({type: 'keydown', code, composedPath: () => [document.activeElement],
      preventDefault() {}, stopImmediatePropagation() {}});
  }

  // Inspect after each action so a missing, duplicate or delayed event fails
  // at the step that caused it. The extension deliberately catches fetch errors.
  const uuids = new Set();
  async function expectEvent(event, duration) {
    await tick();
    if (incognito || !consent) {
      assert.equal(requests.length, 0, incognito ? 'Private tab' : 'Firefox without consent');
      return;
    }
    assert.equal(requests.length, 1, 'Expected exactly one request for ' + event);
    const {url, options} = requests.shift();
    assert.equal(url, 'https://eu.i.posthog.com/i/v0/e/');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['Content-Type'], 'application/json');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.redirect, 'error');
    const row = JSON.parse(options.body);
    assert.deepEqual(Object.keys(row).sort(), ['api_key', 'distinct_id', 'event', 'properties', 'uuid']);
    assert.equal(row.event, event);
    // Pin the public PageHop project token independently of the packaged code.
    assert.equal(createHash('sha256').update(row.api_key).digest('hex'),
      '7d42c3ace01f8f87894742ac7725db87e4ab67a49e44742321f2ef88f29c4c5b', 'Wrong PostHog project');
    assert.match(row.uuid, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
    assert.ok(!uuids.has(row.uuid), 'Reused event UUID');
    uuids.add(row.uuid);
    assert.match(row.distinct_id, /^\d{1,10}(?:-\d{1,10}){3}$/);
    const properties = {channel: 'manual', version: manifest.version, $process_person_profile: false};
    if (event === 'game_start') {
      properties.$browser = firefox ? 'Firefox' : chromium ? 'Chrome' : 'Safari';
      properties.$browser_version = firefox ? 145 : chromium ? 142 : 18;
      properties.$os = 'macOS';
    }
    if (firefox || event !== 'game_start') Object.assign(properties, {$geoip_disable: true, $ip: null});
    if (event === 'game_end') properties.duration_seconds = duration;
    assert.deepEqual(row.properties, properties);
    return row.distinct_id;
  }

  await tick();
  assert.equal(requests.length, 0, 'Background startup must be silent');
  await events.click(sender.tab);
  const game = window.__pageHop_v1;
  assert.equal(game.state, 'playing');
  const id = await expectEvent('game_start');
  press('KeyR');
  assert.equal(await expectEvent('game_restart'), id);
  page.runFrames(32);
  assert.equal(game.state, 'dead');
  press('Enter');
  assert.equal(game.state, 'playing');
  assert.equal(await expectEvent('game_revive'), id);
  press('Escape');
  assert.equal(window.__pageHop_v1, undefined);
  assert.equal(await expectEvent('game_end', Math.round(game.elapsed)), id);

  if (!incognito && consent) {
    await events.click(sender.tab);
    const next = await expectEvent('game_start');
    assert.notEqual(next, id, 'A new game on the same page needs a fresh ID');
    press('Escape');
    assert.equal(await expectEvent('game_end', 0), next);
  }
}

// Node can exit with an unresolved Promise if e.g. the toolbar never finishes.
process.exitCode = 1;
(async () => {
  await play();
  await play({incognito: true});
  if (firefox) await play({consent: false});
  console.log(name + ' packaged game events and privacy checks passed');
  process.exitCode = 0;
})().catch(error => {
  console.error(name, error);
});
