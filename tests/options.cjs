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
const chrome = {storage: {local}, runtime: {id: 'test'}};
const controls = {autoStart: {disabled: true}, status: {}};
run('options', {chrome, document: {getElementById: id => controls[id]}});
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
  console.log('options, cross-tab updates, startup race and failed save passed');
}
test().catch(error => {console.error(error); process.exitCode = 1;});
