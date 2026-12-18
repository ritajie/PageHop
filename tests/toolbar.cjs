const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const manifest = require('../outputs/PageHop/manifest.json');

let click;
const calls = [];
const badges = [];
const titles = [];
const messages = require('../outputs/PageHop/_locales/en/messages.json');
const chrome = {
  i18n: {getMessage: key => messages[key].message},
  action: {
    onClicked: { addListener(fn) { click = fn; } },
    setBadgeText({text}) { badges.push(text); },
    setTitle({title}) { titles.push(title); },
  },
  scripting: {
    executeScript({target, files}) {
      if (target.tabId === 2) throw new Error('Restricted page');
      calls.push([target.tabId, ...files]);
    },
  },
};
vm.runInNewContext(fs.readFileSync('outputs/PageHop/' + manifest.background.service_worker, 'utf8'), {chrome});

async function test() {
  assert.ok(!manifest.action.default_popup);
  await click({id: 1});
  await click({id: 2});
  assert.deepEqual(calls, [[1, 'game.js', 'start.js']]);
  assert.deepEqual(badges, ['', '!']);
  assert.match(titles[0], /regular web page/);
  console.log('toolbar launch and restricted page passed');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
