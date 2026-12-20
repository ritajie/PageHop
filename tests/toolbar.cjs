const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const manifest = require('../outputs/PageHop/manifest.json');
const en = require('../outputs/PageHop/_locales/en/messages.json');
const zh = require('../outputs/PageHop/_locales/zh_CN/messages.json');
const worker = fs.readFileSync('outputs/PageHop/' + manifest.background.service_worker, 'utf8');

async function test(variant) {
  const calls = [], badges = [], titles = [], events = {};
  const listen = name => ({addListener(fn) { events[name] = fn; }});
  const prefs = {};
  const api = {
    i18n: {getMessage: key => en[key].message},
    storage: {local: {get: async () => prefs}, onChanged: listen('change')},
    runtime: {getURL: path => 'local://' + path, onStartup: listen('startup'), onInstalled: listen('install')},
    action: {
      onClicked: listen('click'),
      setBadgeText({text}) { badges.push(text); },
      setTitle({tabId, title}) { titles.push([tabId, title]); },
    },
    scripting: {
      executeScript({target, files}) {
        if (target.tabId === 2) throw new Error('Restricted page');
        calls.push([target.tabId, ...files]);
      },
    },
  };
  const context = variant === 'chrome' ? {chrome: api} : {browser: api, chrome: {}};
  context.fetch = async url => {
    const file = url.match(/^local:\/\/_locales\/(en|zh_CN)\/messages\.json$/);
    return {json: async () => file[1] === 'en' ? en : zh};
  };
  vm.runInNewContext(worker, context);
  assert.deepEqual(calls, [], 'Loading the worker must not inject the game');
  await events.click({id: 1});
  await events.click({id: 2});
  assert.deepEqual(calls, [[1, 'language.js', 'game.js', 'start.js']]);
  assert.deepEqual(badges, ['', '!']);
  assert.deepEqual(titles.pop(), [2, en.restricted.message]);
  prefs['pagehop.language'] = 'zh';
  await events.change({'pagehop.language': {newValue:'zh'}}, 'local');
  assert.deepEqual(titles.pop(), [undefined, zh.actionTitle.message]);
  await events.startup();
  assert.deepEqual(titles.pop(), [undefined, zh.actionTitle.message]);
  await events.click({id: 2});
  assert.deepEqual(titles.pop(), [2, zh.restricted.message]);
  delete prefs['pagehop.language'];
  await events.change({'pagehop.language': {oldValue:'zh'}}, 'local');
  assert.deepEqual(titles.pop(), [undefined, en.actionTitle.message]);
  assert.equal(calls.length,1);

  // A worker restarted with the previous manifest must still register the toolbar.
  delete api.storage;
  delete events.click;
  vm.runInNewContext(worker, {...context});
  await events.click({id: 3});
  assert.deepEqual(calls.at(-1), [3, 'language.js', 'game.js', 'start.js']);
}
assert.ok(!manifest.action.default_popup);
Promise.all(['chrome','browser'].map(test)).then(()=>{
  console.log('Toolbar launch, localized titles and restricted pages passed');
}).catch(error => { console.error(error); process.exitCode = 1; });
