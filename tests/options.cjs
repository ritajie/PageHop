const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const run = (file, context) => vm.runInNewContext(
  fs.readFileSync('outputs/PageHop/' + file + '.js', 'utf8'), context);
const listeners = [];
let saved = false;
const local = {
  onChanged: {addListener: fn => listeners.push(fn)},
  get: async defaults => ({autoStart: saved ?? defaults.autoStart}),
  async set({autoStart}) {
    saved = autoStart;
    for (const fn of listeners) fn({autoStart: {newValue: saved}});
  },
};
function setupOptions(locale) {
  const messages = require('../outputs/PageHop/_locales/' + locale + '/messages.json');
  assert.equal(messages.extensionName.message, locale === 'zh_CN' ? 'PageHop · 路小跳' : 'PageHop');
  const i18n = {getUILanguage: () => locale.replace('_','-'), getMessage: key => messages[key].message};
  const chrome = {storage: {local}, runtime: {id: 'test'}, i18n};
  const controls = {autoStart: {disabled: true}, status: {}, label: {}, hint: {}};
  run('options', {chrome, document: {documentElement:{}, getElementById: id => controls[id]}});
  return {chrome, controls};
}
const {chrome, controls} = setupOptions('zh_CN');
const english = setupOptions('en').controls;
function tab(location = {}) {
  const events = new Map();
  const target = {
    addEventListener: (key, fn) => events.set(key, fn),
    removeEventListener: key => events.delete(key),
  };
  const timers = new Map();
  const window = {...target, chrome};
  run('idle', {window, chrome, location, performance: {now: () => 0},
    document: {...target, hasFocus: () => true},
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout: fn => timers.delete(fn)});
  return {window, timers, events};
}
async function test() {
  for (const url of ['https://pagehop.orange-flute-6729.chatgpt.site/', 'https://ritajie.github.io/PageHop/']) {
    const demo = tab(new URL(url));
    assert.equal(demo.window.__pageHopArm, undefined);
  }
  const a = tab(), b = tab();
  await new Promise(resolve => setImmediate(resolve));
  const toggle = controls.autoStart;
  assert.equal(toggle.checked, false);
  assert.equal(toggle.disabled, false);
  assert.match(controls.label.textContent, /自动启动/);
  assert.match(english.label.textContent, /60 seconds/);
  assert.equal(a.events.size, 0);
  toggle.checked = true;
  await toggle.onchange();
  for (const page of [a,b]) {
    assert.deepEqual([...page.timers.values()], [60000]);
    assert.ok(page.events.has('mousemove'));
  }
  // A change during the initial read must win over the stale value.
  const c = tab();
  b.window.__pageHop_v1 = {state: 'playing'};
  toggle.checked = false;
  await toggle.onchange();
  assert.equal(saved, false);
  assert.equal(b.window.__pageHop_v1.state, 'playing');
  for (const page of [a,b,c]) {
    page.window.__pageHopArm();
    assert.equal(page.timers.size, 0);
    assert.equal(page.events.size, 0);
  }
  local.set = async () => { throw Error('storage unavailable'); };
  toggle.checked = true;
  await toggle.onchange();
  assert.equal(toggle.checked, false);
  assert.match(controls.status.textContent, /保存失败/);
  await english.autoStart.onchange();
  assert.match(english.status.textContent, /save changes/);
  console.log('options, cross-tab updates, startup race and failed save passed');
}
test().catch(error => {console.error(error); process.exitCode = 1;});
