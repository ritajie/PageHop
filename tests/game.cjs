const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('outputs/PageHop/game.js', 'utf8');
let now = 0, removed = false, armed = false;
const window = {addEventListener() {}, __pageHopArm() {armed = true;}};
class Observer { observe() {} disconnect() {} }
const search = {tagName: 'INPUT'};
const element = () => ({
  focus({preventScroll}) {
    assert.equal(preventScroll, true);
    assert.equal(this.tabIndex, -1);
    document.activeElement = this;
  },
  getBoundingClientRect: () => rect,
  style: {}, append() {}, setAttribute() {}, attachShadow: element, getContext: () => ({}),
  setPointerCapture() {}, hasPointerCapture: () => false, remove() {removed = true;},
});
const rect = {left: 0, right: 16, top: 20, width: 16, height: 20};
const document = {
  documentElement: element(), createElement: element, adoptedStyleSheets: [],
  querySelectorAll: () => [],
  createRange: () => ({
    setStart() {}, setEnd() {}, getClientRects: () => [rect],
    getBoundingClientRect: () => rect, cloneRange() {return this;},
  }),
};
const CSS = {highlights: new Map()};
// Run the real handlers with a fixed viewport in place of the animation loop.
const setup = source.slice(0, source.indexOf("  on('keydown',input)"));
document.activeElement = search;
vm.runInNewContext(setup + `
  assert.equal(document.activeElement, canvas);
  W=800; H=600; dirty=false; x=100; y=100;
  tick(12000);
  assert.equal(activeMs(), 0);
  control();
  tick(9000);
  assert.equal(activeMs(), 5000);
  control();
  tick(2000);
  pauseClock();
  tick(3000);
  assert.equal(activeMs(), 7000);
  assert.equal(timeJoke(1800001), timeJoke(3600000));

  // Returning to the search field hands the arrow keys back to the page.
  function rightArrow(type) {
    let handled = false;
    input({type, code:'ArrowRight', composedPath:()=>[document.activeElement],
      preventDefault(){handled=true;}, stopImmediatePropagation(){}});
    return handled;
  }
  document.activeElement = search;
  assert.equal(rightArrow('keydown'), false);
  window.__pageHopStart();
  assert.equal(document.activeElement, canvas);
  assert.equal(rightArrow('keydown'), true);
  assert.ok(keys.has('ArrowRight'));
  assert.equal(rightArrow('keyup'), true);
  x=100; y=100;

  const pointer = clientX => ({clientX, clientY:100, pointerId:1, button:0,
    isPrimary:true, preventDefault(){}, stopPropagation(){}});
  handle.onpointerdown(pointer(100));
  handle.onpointerup(pointer(103));
  assert.equal(card.hidden,false);
  assert.equal(duration.textContent,'00:07');
  handle.onpointerdown(pointer(100));
  coin={x:180,y:84};
  handle.onpointermove(pointer(280));
  assert.equal(coin,null);
  assert.equal(bursts.length,1);
  assert.equal(quip.time,'划水 7 秒');
  handle.onpointerup(pointer(100));
  assert.equal(card.hidden,true);
  assert.equal(bursts.length,1);
  coin={x:300,y:84};
  collect();
  assert.ok(coin);

  const node={isConnected:true,data:'跳',parentElement:{isContentEditable:true}};
  const line={node,start:0,end:1,top:20,a:0,b:16};
  const shot={x:8,dx:680};
  assert.equal(breakText(line,shot),false);
  node.parentElement.isContentEditable=false;
  assert.equal(breakText(line,shot),true);
  assert.equal(holes.size,1);
  assert.equal(bits.length,16);
  assert.equal(node.data,'跳');
  stopButton.onclick();
  assert.equal(holes.size+cuts.size+bits.length,0);
};
window.__pageHopStart();`, {
  assert, window, document, CSS, AbortController, Highlight: Set, search,
  CSSStyleSheet: class {replaceSync() {}}, MutationObserver: Observer, ResizeObserver: Observer,
  scrollX:0, scrollY:0, location:{}, cancelAnimationFrame() {}, requestAnimationFrame() {},
  getComputedStyle: () => ({display:'none'}),
  performance:{now: () => now}, tick: ms => {now += ms;},
}, {timeout: 2000});
assert.equal(window.__pageHop_v1, undefined);
assert.equal(CSS.highlights.size, 0);
assert.equal(document.adoptedStyleSheets.length, 0);
assert.ok(removed && armed);
console.log('clock, click vs drag, coin sweep, text effects and cleanup passed');
