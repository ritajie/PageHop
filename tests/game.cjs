const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('outputs/PageHop/game.js', 'utf8');
const start = require('node:fs').readFileSync('outputs/PageHop/start.js', 'utf8');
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
  setAttribute() {}, attachShadow: element, getContext: () => ({
    setTransform(){}, clearRect(){}, save(){}, restore(){}, translate(){}, scale(){}, rotate(){},
    fillRect(){}, beginPath(){}, rect(){}, clip(){}, fillText(){},
  }),
  getBoundingClientRect: () => rect,
  setPointerCapture(id) {this.capture=id;}, hasPointerCapture(id) {return this.capture===id;},
  releasePointerCapture() {delete this.capture;}, remove() {removed = true;},
  matches:()=>false, closest:()=>null, getAttribute:()=>null, hasAttribute:()=>false,
});
const rect = {left: 0, right: 16, top: 20, width: 16, height: 20};
const document = {
  documentElement: element(), createElement: element, createElementNS: element, adoptedStyleSheets: [],
  querySelectorAll: () => [],
  createRange: () => ({
    setStart(node,i) {this.startContainer=node;this.startOffset=i;},
    setEnd(node,i) {this.endContainer=node;this.endOffset=i;},
    toString() {return this.startContainer.data.slice(this.startOffset,this.endOffset);},
    getClientRects() {return [this.getBoundingClientRect()];},
    getBoundingClientRect() {
      if(!this.startContainer.nodeType)return rect;
      const left=320+this.startOffset*16, right=320+this.endOffset*16;
      return {left,right,width:right-left,top:218,bottom:238,height:20};
    },
    cloneRange() {return {...this};},
  }),
};
const CSS = {highlights: new Map()};
// Run the real handlers and advance requested frames on a controlled clock.
const setup = source.slice(0, source.lastIndexOf('\n};'));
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
  let pending;
  function runFrames(count) {
    for(let i=0;i<count;i++){
      const next=pending;
      assert.ok(next,'A frame must stay scheduled after the splash ends');
      pending=null;
      next(now+=50);
    }
  }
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
  assert.ok(card.children.includes(closeButton));
  assert.equal(closeButton.type,'button');
  assert.equal(closeButton.children.length,1);
  assert.equal(closeButton.children[0],cross);
  assert.ok(!closeButton.textContent);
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

  const pointer = (clientX,clientY=100) => ({clientX, clientY, pointerId:1, button:0,
    isPrimary:true, preventDefault(){}, stopPropagation(){}});
  handle.onpointerdown(pointer(100));
  handle.onpointerup(pointer(103));
  assert.equal(card.hidden,false);
  assert.equal(duration.textContent,'00:14');
  document.activeElement=closeButton;
  closeButton.onclick();
  assert.ok(card.hidden && document.activeElement===canvas);
  assert.equal(window.__pageHop_v1.state,'playing');
  handle.onpointerdown(pointer(100));
  handle.onpointerup(pointer(100));
  tick(46000);
  frame(performance.now());
  assert.equal(duration.textContent,'01:00');
  assert.equal(duration.dateTime,'PT60S');
  tick(3541000);
  frame(performance.now());
  assert.equal(duration.textContent,'01:00:01');
  handle.onpointerdown(pointer(100));
  // Drag completely through the bug in one event. First contact sets the direction.
  bugs[0]={x:180,y:84,kind:'worm',facing:-1};
  handle.onpointermove(pointer(280));
  assert.equal(bugs.length,0);
  assert.equal(knockouts[0].kind,'worm');
  assert.equal(knockouts[0].y,84);
  assert.ok(knockouts[0].vx>0);
  assert.equal(window.__pageHop_v1.score,1);
  assert.equal(quip.time,lang==='en'?'Break time · 3601s':'划水 3601 秒');
  handle.onpointerup(pointer(100));
  assert.equal(card.hidden,true);
  reset();
  assert.equal(knockouts.length,0);
  assert.equal(score,0);
  x=100;y=100;
  bugs[0]={x:300,y:84,kind:'fly',facing:1};
  touchBug(bugs[0],x,y);
  assert.ok(bugs[0]);
  fire();
  for(let i=0;i<40;i++)effects(1/120);
  assert.equal(shots.length,0);
  assert.equal(bugs.length,0);
  assert.equal(knockouts[0].kind,'fly');
  assert.ok(knockouts[0].vx>0);
  assert.equal(score,1);

  // The blast must actually carry the robot away even with Right held down.
  reset();
  ground={a:0,b:800,h:260};platforms=[ground];
  x=220;y=260;
  bugs[0]={x:380,y:y-foot,kind:'bombardier',facing:-1,ledge:ground};
  wander(bugs[0]);keys.add('ArrowRight');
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
  assert.equal(knockback,0);assert.equal(gas,null);assert.equal(bugs.length,0);

  // A single pointer move can cross the whole warning zone between frames.
  ground={a:0,b:800,h:260};platforms=[ground];
  x=560;y=260;
  bugs[0]={x:380,y:y-foot,kind:'bombardier',facing:1,ledge:ground};
  wander(bugs[0]);
  handle.onpointerdown(pointer(x,y-16));
  handle.onpointermove(pointer(180,y-16));
  handle.onpointerup(pointer(180,y-16));
  for(let i=0;i<48 && bugs[0] && !knockback;i++)simulate();
  assert.ok(bugs[0] && !score && x>bugs[0].x && vx>0 && vy<0 && !drag,'fast frontal drag');
  reset();

  // A wall can block horizontal knockback. The robot must still rise clear.
  ground={a:0,b:800,h:260};platforms=[ground];
  x=15;y=260;vx=255;
  bugs[0]={x:34,y:y-foot,kind:'bombardier',facing:-1,ledge:ground};
  wander(bugs[0]);keys.add('ArrowRight');simulate();
  const firstBurst=gas;
  for(let i=0;i<15;i++)simulate();
  assert.ok(firstBurst && gas===firstBurst && y<245 && bugs[0] && !score);
  reset();

  const html=document.documentElement;
  html.textContent='字'.repeat(24);
  html.firstChild={nodeType:3,data:html.textContent,length:24,parentElement:html,isConnected:true};
  scan();

  // A feeding beetle turns back to its food after each burst. Holding Right
  // must not sneak through, even starting one step away at full speed.
  ground=platforms[0];x=588;y=ground.h;vx=255;
  const defender=bugs[0]={x:612,y:y-foot,kind:'bombardier',facing:-1,ledge:ground};
  startMeal(bugs[0],foodAt(food[0],bugs[0].x-11));keys.add('ArrowRight');
  let repels=0;
  for(let i=0;i<480 && bugs[0];i++){
    const incoming=vx>0;
    simulate();
    if(incoming && vx<0)repels++;
  }
  assert.ok(bugs[0]===defender && score===0 && repels>=3,'consecutive frontal rushes');
  reset();

  // Removing a sibling must not interrupt a drag or redirect it to another bug.
  const mother=bugs[0]={kind:'aphid',x:420,y:ledges[0].h-foot,facing:1,ledge:ledges[0],birthAt:age};
  breed(mother);
  const nymph=bugs[1];
  draw();
  assert.notEqual(nymph.handle,mother.handle);
  nymph.handle.onpointerdown(pointer(nymph.x,nymph.y));
  nymph.handle.onpointermove(pointer(390,nymph.y));
  shots.push({x:365,y:mother.y,dx:680});
  effects(.1);
  assert.equal(bugs.length,1);
  assert.equal(bugs[0],nymph);
  assert.equal(heldBug,nymph);
  assert.equal(knockouts.length,1);
  nymph.handle.onpointerup(pointer(410,nymph.y));
  assert.ok(!heldBug && nymph.ledge && nymph.x===410);
  // A shot during a press must release capture before the handle is removed.
  nymph.handle.onpointerdown(pointer(nymph.x,nymph.y));
  shots.push({x:400,y:nymph.y,dx:680});
  effects(.02);
  assert.ok(!press && !nymph.handle.hasPointerCapture(1));
  assert.equal(knockouts.length,2);
  assert.equal(knockouts[1].young,true);
  reset();
  assert.equal(bugs.length+knockouts.length+score,0);

  // Drowning pauses the clock but the same bug keeps eating on the page.
  const row=ledges[0];
  const crawler=bugs[0]={kind:'ant',x:628,y:row.h-foot,facing:1,ledge:row,scrollX:0,scrollY:0};
  const previous=foodAt(food[0],328);
  startMeal(bugs[0],previous);previous.arrival-=biteTime+1;bite(bugs[0],previous);scan();
  const meal=foodAt(food[0],bugs[0].x+11);
  startMeal(bugs[0],meal);
  score=3;x=100;y=H-1;vy=200;ground=null;
  runFrames(1);
  assert.ok(dead && handle.hidden && !bugs[0].handle.hidden);
  const paused=activeMs();
  dirty=true;
  runFrames(44);
  assert.equal(activeMs(),paused);
  assert.equal(bugs[0].target,meal);
  assert.ok(meal.stage>=2 && holes.has(meal.range));

  // A tiny movement opens the shared card beside the bug, even after drowning.
  card.offsetWidth=164;card.offsetHeight=120;
  bugs[0].handle.onpointerdown(pointer(bugs[0].x,bugs[0].y));
  bugs[0].handle.onpointerup(pointer(bugs[0].x+4,bugs[0].y));
  assert.equal(card.hidden,false);
  assert.equal(duration.dateTime,'PT'+Math.floor(paused/1000)+'S');
  assert.ok(parseFloat(card.style.left)>400 && Math.abs(parseFloat(card.style.top)+60-bugs[0].y)<5);
  closeButton.onclick();
  assert.ok(card.hidden && activeMs()===paused);
  assert.equal(window.__pageHop_v1.state,'dead');
  bugs[0].handle.onpointerdown(pointer(bugs[0].x,bugs[0].y));
  bugs[0].handle.onpointerup(pointer(bugs[0].x,bugs[0].y));
  assert.equal(card.hidden,false);
  assert.equal(bugs[0].target,meal);
  document.activeElement=search;
  toolbarClick();
  assert.ok(!dead && card.hidden && document.activeElement===canvas);
  assert.equal(bugs[0],crawler);assert.equal(bugs[0].target,meal);
  assert.ok(holes.has(previous.range) && holes.has(meal.range) && score===3 && eaten===1);
  runFrames(2);
  assert.ok(!handle.hidden && activeMs()===paused+100);

  // Only crossing the threshold releases the partial bite. Transport is safe
  // even across the robot, and putting the bug down must not open the card.
  bugs[0].handle.onpointerdown(pointer(bugs[0].x,bugs[0].y));
  bugs[0].handle.onpointermove(pointer(bugs[0].x-5,bugs[0].y));
  assert.ok(bugs[0].held && !bugs[0].target && !holes.has(meal.range));
  bugs[0].handle.onpointermove(pointer(x,y-16));
  dirty=true;
  runFrames(1);
  assert.equal(bugs[0],crawler);assert.equal(score,3);
  bugs[0].handle.onpointerup(pointer(370,row.h-foot));
  assert.ok(!bugs[0].held && !bugs[0].falling && card.hidden && !bugs[0].handle.hasPointerCapture(1));
  assert.equal(bugs[0].x,370);assert.equal(bugs[0].y,bugs[0].ledge.h-foot);
  bugs[0].handle.onpointerdown(pointer(bugs[0].x,bugs[0].y));
  bugs[0].handle.onpointermove(pointer(200,150));
  bugs[0].handle.onpointercancel(pointer(200,150));
  assert.ok(!bugs[0].held && bugs[0].falling && !bugs[0].handle.hasPointerCapture(1) && card.hidden);

  // A fly can still be moved after drowning and must abandon its old curve.
  bugs[0]={kind:'fly',x:200,y:150,facing:1};
  setFlight(bugs[0],260,200,null);
  draw();
  const oldFlight=bugs[0].flight;
  drown();
  bugs[0].handle.onpointerdown(pointer(200,150));
  bugs[0].handle.onpointermove(pointer(430,130));
  bugs[0].handle.onpointerup(pointer(430,130));
  assert.ok(!bugs[0].held && !bugs[0].falling && card.hidden && bugs[0].flight!==oldFlight);
  assert.equal(bugs[0].x,430);
  // If the only line is occupied, revive beside the bug, without a free kill.
  const only=platforms[0];
  bugs[0].x=(only.a+only.b)/2;bugs[0].y=only.h-foot;
  toolbarClick();
  assert.equal(ground,only);
  assert.ok(Math.abs(x-bugs[0].x)>45);
  runFrames(1);
  assert.equal(score,3);assert.equal(bugs[0].kind,'fly');
  html.firstChild=null;
  reset();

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
    scrollX:0, scrollY:0, location:{}, runFrames,
    toolbarClick:()=>vm.runInNewContext(source+'\n'+start,{window}),
    cancelAnimationFrame() {pending=null;}, requestAnimationFrame(fn) {pending=fn;return 1;},
    getComputedStyle: el => el.firstChild?{display:'block',visibility:'visible'}:{display:'none'},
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
console.log('languages, shared card, clock, robot and bug drags, drowning and revival, contact, shooting, text effects and cleanup passed');
