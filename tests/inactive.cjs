const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const extension = path.join(__dirname, '../outputs/PageHop');
const manifest = JSON.parse(fs.readFileSync(path.join(extension, 'manifest.json'), 'utf8'));
const game = fs.readFileSync(path.join(extension, 'game.js'), 'utf8');

function checkManifest(value) {
  assert.equal(value.manifest_version, 3, 'Keep the Chrome background worker suspendable');
  assert.deepEqual(value.background, {service_worker: 'manual.js'}, 'Do not preload game code in the background');
  assert.deepEqual([...value.permissions].sort(), ['activeTab', 'scripting', 'storage'], 'Review new background capabilities');
  for (const key of ['content_scripts', 'host_permissions', 'optional_host_permissions', 'optional_permissions']) {
    assert.equal((value[key] || []).length, 0, `${key} must not enable automatic page access`);
  }
}

// Observe attempts instead of throwing from mocks: try/catch must not conceal a
// forbidden side effect. Never run scheduled callbacks or open real connections.
function inspect(source, variant, page = false) {
  const effects = [];
  const clicks = [];
  function capability(name) {
    return new Proxy(function () {}, {
      get(_target, key) {
        if (key === 'then') return undefined;
        return capability(`${name}.${String(key)}`);
      },
      apply(_target, _receiver, args) {
        effects.push(name);
        if (name === 'api.runtime.getManifest') return manifest;
        if (name === 'api.action.onClicked.addListener') clicks.push(args[0]);
      },
      construct() {
        effects.push(`new ${name}`);
        return {};
      },
      set(_target, key) {
        effects.push(`set ${name}.${String(key)}`);
        return true;
      },
    });
  }
  const api = capability('api');
  const globals = variant === 'chrome' ? {chrome: api} : {browser: api, chrome: capability('unusedChrome')};
  for (const name of [
    'setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback', 'queueMicrotask',
    'addEventListener', 'postMessage', 'importScripts', 'fetch',
    'Worker', 'SharedWorker', 'MessageChannel', 'WebSocket', 'EventSource', 'XMLHttpRequest',
    'MutationObserver', 'ResizeObserver', 'IntersectionObserver', 'PerformanceObserver',
  ]) globals[name] = capability(name);
  for (const name of ['indexedDB', 'caches', 'navigator', 'localStorage']) globals[name] = capability(name);
  for (const name of ['onmessage', 'onconnect', 'onfetch', 'oninstall', 'onactivate']) {
    Object.defineProperty(globals, name, {
      configurable: true,
      get: () => null,
      set: () => effects.push(`set ${name}`),
    });
  }
  if (page) globals.document = capability('document');
  const context = vm.createContext(globals, {microtaskMode: 'afterEvaluate'});
  vm.runInContext(`globalThis.self = globalThis; ${page ? 'globalThis.window = globalThis;' : ''}`, context);
  // Drain native Promise jobs too, so deferred initialization is checked. The
  // timeout catches runaway initialization; it is not a CPU performance budget.
  vm.runInContext(source, context, {timeout: 1000});
  return {effects, clicks, context};
}

const registrations = [
  'api.runtime.onStartup.addListener',
  'api.runtime.onInstalled.addListener',
  'api.storage.onChanged.addListener',
  'api.action.onClicked.addListener',
];
function checkWorker(source, variant) {
  const {effects, clicks} = inspect(source, variant);
  assert.deepEqual(effects, registrations,
    'Only register toolbar and language listeners; no timers, page hooks, API work or network');
  assert.equal(clicks.length, 1);
  assert.equal(typeof clicks[0], 'function');
}

function checkGame(source, variant) {
  const {effects, context} = inspect(source, variant, true);
  assert.deepEqual(effects, [], 'Loading game definitions must not start rendering, observers or page work');
  assert.equal(typeof context.__pageHopStart, 'function');
  assert.equal(context.__pageHop_v1, undefined, 'Only an explicit start may create a game');
}

