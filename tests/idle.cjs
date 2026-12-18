const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let now = 0, timer = 0, focused = true, starts = 0;
const events = {};
const tasks = new Map();
const addEventListener = (event, fn) => { events[event] = fn; };
const document = {hasFocus: () => focused, hidden: false, addEventListener};
const window = {
  addEventListener,
  __pageHopStart(options) {
    assert.equal(options.idle,true);
    starts++;
    window.__pageHop_v1 = {state: 'playing'};
  },
};

function advance(ms) {
  const end = now + ms;
  while (tasks.size) {
    assert.equal(tasks.size, 1);
    const [id, {fn, due}] = tasks.entries().next().value;
    if (due > end) break;
    now = due;
    tasks.delete(id);
    fn();
  }
  now = end;
}

vm.runInNewContext(fs.readFileSync('outputs/PageHop/idle.js', 'utf8'), {
  window, document, performance: {now: () => now},
  clearTimeout: id => tasks.delete(id),
  setTimeout(fn, delay) {
    tasks.set(++timer, {fn, due: now + delay});
    return timer;
  },
});

for (const type of ['keydown', 'keyup', 'mousemove', 'mousedown', 'mouseup', 'click',
  'auxclick', 'contextmenu', 'wheel', 'pointermove', 'pointerdown', 'pointerup', 'dragover']) {
  advance(59999);
  assert.equal(starts, 0);
  events[type]({isTrusted: true});
}
advance(59999);
assert.equal(starts, 0);
events.mousemove({isTrusted: false});
advance(1);
assert.equal(starts, 1);
advance(120000);
assert.equal(starts, 1);

delete window.__pageHop_v1;
window.__pageHopArm();
advance(59999);
focused = false;
events.blur();
advance(90000);
assert.equal(starts, 1);
focused = true;
events.focus();
advance(59999);
document.hidden = true;
events.visibilitychange();
advance(120000);
assert.equal(starts, 1);
document.hidden = false;
events.visibilitychange();
advance(59999);
assert.equal(starts, 1);
advance(1);
assert.equal(starts, 2);
window.__pageHop_v1.state = 'dead';
events.focus();
advance(120000);
assert.equal(starts, 2);
delete window.__pageHop_v1;
window.__pageHopArm();
advance(60000);
assert.equal(starts, 3);
console.log('idle timer, focus, activity, duplicate start and death checks passed');
