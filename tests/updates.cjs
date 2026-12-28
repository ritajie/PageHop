const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = name => fs.readFileSync('outputs/PageHop/' + name, 'utf8');
const manifest = JSON.parse(script('manifest.json'));
const home = 'https://ritajie.github.io/PageHop/';
const session = {};
let now = 1000, requests = [], latest = '65535.1';
function worker() {
  const events = {};
  const on = name => ({addListener(fn) { events[name] = fn; }});
  const chrome = {
    storage: {
      session: {get: async () => session, set: async data => Object.assign(session, data)},
      onChanged: on('storage'),
    },
    runtime: {
      id: 'manual', getManifest: () => manifest,
      onStartup: on('startup'), onInstalled: on('installed'),
      onMessage: on('internal'), onMessageExternal: on('external'),
    },
    action: {onClicked: on('click')},
  };
  const context = vm.createContext({
    chrome, AbortController, setTimeout, clearTimeout, Date: {now: () => now},
    importScripts(...files) {
      for (const file of files) vm.runInContext(script(file), context);
    },
    async fetch(url, options) {
      requests.push({url, options});
      if (latest === null) throw new Error('offline');
      return {ok: true, json: async () => ({version: latest})};
    },
  });
  vm.runInContext(script(manifest.background.service_worker), context);
  const check = () => new Promise(resolve => {
    const asyncReply = events.internal('pagehop.check', {id: 'manual', tab: {id: 1}}, resolve);
    assert.equal(asyncReply, true);
  });
  return {events, check, compare: vm.runInContext('PageHopVersion.compare', context)};
}

async function test() {
  const {events, check, compare} = worker();
  assert.equal(compare('1.10', '1.9.9'), 1);
  assert.equal(compare('1.2', '1.2.0.0'), 0);
  assert.equal(compare('1.2.3.1', '1.2.4'), -1);
  for (const bad of [null, 10, '1.02', '1.2-beta', '0.0', '1.2.3.4.5', '65536', '1.', {}, '1\n']) {
    assert.equal(compare(bad, '1'), undefined);
    assert.equal(compare('1', bad), undefined);
  }
  const sender = {url: home, frameId: 0};
  const forbidden = () => assert.fail('Unexpected reply');
  for (const other of [{id: 'other'}, {frameId: 1}, {url: home + 'demo.html'},
    {url: 'https://other.github.io/PageHop/'}, {url: 'https://ritajie.github.io/'}]) {
    events.external('pagehop.version', {...sender, ...other}, forbidden);
  }
  events.external('pagehop.check', sender, forbidden);
  events.internal('pagehop.check', {id: 'other', tab: {}}, forbidden);
  let answer;
  events.external('pagehop.version', sender, value => { answer = value; });
  assert.deepEqual({...answer}, {version: manifest.version});
  assert.equal(requests.length, 0, 'The site cannot trigger a worker check');
  const results = await Promise.all([check(), check()]);
  assert.ok(results.every(result => result.available));
  assert.equal(requests.length, 1);
  const [{url, options}] = requests;
  assert.equal(url, home + 'version.json');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(options.redirect, 'error');
  const restarted = worker();
  await restarted.check();
  assert.equal(requests.length, 1, 'Worker suspension must not reset the throttle');
  now += 6 * 3600000;
  latest = null;
  assert.ok((await restarted.check()).available, 'An offline retry should keep the previous reminder');
  now += 15 * 60000;
  latest = manifest.version;
  assert.equal((await restarted.check()).available, false);
  assert.equal(requests.length, 3);
  now += 6 * 3600000;
  latest = 'invalid';
  assert.equal((await restarted.check()).available, false);

  let launched = 0, resolve, updates = [];
  const window = {__pageHopStart() { launched++; }, __pageHop_v1: {setUpdate(...args) { updates.push(args); }}};
  const runtime = {getManifest: () => manifest, sendMessage: () => new Promise(done => { resolve = done; })};
  window.chrome = {runtime};
  vm.runInNewContext(script('start.js'), {window});
  assert.equal(launched, 1);
  assert.equal(updates.length, 0);
  resolve({available: true});
  await new Promise(done => setImmediate(done));
  assert.deepEqual(updates, [[true, '']]);
  vm.runInNewContext(script('start.js'), {window});
  delete window.__pageHop_v1;
  resolve({available: true});
  await new Promise(done => setImmediate(done));
  assert.equal(updates.length, 1, 'Ignore a reply after the player exits');
  window.__pageHop_v1 = {setUpdate(...args) { updates.push(args); }};
  runtime.getManifest = () => ({background: {scripts: ['worker.js', 'version.js', 'manual.js']}});
  runtime.sendMessage = async () => ({available: true});
  vm.runInNewContext(script('start.js'), {window});
  await new Promise(done => setImmediate(done));
  assert.deepEqual(updates.at(-1), [true, '#update']);
  runtime.getManifest = () => ({background: {service_worker: 'worker.js'}});
  runtime.sendMessage = forbidden;
  vm.runInNewContext(fs.readFileSync('scripts/store-start.js','utf8'), {window});
  assert.deepEqual(updates.at(-1), [false, '#store']);
}
test().then(() => console.log('Version ordering, homepage messages, launch-only checks and session caching passed'));