checkManifest(manifest);
const worker = fs.readFileSync(path.join(extension, 'worker.js'), 'utf8');
const manual = fs.readFileSync(path.join(extension, manifest.background.service_worker), 'utf8');
const version = fs.readFileSync(path.join(extension, 'version.js'), 'utf8');
assert.match(manual, /importScripts\('worker.js', 'version.js', 'usage.js'\)/);
assert.deepEqual(manifest.externally_connectable, {matches: ['https://ritajie.github.io/PageHop/*']});
for (const variant of ['chrome', 'browser']) {
  checkWorker(worker, variant);
  const {effects} = inspect(worker + version + fs.readFileSync(path.join(extension, 'usage.js'), 'utf8') + manual, variant);
  assert.deepEqual(effects, [...registrations, 'importScripts', 'api.runtime.getManifest',
    'api.runtime.onMessage.addListener',
    'api.runtime.onMessageExternal.addListener'], 'Manual builds must also stay idle until an explicit request');
  checkGame(game, variant);
}

// Regression examples ensure these guards detect representative mistakes,
// including guarded APIs, swallowed exceptions and Promise-deferred work.
const baseline = 'const api = globalThis.browser ?? chrome;' + registrations.map(fn=>fn+'(() => {});').join('');
const regressions = [
  ['immediate injection', "api.scripting.executeScript({target:{tabId:1},files:['game.js','start.js']});"],
  ['caught injection', 'try { api.scripting.executeScript({}); } catch {}'],
  ['dynamic content script', 'api.scripting.registerContentScripts([]);'],
  ['interval polling', 'setInterval(() => {}, 1000);'],
  ['delayed work', 'setTimeout(() => {}, 60000);'],
  ['guarded timer', "if (typeof setInterval === 'function') setInterval(() => {}, 1000);"],
  ['microtask scheduling', 'queueMicrotask(() => {});'],
  ['animation loop', 'requestAnimationFrame(() => {});'],
  ['alarms', "api.alarms.create('poll', {periodInMinutes:1});"],
  ['tab updates', 'api.tabs.onUpdated.addListener(() => {});'],
  ['tab activation', 'api.tabs.onActivated.addListener(() => {});'],
  ['page navigation', 'api.webNavigation.onCompleted.addListener(() => {});'],
  ['duplicate startup listener', 'api.runtime.onStartup.addListener(() => {});'],
  ['extension installation', 'api.runtime.onInstalled.addListener(() => {});'],
  ['persistent connection', "api.runtime.connect({name:'keep-alive'});"],
  ['network request', "fetch('https://example.invalid/telemetry');"],
  ['network channel', "new WebSocket('wss://example.invalid');"],
  ['child worker', "new Worker('game.js');"],
  ['script preload', "importScripts('game.js');"],
  ['worker event hook', "self.addEventListener('message', () => {});"],
  ['worker event property', 'self.onmessage = () => {};'],
  ['deferred injection', 'Promise.resolve().then(() => api.scripting.executeScript({}));'],
  ['nested deferred injection', 'Promise.resolve().then(() => Promise.resolve().then(() => api.scripting.executeScript({})));'],
];
for (const variant of ['chrome', 'browser']) {
  checkWorker(baseline, variant);
  for (const [name, extra] of regressions) {
    assert.throws(() => checkWorker(baseline + extra, variant),
      /Only register toolbar/, `${variant}: missed ${name}`);
  }
  for (const [name, extra] of [
    ['eager canvas', "document.createElement('canvas');"],
    ['page event hook', "window.addEventListener('scroll', () => {});"],
    ['page property mutation', "document.documentElement.innerHTML = '';"],
    ['DOM observer', 'new MutationObserver(() => {});'],
    ['animation', 'requestAnimationFrame(() => {});'],
    ['deferred page scan', "Promise.resolve().then(() => document.querySelectorAll('*'));"],
  ]) {
    assert.throws(() => checkGame(game + '\n' + extra, variant),
      /Loading game definitions/, `${variant}: missed ${name}`);
  }
}
for (const [key, value] of [
  ['content_scripts', [{matches: ['<all_urls>'], js: ['game.js']}]],
  ['host_permissions', ['<all_urls>']],
  ['optional_host_permissions', ['<all_urls>']],
  ['optional_permissions', ['alarms']],
  ['permissions', [...manifest.permissions, 'tabs']],
  ['background', {service_worker: 'worker.js', scripts: ['game.js']}],
]) {
  assert.throws(() => checkManifest({...manifest, [key]: value}), assert.AssertionError,
    `Missed manifest regression: ${key}`);
}
console.log('Inactive extension: toolbar-only injection, lazy game setup and regression guards passed');
