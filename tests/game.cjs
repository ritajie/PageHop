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
  style: {}, isConnected:true, children:[], append(...items) { this.children.push(...items); },
  setAttribute() {}, attachShadow: element, getContext: () => ({setTransform(){}}),
  getBoundingClientRect: () => rect,
  setPointerCapture() {}, hasPointerCapture: () => false, remove() {removed = true;},
});
const rect = {left: 0, right: 16, top: 20, width: 16, height: 20};
const document = {
  documentElement: element(), createElement: element, createElementNS: element, adoptedStyleSheets: [],
  querySelectorAll: () => [],
  createRange: () => ({
    setStart() {}, setEnd() {}, getClientRects: () => [rect],
    getBoundingClientRect: () => rect, cloneRange() {return this;},
  }),
};
const CSS = {highlights: new Map()};
// Run the real handlers with a fixed viewport in place of the animation loop.
const setup = source.slice(0, source.indexOf("  on('keydown',input)"));
vm.runInNewContext(source,{window});
window.navigator={language:'en-GB',systemLanguage:'zh-CN'};
assert.equal(window.__pageHopLanguage(),'en');
window.chrome={i18n:{getUILanguage:()=>'zh-TW'}};
assert.equal(window.__pageHopLanguage(),'zh');
delete window.chrome;
window.navigator={language:'fr',languages:['fr','en-US'],systemLanguage:'zh'};
assert.equal(window.__pageHopLanguage(),'en');
window.navigator={systemLanguage:'en-US'};
assert.equal(window.__pageHopLanguage(),'en');
function testGame(lang, firstInput) {
  now=0; removed=false; armed=false;
  const listeners=new Map();
  window.addEventListener=(type,fn,{signal})=>{
    if(!listeners.has(type))listeners.set(type,[]);
    listeners.get(type).push({fn,signal});
  };
  function dispatch(type,isTrusted) {
    for(const {fn,signal} of listeners.get(type)||[]) {
      if(!signal.aborted)fn({type,isTrusted});
    }
  }
  window.navigator={language:lang,systemLanguage:lang==='en'?'zh':'en'};
  document.activeElement = search;
  vm.runInNewContext(setup + `
  assert.equal(document.activeElement, canvas);
  if(idle){
    assert.ok(greeting.textContent.includes(lang==='en'?'idle for a minute':'一分钟没动了，路小跳'));
    tick(120000);
    dispatch('mousemove',false);
    assert.equal(activeMs(),0);
    assert.equal(window.__pageHop_v1.seconds,'0');
    assert.ok(greeting);
    if(firstInput==='reset')window.__pageHopStart();
    else dispatch(firstInput,true);
    assert.equal(greeting,null);
    assert.equal(activeMs(),0);
    tick(1500);
    dispatch('mousemove',true);
    tick(10000);
    assert.equal(activeMs(),11500);
    stop();
    return;
  }
  assert.equal(greeting,null);
  W=800; H=600; dirty=false; x=100; y=100;
  assert.equal(card.hidden,true);
  assert.ok(card.children.includes(repo));
  assert.ok(!root.children.includes(repo));
  assert.equal(card.children[0],lang==='en'?'Break time':'划水时间');
  assert.equal(stopButton.textContent,lang==='en'?'Stop game':'停止游戏');
  assert.equal(repo.title,lang==='en'?'View PageHop on GitHub':'在 GitHub 查看路小跳');
  for (let s=0;s<=1801;s++) {
    const joke=timeJoke(s*1000);
    assert.equal(/[一-龥]/.test(joke),lang==='zh');
    assert.doesNotMatch(joke,/[{}]|undefined/);
  }
  assert.equal(repo.href,'https://github.com/ritajie/PageHop');
  assert.equal(repo.target,'_blank');
  assert.equal(repo.rel,'noopener noreferrer');
  tick(12000);
  assert.equal(activeMs(),12000);
  drown();
  tick(9000);
  assert.equal(activeMs(),12000);
  reset();
  tick(2000);
  assert.equal(activeMs(),14000);
  reset();
  assert.equal(activeMs(),14000);
  x=100; y=100;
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
  assert.equal(duration.textContent,'00:14');
  tick(46000);
  frame(performance.now());
  assert.equal(duration.textContent,'01:00');
  assert.equal(duration.dateTime,'PT60S');
  tick(3541000);
  frame(performance.now());
  assert.equal(duration.textContent,'01:00:01');
  handle.onpointerdown(pointer(100));
  // Drag completely through the bug in one event. First contact sets the direction.
  bug={x:180,y:84,kind:'worm',facing:-1};
  handle.onpointermove(pointer(280));
  assert.equal(bug,null);
  assert.equal(fallen.kind,'worm');
  assert.equal(fallen.y,84);
  assert.ok(fallen.vx>0);
  assert.equal(window.__pageHop_v1.score,1);
  assert.equal(quip.time,lang==='en'?'Break time · 3601s':'划水 3601 秒');
  handle.onpointerup(pointer(100));
  assert.equal(card.hidden,true);
  reset();
  assert.equal(fallen,null);
  assert.equal(score,0);
  x=100;y=100;
  bug={x:300,y:84,kind:'fly',facing:1};
  touchBug(x,y);
  assert.ok(bug);
  fire();
  for(let i=0;i<40;i++)effects(1/120);
  assert.equal(shots.length,0);
  assert.equal(bug,null);
  assert.equal(fallen.kind,'fly');
  assert.ok(fallen.vx>0);
  assert.equal(score,1);

  // The blast must actually carry the robot away even with Right held down.
  reset();
  ground={a:0,b:800,h:260};platforms=[ground];
  x=220;y=260;
  bug={x:380,y:y-foot,kind:'bombardier',facing:-1,ledge:ground};
  wander();keys.add('ArrowRight');
  function simulate(){
    const oldX=x,oldY=y;
    step(1/120);advanceBug(oldX,oldY,1/120);
  }
  for(let i=0;i<80&&!gas;i++)simulate();
  assert.ok(gas && knockback>0 && !ground);
  const launchX=x;
  for(let i=0;i<24;i++)simulate();
  assert.ok(x<launchX-65 && y<240 && score===0);
  reset();
  assert.equal(knockback,0);assert.equal(gas,null);assert.equal(bug,null);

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
window.__pageHopStart(firstInput?{idle:true}:undefined);`, {
    lang, firstInput, dispatch, assert, window, document, CSS, AbortController, Highlight: Set, search,
    innerWidth:800, innerHeight:600, devicePixelRatio:1,
    CSSStyleSheet: class {replaceSync() {}}, MutationObserver: Observer, ResizeObserver: Observer,
    scrollX:0, scrollY:0, location:{}, cancelAnimationFrame() {}, requestAnimationFrame() {},
    getComputedStyle: () => ({display:'none'}),
    performance:{now: () => now}, tick: ms => {now += ms;},
  }, {timeout: 2000});
  assert.equal(window.__pageHop_v1, undefined);
  assert.equal(CSS.highlights.size, 0);
  assert.equal(document.adoptedStyleSheets.length, 0);
  assert.ok(removed && armed);
}
testGame('en');
testGame('zh');
for(const input of ['mousemove','pointerdown','keydown','wheel','reset']){
  testGame(input==='keydown'?'en':'zh',input);
}
console.log('languages, card, clock, click vs drag, bug contact and shooting, text effects and cleanup passed');
