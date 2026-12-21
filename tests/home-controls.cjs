const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const document = { activeElement: null };
function element(children = []) {
  return {
    hidden: false,
    dataset: {},
    handlers: {},
    addEventListener(type, callback) { this.handlers[type] = callback; },
    setAttribute(name, value) { this[name] = value; },
    contains(target) { return target === this || children.some(child => child.contains(target)); },
    querySelectorAll() { return children; },
    focus() { document.activeElement = this; },
    dispatchEvent(event) { this.handlers[event.type]?.(event); },
  };
}
const zh = element();
zh.dataset.language = 'zh';
const en = element();
en.dataset.language = 'en';
const list = element([zh, en]);
const toggle = element();
const control = element();
const menu = element([toggle, list, control]);
const nodes = { 'language-menu': menu, 'language-toggle': toggle, 'language-options': list, language: control };
Object.assign(document, element([menu]), { getElementById: id => nodes[id] });
list.hidden = true;
let render;
const locale = { subscribe(callback) { render = callback; render('zh'); } };
const changes = [];
control.addEventListener('change', event => {
  changes.push([control.value, event.bubbles]);
  render(control.value);
});
vm.runInNewContext(fs.readFileSync('web/assets/home.js', 'utf8'), {
  document, window: { __pageHopLocale: locale }, Event,
});
assert.equal(zh['aria-pressed'], 'true');
assert.equal(en['aria-pressed'], 'false');
menu.handlers.pointerenter({ pointerType: 'touch' });
assert.equal(list.hidden, true, 'Touch uses the button instead of hover');
toggle.handlers.click();
assert.equal(list.hidden, false);
document.handlers.click({ target: element() });
assert.equal(list.hidden, true, 'Clicking outside dismisses the menu');
menu.handlers.pointerenter({ pointerType: 'mouse' });
assert.equal(list.hidden, false, 'Mouse hover opens immediately');
assert.equal(toggle['aria-expanded'], 'true');
menu.handlers.pointerleave();
assert.equal(list.hidden, true);

function key(key) {
  let prevented = false;
  menu.handlers.keydown({ key, preventDefault() { prevented = true; } });
  return prevented;
}
toggle.focus();
assert.equal(key('ArrowDown'), true);
assert.equal(list.hidden, false);
assert.equal(document.activeElement, zh);
menu.handlers.pointerleave();
assert.equal(list.hidden, false, 'Mouse movement must not hide a keyboard-focused option');
key('ArrowUp');
assert.equal(document.activeElement, en);
key('Home');
assert.equal(document.activeElement, zh);
key('End');
assert.equal(document.activeElement, en);
en.handlers.click();
assert.deepEqual(changes, [['en', true]], 'Selection uses the existing locale change event');
assert.equal(en['aria-pressed'], 'true');
assert.equal(zh['aria-pressed'], 'false');
assert.equal(list.hidden, true);
assert.equal(toggle['aria-expanded'], 'false');
assert.equal(document.activeElement, toggle);
key('ArrowUp');
assert.equal(document.activeElement, en);
key('Escape');
assert.equal(list.hidden, true);
assert.equal(document.activeElement, toggle);
toggle.handlers.click();
menu.handlers.focusout({ relatedTarget: en });
assert.equal(list.hidden, false);
menu.handlers.focusout({ relatedTarget: null });
assert.equal(list.hidden, true);
render('zh');
assert.equal(zh['aria-pressed'], 'true', 'External locale updates also update the menu');
console.log('Homepage language hover, touch, keyboard, dismissal and locale synchronization passed');
