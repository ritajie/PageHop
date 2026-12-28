const assert = require('node:assert/strict');
const vm = require('node:vm');
const script = file => require('node:fs').readFileSync('outputs/PageHop/'+file, 'utf8');
const source = script('game.js');
const insectScenarios = require('node:fs').readFileSync(__dirname+'/scenarios/insects.js','utf8');
assert.match(source, /button:focus-visible,header a:focus-visible/);
const language = script('language.js');
const start = script('start.js');
let now = 0, removed = false;
const window = {addEventListener() {}};
class Observer { observe() {} disconnect() {} }
const search = {tagName: 'INPUT'};
const element = () => ({
  focus({preventScroll}) {
    assert.equal(preventScroll, true);
    if(this.type!=='button')assert.equal(this.tabIndex, -1);
    document.activeElement = this;
  },
  style: {setProperty(name,value){this[name]=value;}}, isConnected:true, children:[], append(...items) { this.children.push(...items); },
  classList: {
    names:new Set(),
    toggle(name,on) { if(on)this.names.add(name);else this.remove(name); },
    remove(name) { this.names.delete(name); },
    contains(name) { return this.names.has(name); },
  },
  setAttribute(name,value) {this[name]=value;}, attachShadow: element, getContext: () => ({
    frames:0, fills:new Set(), clearRect(){this.frames++;this.fills.clear();}, fill(){this.fills.add(this.fillStyle);},
    setTransform(){}, save(){}, restore(){}, translate(){}, scale(){}, rotate(){},
    fillRect(){}, beginPath(){}, rect(){}, clip(){}, fillText(){}, roundRect(){}, stroke(){}, arc(){},
    measureText:()=>({width:16,actualBoundingBoxAscent:14,actualBoundingBoxDescent:2}),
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
async function testToolbar(context) {
  let click;
  const event = {addListener() {}};
  const chrome = {
    runtime: {onStartup:event, onInstalled:event},
    action: {onClicked:{addListener(fn){click=fn;}}, setBadgeText({text}){assert.equal(text,'');}},
    scripting: {
      async executeScript({files}) {
        let result;
        for (const file of files) result=vm.runInContext(script(file),context,{filename:file});
        await result;
      },
    },
  };
  vm.runInNewContext(script('worker.js'),{chrome});
  await click({id:1});
  const game=window.__pageHop_v1;
  assert.equal(game.state,'playing');
  assert.ok(window.__pageHopLocale);
  const rounds=[];
  game.onRound=(action,elapsed)=>rounds.push([action,elapsed]);
  context.runFrames(1);
  await click({id:1});
  assert.equal(window.__pageHop_v1,game);
  game.restart(false);
  game.stop();
  assert.deepEqual(rounds.map(([action])=>action),['restart','revive','stop']);
  assert.ok(rounds.every(([,elapsed])=>elapsed===game.elapsed&&elapsed>0));
}
async function testGame(lang) {
  now=0; removed=false;
  let pending;
  function runFrames(count,interval=50) {
    for(let i=0;i<count;i++){
      const next=pending;
      assert.ok(next,'A frame must stay scheduled after the splash ends');
      pending=null;
      next(now+=interval);
    }
  }
  const signals=[];
  window.addEventListener=(_type,_fn,{signal})=>signals.push(signal);
  const layoutObservers=new Set();
  if(lang==='en'){
    window.PerformanceObserver=class {
      static supportedEntryTypes=['layout-shift'];
      constructor(notify) {this.notify=notify;}
      observe({type}) {assert.equal(type,'layout-shift');layoutObservers.add(this);}
      disconnect() {layoutObservers.delete(this);}
    };
  }else delete window.PerformanceObserver;
  window.navigator={language:lang,systemLanguage:lang==='en'?'zh':'en'};
  document.activeElement = search;
  const listeners=new Set();
  window.chrome={storage:{
    local:{get:async()=>({}),set:async()=>{},remove:async()=>{}},
    onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)},
  }};
  const context = vm.createContext({
    lang, assert, window, document, CSS, AbortController, Highlight: Set, search, layoutObservers,
    innerWidth:800, innerHeight:600, devicePixelRatio:1,
    CSSStyleSheet: class {replaceSync() {}}, MutationObserver: Observer, ResizeObserver: Observer,
    scrollX:0, scrollY:0, location:{}, runFrames,
    toolbarClick:()=>vm.runInNewContext(language+'\n'+source+'\n'+start,{window,document},{microtaskMode:'afterEvaluate'}),
    cancelAnimationFrame() {pending=null;}, requestAnimationFrame(fn) {pending=fn;return 1;},
    getComputedStyle: el => el.firstChild?{display:'block',visibility:'visible'}:{display:'none'},
    performance:{now: () => now},
  });
  // An older toolbar worker injects only game.js and start.js into its isolated world.
  delete window.__pageHopLocale;
  vm.runInContext(source+'\n'+start,context);
  const legacyGame=window.__pageHop_v1;
  assert.equal(legacyGame.state,'playing');
  runFrames(1);
  vm.runInContext(source+'\n'+start,context);
  assert.equal(window.__pageHop_v1,legacyGame);
  legacyGame.stop();
  assert.equal(pending,null);
  await testToolbar(context);
  assert.equal(pending,null);
  assert.equal(listeners.size,0);
  now=0; removed=false;

  vm.runInNewContext(language,{window,document},{microtaskMode:'afterEvaluate'});
  vm.runInContext(setup + `
  assert.equal(document.activeElement, canvas);
  assert.equal(jumpHeight,72);
  const initialJumpHeight=jumpHeight;
  W=800; H=600; dirty=false; x=100; y=100;
  assert.equal(layoutObservers.size,lang==='en'?1:0);
  for(const observer of layoutObservers){
    observer.notify();
    assert.ok(dirty,'Injected CSS can shift text without a DOM mutation');
    dirty=false;
  }
  assert.equal(card.hidden,true);
  card.offsetWidth=268;card.offsetHeight=357;
  assert.deepEqual([...card.children],[cardHeader,pad,guide,stopButton]);
  assert.deepEqual([...cardHeader.children],[title,home,globe,languageMenu,repo,closeButton]);
  assert.equal(home.href,'https://ritajie.github.io/PageHop/');
  assert.equal(home.target,'_blank');
  assert.equal(home.rel,'noopener noreferrer');
  assert.deepEqual([...title.children],[logo,brand]);
  assert.equal(brand.textContent,lang==='en'?'PageHop':'路小跳');
  assert.deepEqual([...pad.children].map(cap=>cap.children[1].textContent),
    lang==='en'?['Jump','Left','Drop','Right']:['跳跃','左移','跳下','右移']);
  assert.deepEqual([...guide.children].map(row=>row.children[0].children[0].textContent),
    lang==='en'?['Shoot','Restart','Close menu']:['发射','重开','收起弹窗']);
  assert.deepEqual([...guide.children].map(row=>row.children[1].children[0].children.at(-1)),['Option','R','Esc']);
  assert.deepEqual([...keycaps.keys()],['ArrowUp','ArrowLeft','ArrowDown','ArrowRight','AltLeft','AltRight','KeyR','Escape']);
  assert.ok(!('seconds' in window.__pageHop_v1));
  assert.equal(closeButton.type,'button');
  assert.equal(closeButton.children.length,1);
  assert.ok(!closeButton.textContent);
  assert.ok(!root.children.includes(repo));
  assert.equal(stopButton.textContent,lang==='en'?'Stop game':'停止游戏');
  assert.equal(repo.title,lang==='en'?'View PageHop on GitHub':'在 GitHub 查看路小跳');
  for(const quote of quotes)assert.equal(/[一-龥]/.test(quote),lang==='zh');
  assert.equal(repo.href,'https://github.com/ritajie/PageHop');
  assert.equal(repo.target,'_blank');
  assert.equal(repo.rel,'noopener noreferrer');
  assert.ok(recovery.hidden);
  recovery.offsetWidth=128;
  x=15;
  drown();
  assert.equal(parseFloat(recovery.style.left),8);
  assert.equal(splashes.length,1);
  assert.equal(splashes[0].x,x);
  assert.ok(splashes[0].drops.length<66);
  reset();
  assert.ok(recovery.hidden && !splashes.length);
  assert.equal(jumpHeight,initialJumpHeight);

  // Returning to the search field hands the arrow keys back to the page.
  function keyEvent(type,code,modifiers={}) {
    let handled = false;
    input({type,code,...modifiers,composedPath:()=>[document.activeElement],
      preventDefault(){handled=true;}, stopImmediatePropagation(){}});
    return handled;
  }
  document.activeElement = search;
  assert.equal(keyEvent('keydown','ArrowRight'),false);
  assert.equal(keyEvent('keydown','AltLeft',{altKey:true}),false);
  window.__pageHopStart();
  assert.equal(document.activeElement, canvas);
  for(const pendingScan of [false,true]){
    dirty=pendingScan;
    for(const visible of [true,false]){
      keyEvent('keydown','KeyP');
      keyEvent('keyup','KeyP');
      assert.equal(show,visible);
      assert.equal(dirty,pendingScan,'P must not schedule or cancel a layout scan');
    }
  }
  assert.equal(keyEvent('keydown','ArrowRight'),true);
  assert.ok(keys.has('ArrowRight'));
  assert.equal(keyEvent('keyup','ArrowRight'),true);
  assert.equal(keyEvent('keydown','KeyJ'),false);
  assert.equal(keyEvent('keydown','AltLeft',{altKey:true,metaKey:true}),false);
  assert.equal(keyEvent('keydown','AltRight',{altKey:true,ctrlKey:true}),false);
  assert.equal(keyEvent('keydown','AltRight',{altKey:true,key:'AltGraph'}),false);
  assert.equal(keyEvent('keydown','ArrowLeft',{altKey:true}),false);
  assert.equal(shots.length,0);
  for(const code of ['AltLeft','AltRight']){
    x=100;y=100;
    assert.ok(keyEvent('keydown',code,{altKey:true,key:'Alt'}));
    assert.equal(shots.length,1);
    assert.ok(keyEvent('keydown','ArrowRight',{altKey:true}));
    assert.ok(keyEvent('keydown','ArrowUp',{altKey:true}));
    assert.ok(buffer>0 && keys.has('ArrowRight'));
    assert.equal(keyEvent('keydown','KeyR',{altKey:true}),false);
    assert.ok(keyEvent('keyup','ArrowUp',{altKey:true}));
    assert.ok(keyEvent('keyup','ArrowRight',{altKey:true}));
    for(let i=0;i<20;i++)effects(1/120);
    assert.equal(shots.length,2);
    assert.ok(keyEvent('keyup',code,{altKey:false}));
    for(let i=0;i<20;i++)effects(1/120);
    assert.equal(shots.length,2);
    reset();
  }
  x=100; y=100;

  const pointer = (clientX,clientY=100) => ({clientX, clientY, pointerId:1, button:0,
    isPrimary:true, preventDefault(){}, stopPropagation(){}});
  handle.onpointerdown(pointer(100));
  handle.onpointerup(pointer(103));
  assert.equal(card.hidden,false);
  assert.equal(card.style['--tip-x'],'0');
  assert.equal(card.style['--tip-angle'],'135deg');
  const game=window.__pageHop_v1;
  const [zhButton,enButton]=languageMenu.children;
  assert.deepEqual([zhButton.children[0],enButton.children[0]],['简体中文','English']);
  assert.ok(languageMenu.hidden);
  assert.equal(globe['aria-expanded'],'false');
  globe.onclick();
  assert.ok(!languageMenu.hidden);
  assert.equal(globe['aria-expanded'],'true');
  assert.equal(enButton['aria-pressed'],String(lang==='en'));
  (lang==='en'?zhButton:enButton).onclick({isTrusted:true});
  assert.ok(languageMenu.hidden && document.activeElement===globe);
  assert.equal(zhButton['aria-pressed'],String(lang==='en'));
  assert.equal(card.hidden,false);
  assert.equal(card.lang,lang==='en'?'zh-CN':'en');
  assert.equal(stopButton.textContent,lang==='en'?'停止游戏':'Stop game');
  assert.equal(guide.children[0].children[0].children[1].textContent,lang==='en'?'按住连发':'Hold for rapid fire');
  assert.equal(keycaps.get('ArrowDown').children[1].textContent,lang==='en'?'跳下':'Drop');
  assert.equal(keycaps.get('ArrowUp')['aria-label'],lang==='en'?'上方向键':'Up arrow');
  assert.equal(closeButton.title,lang==='en'?'继续游戏':'Resume game');
  celebrate();
  assert.equal(/[一-龥]/.test(quip.text),lang==='en');
  globe.onclick();
  (lang==='en'?enButton:zhButton).onclick({isTrusted:true});
  assert.equal(quip,null);
  assert.equal(card.lang,lang==='en'?'en':'zh-CN');
  assert.equal(game,window.__pageHop_v1);
  keyEvent('keydown','AltLeft',{altKey:true});
  assert.ok(option.classList.contains('down'));
  assert.ok(!shooting() && !shots.length);
  keyEvent('keyup','AltLeft');
  assert.ok(!option.classList.contains('down'));
  document.activeElement=closeButton;
  closeButton.onclick();
  assert.ok(card.hidden && document.activeElement===canvas);
  assert.equal(window.__pageHop_v1.state,'playing');

  // An arrow must both resume play and reach the physics loop on the first press.
  toggleCard(handle);
  for(const modifiers of [{ctrlKey:true},{altKey:true},{metaKey:true},{shiftKey:true},{isComposing:true}]){
    assert.equal(keyEvent('keydown','ArrowLeft',modifiers),false);
    assert.ok(!card.hidden && !keys.size);
  }
  document.activeElement=search;
  assert.equal(keyEvent('keydown','ArrowUp'),false);
  assert.ok(!card.hidden && !buffer);
  document.activeElement=canvas;
  assert.ok(keyEvent('keydown','Escape'));
  assert.ok(card.hidden && window.__pageHop_v1===game);
  for(const code of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']){
    x=y=100;vx=vy=drop=0;ground={a:0,b:800,h:100};
    toggleCard(handle);
    globe.onclick();
    document.activeElement=globe;
    assert.ok(keyEvent('keydown',code));
    assert.ok(card.hidden && languageMenu.hidden && document.activeElement===canvas);
    assert.ok(keys.has(code));
    step(1/120);
    if(code==='ArrowLeft')assert.ok(x<100);
    if(code==='ArrowRight')assert.ok(x>100);
    if(code==='ArrowUp')assert.ok(y<100 && vy<0);
    if(code==='ArrowDown')assert.ok(y>100 && drop>0 && !ground);
    assert.ok(keyEvent('keyup',code) && !keys.size);
  }
  reset();
  x=y=100;
  handle.onpointerdown(pointer(100));
  handle.onpointerup(pointer(100));
  const beforePause=age;
  const beforeResize=ctx.frames;
  host.clientWidth=350;
  resize();
  assert.equal(ctx.frames,beforeResize+1,'Resizing while paused must repaint the character');
  assert.equal(card.style['--tip-angle'],'225deg');
  assert.equal(parseFloat(card.style.left),8);
  host.clientWidth=800;
  resize();
  assert.equal(card.style['--tip-angle'],'135deg');
  runFrames(4);
  assert.equal(age,beforePause);
  assert.equal(ctx.frames,beforeResize+2,'Paused frames should not keep repainting');
  handle.onpointerdown(pointer(100));
  function placeBug(bug){
    nextBug=age+spawnInterval;
    bugs[0]=bug;
    return bug;
  }
  // Drag completely through the bug in one event. First contact sets the direction.
  placeBug({x:180,y:84,kind:'worm',facing:-1});
  handle.onpointermove(pointer(280));
  assert.equal(bugs.length,0);
  assert.equal(knockouts[0].kind,'worm');
  assert.equal(knockouts[0].y,84);
  assert.ok(knockouts[0].vx>0);
  assert.equal(window.__pageHop_v1.score,1);
  assert.ok(quotes.includes(quip.text));
  assert.ok(!('time' in quip));
  handle.onpointerup(pointer(100));
  assert.equal(jumpHeight,initialJumpHeight);
  assert.equal(card.hidden,true);
  reset();
  assert.equal(knockouts.length,0);
  assert.equal(score,0);
  x=100;y=100;
  placeBug({x:300,y:84,kind:'fly',facing:1});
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
  x=60;y=260;
  placeBug({x:380,y:y-foot,kind:'bombardier',facing:-1,ledge:ground});
  wander(bugs[0]);keys.add('ArrowRight');
  function simulate(){
    const oldX=x,oldY=y;
    step(1/120);advanceBug(oldX,oldY,1/120);
  }
  // Walk through the normal 300px flee zone and get repelled before contact.
  for(let i=0;i<180&&!blasts.length && bugs.length;i++)simulate();
  assert.ok(blasts.length && knockback>0 && !ground);
  assert.ok(bugs[0].x-x>contactRadius);
  const launchX=x;
  for(let i=0;i<24;i++)simulate();
  assert.ok(x<launchX-65 && y<240 && score===0);
  reset();
  assert.equal(knockback,0);assert.equal(blasts.length,0);assert.equal(bugs.length,0);

  // A frontal shot triggers hiding. Push the shell to the edge, then shoot
  // from behind before and after the head comes out.
  for(const side of [-1,1]){
    ground={a:0,b:800,h:260};platforms=[ground];
    x=400+side*150;y=ground.h;dir=-side;
    const snail=placeBug({kind:'snail',x:400,y:y-foot,facing:side,ledge:{a:320,b:480,h:y}});
    wander(snail);
    fire();
    for(let i=0;i<30;i++)effects(1/120);
    assert(!shots.length && !score && snail.shellUntil>age && snail.x===400);
    keys.add(side===1?'ArrowLeft':'ArrowRight');
    for(let i=0;i<300;i++)simulate();
    assert(!score && bugs[0]===snail && snail.facing===side && (x-snail.x)*side>0);
    assert(Math.abs(snail.x-(400-80*side))<.02);
    keys.clear();
    x=snail.x-60*side;dir=side;
    fire();
    for(let i=0;i<20;i++)effects(1/120);
    assert(!shots.length && !score && bugs[0]===snail && !knockouts.length);
    age=snail.shellUntil;simulate();
    assert(!snail.shellUntil);
    fire();
    for(let i=0;i<15;i++)effects(1/120);
    assert(!bugs.length && score===1 && knockouts[0].kind==='snail');
    reset();
  }

  // A hornet only starts aiming inside its range. It hovers for the whole warning.
  function encounter(side=1){
    reset();
    ground={a:0,b:800,h:300};platforms=[ground];
    x=400;y=ground.h;
    const h=placeBug({kind:'hornet',x:x-side*351,y:y-16,facing:side,ledge:null});
    wander(h);h.waitUntil=age;
    simulate();
    assert.ok(!h.alert && h.flight);
    h.x=x-side*320;h.y=y-16;h.facing=side;
    simulate();
    assert.ok(h.alert && !h.flight);
    const at=h.alert.at;
    for(let i=0;i<94;i++)simulate();
    assert.equal(h.x,x-side*320);
    assert.equal(h.y,y-16);
    assert.equal(needles.length,0);
    assert(h.alert);
    return {h,at};
  }
  for(const side of [-1,1]){
    const {h,at}=encounter(side);
    // Shift during wind-up, then stay still so the new aim point must be hit.
    x-=side*10;
    for(let i=0;i<4 && !needles.length;i++)simulate();
    assert.equal(needles.length,1);
    assert(age-at>=.8 && age-at<.82);
    assert(h.alert && !h.flight);
    assert.equal(Math.sign(needles[0].dx),side);
    const tip=needles[0];
    assert(Math.abs(Math.hypot(tip.x-h.x,tip.y-h.y)-stingerReach)<.001);
    assert(Math.abs((tip.x-h.x)*tip.dy-(tip.y-h.y)*tip.dx)<.001);
    const startY=tip.y,launchDy=tip.dy;
    assert(Math.abs((x-tip.x)/tip.dx-(310/420+.1))<1e-9);
    const fired=age;
    for(let i=0;i<20;i++)simulate();
    assert(needles[0].y<startY-3);
    for(let i=0;i<32 && needles.length===1;i++)simulate();
    assert.equal(needles.length,2);
    assert(age-fired>=.4-1e-9 && age-fired<.41);
    assert.equal(needles[1].dx,tip.dx);
    assert.equal(needles[1].dy,launchDy);
    const beforeHit=x;
    for(let i=0;i<80 && !knockback;i++)simulate();
    assert(!needles.includes(tip));
    assert(knockback>0 && !ground && vy<0 && vx*side>0);
    keys.add(side>0?'ArrowLeft':'ArrowRight');
    for(let i=0;i<20;i++)simulate();
    assert((x-beforeHit)*side>50 && y<280 && !score);
    assert(Math.hypot(x-h.x,y-16-h.y)>hornetRange && !h.alert);
  }
  // Jump after the launch. The projectile must fly through the former spot.
  const duel=encounter();
  for(let i=0;i<4 && !needles.length;i++)simulate();
  const needle=needles[0];
  const speed=needle.dx;
  hitBug(duel.h,null);
  for(let i=0;i<70;i++)simulate();
  buffer=.13;
  for(let i=0;i<48;i++)simulate();
  assert.equal(needle.dx,speed);
  assert(needle.x>x+18 && y<245 && !knockback);
  for(let i=0;i<200;i++)simulate();
  assert.equal(needles.length,0);
  assert(!knockback);
  // Crossing to the blind side during a warning cancels the attack.
  const {h:flanked}=encounter();
  x=flanked.x-100;
  simulate();
  assert(!flanked.alert && flanked.flight && !needles.length);
  // Closing to point-blank range keeps the original warning and aim.
  for(const side of [-1,1]){
    const {h,at}=encounter(side);
    x=h.x+side*60;
    for(let i=0;i<4 && !needles.length;i++)simulate();
    assert.equal(h.alert?.at,at);
    assert.equal(needles.length,1);
    assert(!h.flight && !h.fleeUntil && h.facing===side);
    for(let i=0;i<48 && !knockback;i++)simulate();
    assert(knockback>0 && vx*side>0);
    assert.equal(score,0);
  }
  // Count launches independently of hits. Patrol normally during cooldown.
  for(const nearby of [true,false]){
    reset();
    ground={a:0,b:800,h:300};platforms=[ground];
    x=660;y=ground.h;
    const h=placeBug({kind:'hornet',x:400,y:y-16,facing:1,waitUntil:age});
    function burst(){
      let fired=0;
      for(let i=0;i<320 && !h.flight;i++){
        simulate();
        fired+=needles.length;
        needles.length=0;
      }
      assert.equal(fired,5);
      assert(!h.alert && h.flight && !h.flight.evading && h.flight.ex>h.x);
    }
    burst();
    const lastShot=age;
    for(let i=0;i<359;i++){
      simulate();
      assert(!h.alert && !needles.length && !h.fleeUntil && !h.flight?.evading);
    }
    assert(h.x>400);
    // Move behind the hornet or outside its range before cooldown ends.
    // Hold a predictable heading across the last two ticks of the cooldown.
    h.facing=1;
    setFlight(h,h.x+80,h.y,null);
    x=nearby?h.x-120:15;
    const gap=Math.hypot(x-h.x,y-16-h.y);
    assert.equal(gap<=350,nearby);
    for(let i=0;i<2;i++)simulate();
    assert(!h.alert && !needles.length,'cooldown must not detect the blind side');
    // Only moving into its actual field of view can start another warning.
    x=h.x+h.facing*120;y=h.y+16;
    simulate();
    assert(h.alert && !h.flight);
    assert(age-lastShot>=3);

  }
  // A crossing bullet and stinger both survive. Shooting down the hornet
  // doesn't cancel its already launched stinger.
  encounter(-1);
  for(let i=0;i<4 && !needles.length;i++)simulate();
  const stinger=needles[0];
  shots.push({x:stinger.x-6,y:stinger.y,dx:680});
  simulate();effects(1/120);
  assert(shots[0].x>stinger.x && needles[0]===stinger);
  for(let i=0;i<6 && bugs.length;i++){simulate();effects(1/120)}
  assert.equal(bugs.length,0);
  assert.equal(score,1);
  assert.equal(needles[0],stinger);
  for(let i=0;i<100 && !knockback;i++)simulate();
  assert(knockback>0 && vx<0);
  // A drag cancels a warning, and a released hornet can fly without a ledge.
  const {h:held}=encounter();
  draw();
  held.handle.onpointerdown(pointer(held.x,held.y));
  held.handle.onpointermove(pointer(80,180));
  assert(!held.alert && held.held);
  held.handle.onpointerup(pointer(80,180));
  assert(!held.falling && !held.ledge);
  for(let i=0;i<150 && !needles.length;i++)simulate();
  assert.equal(needles.length,1);
  draw();
  drown();
  assert.equal(needles.length,0);
  for(let i=0;i<650;i++){age+=1/120;advanceBug(x,y,1/120)}
  assert(!held.alert && !needles.length);
  encounter();
  for(let i=0;i<4 && !needles.length;i++)simulate();
  assert.equal(needles.length,1);
  reset();
  assert.equal(needles.length+bugs.length+knockback,0);

  // A single pointer move can cross the whole warning zone between frames.
  ground={a:0,b:800,h:260};platforms=[ground];
  x=560;y=260;
  placeBug({x:380,y:y-foot,kind:'bombardier',facing:1,ledge:ground});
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
  placeBug({x:34,y:y-foot,kind:'bombardier',facing:-1,ledge:ground});
  wander(bugs[0]);keys.add('ArrowRight');simulate();
  const firstBurst=blasts[0];
  for(let i=0;i<15;i++)simulate();
  assert.ok(firstBurst && blasts.at(-1)===firstBurst && y<245 && bugs[0] && !score);
  reset();

  const html=document.documentElement;
  html.textContent='字'.repeat(24);
  html.firstChild={nodeType:3,data:html.textContent,length:24,parentElement:html,isConnected:true,getRootNode:()=>document};
  scan();

  // Run each species through scheduled game frames on the scanned text row.
  ${insectScenarios}

  // Both sides are ignored throughout a meal, including the final bite.
  for(const side of [-1,1]){
    ground=platforms[0];x=480-side*100;y=ground.h;
    const h=placeBug({kind:'hornet',x:480,y:y-foot,facing:side,waitUntil:age});
    const meal=foodAt(food[0],h.x+side*8);
    startMeal(h,meal);
    meal.arrival-=3;
    simulate();
    assert(h.target===meal && !h.alert && holes.has(meal.range));
    const restingY=h.y;
    x=h.x+side*55;
    for(let i=0;i<120;i++)simulate();
    assert(h.target===meal && !h.alert && !needles.length);
    assert.equal(h.y,restingY);assert.equal(h.facing,side);
    meal.arrival=age-biteTime;
    simulate();
    assert(!h.target && !h.alert && eaten===1);
    assert.equal(cuts.get(meal.node).length,1);
    reset();
  }
  ground=platforms[0];x=380;y=ground.h;
  const feeding=placeBug({kind:'hornet',x:480,y:y-foot,facing:1,waitUntil:age});
  startMeal(feeding,foodAt(food[0],488));
  keys.add('ArrowRight');
  for(let i=0;i<70 && bugs.length;i++)simulate();
  assert(score===1 && !bugs.length && !needles.length && !knockback);
  reset();

  // Two flights can choose the same letter before either bug arrives.
  function incomingFly(at){
    const meal=foodAt(food[0],at);
    const fly={kind:'fly',x:at-60,y:100,facing:1,target:null,waitUntil:age};
    setFlight(fly,meal.x-8,meal.y,meal);
    fly.flight.begin=age-fly.flight.duration;
    bugs.push(fly);
    return fly;
  }
  function testCrowd(){
    ground=platforms[0];x=340;y=ground.h;vx=vy=0;
    nextBug=age+60;
    const late=incomingFly(488),early=incomingFly(488),neighbor=incomingFly(504);
    assert.notEqual(early.flight.meal.range,late.flight.meal.range);
    simulate();
    assert.ok(early.target && neighbor.target && !late.target);
    assert.equal(foodAt(food[0],488),null);
    const firstRange=early.target.range,secondRange=neighbor.target.range;
    assert.notEqual(firstRange.startOffset,secondRange.startOffset);
    early.target.arrival-=3;neighbor.target.arrival-=3;
    simulate();
    assert.ok(holes.has(firstRange) && holes.has(secondRange));
    hitBug(early,null);hitBug(early,null);
    assert.ok(!holes.has(firstRange) && holes.has(secondRange));
    assert.equal(bugs.length,2);assert.equal(score,1);
    const freed=foodAt(food[0],488);
    assert.ok(freed);
    startMeal(late,freed);
    late.target.arrival-=31;neighbor.target.arrival-=31;
    simulate();scan();simulate();scan();
    assert.equal(eaten,2);
    assert.equal(cuts.get(html.firstChild).length,2);
    assert.deepEqual(Array.from(cuts.get(html.firstChild),r=>r.startOffset),[10,11]);
    assert.equal(platforms.length,2);
    assert.equal(platforms[0].b,480);assert.equal(platforms[1].a,512);
    // Editing one cut on the page must not undo another insect's cut.
    freed.range.collapsed=true;scan();
    assert.ok(!holes.has(freed.range) && holes.has(secondRange));
    assert.equal(platforms[0].b,496);
    reset();
  }
  testCrowd();

  // A full mixed colony on one text node, with repeated rescans and two arrivals.
  function crowdedRow(){
    const random=Math.random;
    let seed=5;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    try{
      dead=true;
      for(let i=0;i<20;i++)spawnBug();
      assert.equal(bugs.length,20);
      for(let frame=0;frame<125*120;frame++){
        if(dirty || frame%90===0)scan();
        age+=1/120;advanceBug(x,y,1/120);
        if(frame%6!==0)continue;
        assert.ok(bugs.length<=20);
        const occupied=[...(cuts.get(html.firstChild)||[])];
        for(const b of bugs)if(b.target)occupied.push(b.target.range);
        assert.equal(new Set(occupied.map(r=>r.startOffset)).size,occupied.length);
        for(const p of loads)if(p.carrier)assert.ok(bugs.includes(p.carrier) && p.carrier.load===p);
      }
    }finally{
      Math.random=random;
      reset();
    }
  }
  crowdedRow();

  // Exercise a real mouth-level pickup, including the gap left by the range.
  function hungryAnt(){
    const row=platforms[0];
    ground=row;x=340;y=row.h;vx=vy=0;
    const ant=placeBug({kind:'ant',x:476,y:y-foot,facing:1,ledge:ledges[0],
      scrollX:sx,scrollY:sy,hungryAt:age,waitUntil:age});
    const random=Math.random;
    Math.random=()=>.1;
    try{simulate()}finally{Math.random=random}
    assert.ok(ant.load && !ant.target);
    scan();
    assert.equal(platforms.length,2);
    assert.ok(!platforms.some(s=>covers(s,ant.load.x)));
    x=700; // Stay behind the ant after it turns to carry the letter.
    return ant;
  }
  const ant=hungryAnt(),cargo=ant.load;
  assert.equal(cargo.letter,'字');
  assert.ok(holes.has(cargo.range) && !eaten);
  const pickupX=ant.x;
  runFrames(30);
  assert.equal(ant.x,pickupX);
  assert.ok(cargo.h<cargo.top && cargo.h>ant.y-5-cargo.height && cargo.tilt>0);
  runFrames(35);
  assert.ok(cargo.lifted && ant.x<pickupX && cargo.x===ant.x);
  assert.equal(cargo.height,16,'use the ink bounds instead of the line box');
  assert.equal(cargo.h+cargo.height,ant.y-5+cargo.bob);
  // Land from above and ride through a rescan.
  x=cargo.x;y=cargo.h-2;vy=100;ground=null;airJumpReady=false;
  runFrames(1);
  assert.ok(ground===cargo && airJumpReady && vy===0);
  const offset=x-ant.x,heights=[];
  dirty=true;
  for(let i=0;i<20;i++){
    runFrames(1);
    assert.equal(ground,cargo);
    assert.equal(y,cargo.h);
    assert.equal(cargo.h+cargo.height,ant.y-5+cargo.bob);
    assert.ok(Math.abs(x-ant.x-offset)<.001);
    heights.push(y);
  }
  assert.ok(Math.max(...heights)-Math.min(...heights)>3);
  assert.ok(ground===cargo && !score && !eaten && !ant.target);
  buffer=.13;simulate();
  assert.ok(!ground && vy<0 && y<cargo.h);
  // The robot can also be placed on the moving letter by dragging it.
  handle.onpointerdown(pointer(x,y-16));
  handle.onpointermove(pointer(cargo.x,cargo.h-10));
  handle.onpointerup(pointer(cargo.x,cargo.h-10));
  assert.equal(ground,cargo);
  const high=y;
  shots.push({x:ant.x-16,y:ant.y,dx:680});
  effects(.02);
  assert.ok(!bugs.length && score===1 && !cargo.carrier && loads.length===1);
  simulate();
  assert.ok(cargo.h>high && !cargo.resting);
  for(let i=0;i<60&&!cargo.resting;i++)simulate();
  assert.ok(cargo.resting && ground===cargo && y===cargo.h);
  assert.equal(cargo.h+cargo.height,platforms[0].h);
  scan();
  x=cargo.x;y=cargo.h-1;vy=140;ground=null;simulate();
  assert.equal(ground,cargo);
  // Elapsed time and scrolling offscreen must not restore a landed letter.
  age+=120;simulate();
  assert.ok(ground===cargo && cargo.resting && holes.has(cargo.range));
  ground=null;
  sx=W;sy=H;scan();simulate();
  assert.ok(cargo.resting && loads.includes(cargo));
  sx=sy=0;
  scan();
  assert.equal(platforms.length,2);
  x=cargo.x;y=cargo.h-1;vy=140;simulate();
  assert.equal(ground,cargo);
  reset();
  assert.ok(!loads.length && !holes.size && !cuts.size && platforms.length===1);
  // With a passenger on board the ant slows, sets down the letter and leaves.
  const porter=hungryAnt(),parcel=porter.load;
  runFrames(75);
  land(parcel);x=parcel.x;
  runFrames(80);
  assert.ok(porter.load===parcel && !parcel.placing && ground===parcel);
  runFrames(17);
  assert.ok(parcel.placing<0 && parcel.x<porter.x && !parcel.resting);
  assert.ok(y>porter.y-5-parcel.height && y<porter.ledge.h-parcel.height);
  const stopped=porter.x;
  runFrames(10);
  assert.ok(!porter.load && parcel.resting && !parcel.carrier);
  assert.ok(ground===parcel && x===parcel.x && y===parcel.h);
  assert.equal(parcel.h+parcel.height,porter.ledge.h);
  assert.ok(!eaten && !score);
  runFrames(15);
  assert.ok(porter.x>stopped && ground===parcel && x===parcel.x);
  age+=30;simulate();
  assert.ok(ground===parcel && parcel.resting && holes.has(parcel.range));
  reset();
  // On short lines, turn at the edge and put the letter on the roomier side.
  const turning=hungryAnt(),short=turning.load;
  turning.ledge={...turning.ledge,a:406};
  runFrames(65);
  land(short);x=short.x; // Ride above its sightline while testing edge placement.
  runFrames(75);
  assert.ok(turning.facing===1 && turning.load===short);
  runFrames(45);
  assert.ok(short.resting && short.x>=406 && short.x<480 && !turning.load);
  reset();
  // A shot during the lift drops the whole glyph through its own gap.
  const interrupted=hungryAnt();
  runFrames(10);
  const loose=interrupted.load;
  hitBug(interrupted,null,1);
  const lower={a:320,b:704,h:300};
  platforms.push(lower);
  for(let i=0;i<80&&!loose.resting;i++)simulate();
  assert.ok(loose.resting && loose.h+loose.height===lower.h);
  assert.ok(!eaten && holes.has(loose.range));
  reset();
  // Grabbing the carrier releases its load. A shot through its new support
  // must persist after the borrowed letter returns.
  const dragged=hungryAnt();
  runFrames(82);
  const released=dragged.load;
  dragged.handle.onpointerdown(pointer(dragged.x,dragged.y));
  dragged.handle.onpointermove(pointer(590,dragged.y));
  dragged.handle.onpointerup(pointer(590,dragged.y));
  assert.ok(!dragged.load && !released.carrier && !score);
  runFrames(6);
  assert.ok(released.resting);
  const support=glyphs.find(p=>covers(p,released.x));
  const center=support.a+16*Math.floor((released.x-support.a)/16)+8;
  assert.ok(breakText(support,{x:center,dx:680}));
  scan();simulate();
  assert.ok(!released.resting && released.vy>0);
  runFrames(25);
  assert.ok(!loads.length && !holes.has(released.range) && holes.size===1);
  assert.equal(cuts.get(html.firstChild).length,1);
  reset();
  hungryAnt();
  reset();
  assert.ok(!loads.length && !holes.size && !cuts.size && !bugs.length);
  // A flight planned before pickup cannot take the letter off an ant's back.
  x=340;y=220;
  const rival=incomingFly(488);
  const picker={kind:'ant',x:476,y:211,facing:1,ledge:ledges[0],scrollX:sx,scrollY:sy};
  bugs.push(picker);
  const pickup=foodAt(food[0],488);
  startLift(picker,pickup);
  assert.equal(foodAt(food[0],488),null);
  scan();age+=.01;flyStep(rival);
  assert.ok(!rival.flight && !rival.target && picker.load && holes.has(pickup.range));
  assert.equal(cuts.get(html.firstChild).length,1);
  reset();

  // Feeding ignores proximity, but an actual frontal collision still sprays.
  ground=platforms[0];x=550;y=ground.h;
  const defender=placeBug({x:612,y:y-foot,kind:'bombardier',facing:-1,ledge:ground});
  const dinner=foodAt(food[0],defender.x-11);
  startMeal(defender,dinner);
  for(let i=0;i<120;i++)simulate();
  assert(defender.target===dinner && !defender.alert && !blasts.length && !knockback);
  keys.add('ArrowRight');
  for(let i=0;i<60 && !knockback;i++)simulate();
  assert(bugs[0]===defender && score===0 && knockback>0 && blasts.length);
  assert.equal(defender.target,dinner);
  reset();

  // Removing a sibling must not interrupt a drag or redirect it to another bug.
  const mother=placeBug({kind:'aphid',x:420,y:ledges[0].h-foot,facing:1,ledge:ledges[0],birthAt:age});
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

  // The same bug keeps eating after the player falls into the water.
  const row=ledges[0];
  const crawler=placeBug({kind:'ant',x:628,y:row.h-foot,facing:1,ledge:row,scrollX:0,scrollY:0});
  const previous=foodAt(food[0],328);
  startMeal(bugs[0],previous);previous.arrival-=biteTime+1;bite(bugs[0],previous);scan();
  const meal=foodAt(food[0],bugs[0].x+11);
  startMeal(bugs[0],meal);
  score=3;x=100;y=H-1;vy=200;ground=null;
  runFrames(1);
  assert.ok(dead && handle.hidden && !bugs[0].handle.hidden);
  assert.ok(!recovery.hidden);
  assert.equal(resumeLabel.textContent,lang==='en'?'Revive':'复活');
  assert.equal(quitButton.textContent,lang==='en'?'Stop':'停止');
  assert.deepEqual([...recovery.children],[outline,resumeButton,quitButton,waterHome]);
  assert.ok(waterHome.hidden && !home.classList.contains('new'));
  recovery.offsetWidth=166;
  window.__pageHop_v1.setUpdate(true);
  assert.ok(!waterHome.hidden && home.classList.contains('new'));
  assert.equal(home['data-tip'],lang==='en'?'Update available':'有新版本');
  assert.equal(waterHome.href,home.href);
  assert.equal(outline.viewBox,'0 0 166 36');
  assert.match(recoveryBorder.d,/^M83 1H148/);
  assert.equal(home.title,'');
  recovery.offsetWidth=128;
  window.__pageHop_v1.setUpdate(false);
  assert.ok(waterHome.hidden && !home.classList.contains('new'));
  assert.equal(outline.viewBox,'0 0 128 36');
  assert.equal(outline['aria-hidden'],'true');
  assert.equal(recoveryBorder.pathLength,'100');
  assert.equal(resumeButton.children.length,2);
  assert.equal(resumeButton.children[0]['aria-hidden'],'true');
  assert.equal(resumeButton.children[1],resumeLabel);
  assert.equal(recoveryBorder.style.strokeDashoffset,0);
  dirty=true;
  runFrames(44);
  assert.equal(splashes.length,0);
  assert.equal(Math.round(recoveryBorder.style.strokeDashoffset),-22);
  assert.equal(bugs[0].target,meal);
  assert.ok(meal.stage>=2 && holes.has(meal.range));

  // A tiny movement opens the shared card beside the bug, even after drowning.
  bugs[0].handle.onpointerdown(pointer(bugs[0].x,bugs[0].y));
  bugs[0].handle.onpointerup(pointer(bugs[0].x+4,bugs[0].y));
  assert.equal(card.hidden,false);
  assert.equal(parseFloat(card.style.left)+card.offsetWidth,bugs[0].x-30);
  assert.equal(parseFloat(card.style.top)+card.offsetHeight/2,bugs[0].y);
  assert.equal(card.style['--tip-x'],'100%');
  assert.equal(card.style['--tip-angle'],'-45deg');
  closeButton.onclick();
  assert.ok(card.hidden);
  assert.equal(window.__pageHop_v1.state,'dead');
  bugs[0].handle.onpointerdown(pointer(bugs[0].x,bugs[0].y));
  bugs[0].handle.onpointerup(pointer(bugs[0].x,bugs[0].y));
  assert.equal(card.hidden,false);
  assert.equal(bugs[0].target,meal);
  document.activeElement=search;
  toolbarClick();
  assert.ok(!dead && card.hidden && recovery.hidden && document.activeElement===canvas);
  assert.equal(bugs[0],crawler);assert.equal(bugs[0].target,meal);
  assert.ok(holes.has(previous.range) && holes.has(meal.range) && score===3 && eaten===1);
  x=W-15;
  drown();
  assert.equal(parseFloat(recovery.style.left),W-recovery.offsetWidth-8);
  runFrames(1,5000);
  assert.equal(recoveryBorder.style.strokeDashoffset,-50);
  document.activeElement=resumeButton;
  resumeButton.onclick();
  assert.ok(!dead && recovery.hidden && document.activeElement===canvas);
  assert.ok(bugs[0]===crawler && holes.has(previous.range) && score===3);

  for(const code of ['Enter','NumpadEnter']){
    assert.equal(keyEvent('keydown',code),false,'Enter is not a reset key during play');
    drown();
    for(const target of [search,{isContentEditable:true},quitButton,home]){
      document.activeElement=target;
      assert.equal(keyEvent('keydown',code),false);
      assert.ok(dead && !recovery.hidden);
    }
    document.activeElement=canvas;
    for(const modifiers of [{ctrlKey:true},{altKey:true},{metaKey:true},{shiftKey:true},{isComposing:true},{repeat:true}]){
      assert.equal(keyEvent('keydown',code,modifiers),false);
      assert.ok(dead && !recovery.hidden);
    }
    assert.ok(keyEvent('keydown',code));
    assert.ok(!dead && card.hidden && recovery.hidden && document.activeElement===canvas);
    assert.ok(bugs[0]===crawler && bugs[0].target===meal && score===3 && eaten===1);
    assert.ok(holes.has(previous.range) && holes.has(meal.range));
    assert.equal(keyEvent('keydown',code,{repeat:true}),false);
    assert.ok(!keys.size);
  }

  // Another fall starts a full countdown. Long frame gaps must not extend it.
  drown();
  assert.equal(recoveryBorder.style.strokeDashoffset,0);
  document.activeElement=search;
  runFrames(1,9999);
  assert.ok(dead && !recovery.hidden);
  assert.ok(recoveryBorder.style.strokeDashoffset < -99);
  runFrames(1,1);
  assert.ok(!dead && recovery.hidden && document.activeElement===search);
  assert.ok(bugs[0]===crawler && bugs[0].target===meal);
  assert.ok(holes.has(previous.range) && holes.has(meal.range) && score===3 && eaten===1);
  document.activeElement=canvas;
  drown();
  assert.ok(keyEvent('keydown','KeyR'));
  assert.ok(!dead && recovery.hidden && bugs[0]===crawler && score===3);
  runFrames(2);
  assert.ok(!handle.hidden);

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
  placeBug({kind:'fly',x:200,y:150,facing:1});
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

  const originalSheet={},shadow={nodeType:11,adoptedStyleSheets:[originalSheet]};
  const node={isConnected:true,data:'跳',parentElement:{isContentEditable:true},getRootNode:()=>shadow};
  const line={node,start:0,end:1,top:20,a:0,b:16};
  const shot={x:8,dx:680};
  assert.equal(breakText(line,shot),false);
  node.parentElement.isContentEditable=false;
  assert.equal(breakText(line,shot),true);
  assert.equal(holes.size,1);
  assert.equal(bits.length,16);
  assert.equal(node.data,'跳');
  assert.deepEqual(shadow.adoptedStyleSheets,[originalSheet,sheet]);
  if(lang==='zh'){
    drown();
    quitButton.onclick();
  }else stopButton.onclick();
  assert.deepEqual(shadow.adoptedStyleSheets,[originalSheet]);
  assert.equal(holes.size+cuts.size+bits.length,0);
};
window.__pageHopStart();`, context, {timeout: 2000});
  assert.equal(pending,null);
  assert.equal(window.__pageHop_v1, undefined);
  assert.ok(signals.length && signals.every(signal=>signal.aborted), 'Stop must remove input listeners');
  assert.equal(layoutObservers.size,0);
  assert.equal(CSS.highlights.size, 0);
  assert.equal(document.adoptedStyleSheets.length, 0);
  assert.equal(listeners.size,0);
  assert.ok(removed);

  // Run two independent sessions so using the mouse first can suppress the hint.
  for(const draggedFirst of [false,true]){
    context.draggedFirst=draggedFirst;
    vm.runInContext(setup + `
      const floor={a:0,b:800,h:400}, ledge={a:0,b:800,h:360}, high={a:0,b:800,h:150};
      platforms=[floor];
      spawn();
      function jump(double=false){
        buffer=.13;
        for(let i=0;i<150;i++){
          if(double && i===36)buffer=.13;
          step(1/120);
          if(ground)return;
        }
        assert.fail('Jump did not land');
      }
      function dragPlayer(){
        const pointer=clientX=>({clientX,clientY:y-16,pointerId:1,button:0,
          isPrimary:true,preventDefault(){},stopPropagation(){}});
        handle.onpointerdown(pointer(x));
        handle.onpointermove(pointer(x+10));
        handle.onpointerup(pointer(x));
      }
      if(draggedFirst)dragPlayer();
      for(let i=0;i<4;i++)jump();
      assert.equal(quip,null,'no higher destination');
      platforms=[high,floor];
      age+=9;
      jump(true);jump(true);jump();
      assert.equal(quip,null,'a double jump counts as one attempt');
      platforms=[high,ledge,floor];
      jump();
      assert.equal(ground,ledge);
      for(let i=0;i<3;i++)jump();
      assert.equal(quip,null,'gaining height clears the streak');
      jump();
      if(draggedFirst)assert.equal(quip,null,'the player already knows how to drag');
      else{
        assert.equal(quip.text,lang==='en'?'Try dragging me up with your mouse':'试试用鼠标把我拽上去');
        age+=2.4;paintQuip();
        assert.equal(ctx.globalAlpha,1);
        age+=.7;paintQuip();
        assert.equal(quip,null);
        reset();
        platforms=[high,ledge,floor];
        spawn();
        for(let i=0;i<5;i++)jump();
        assert.equal(quip,null,'reset must not repeat a hint');
      }
      stop();
    };
    window.__pageHopStart();`,context,{timeout:2000});
  }
}
(async()=>{
  await testGame('en');
  // Simulate a cached height from a prior run on a differently styled page.
  window.__pageHopJumpHeight=64;
  await testGame('zh');
  assert.equal(window.__pageHopJumpHeight,64);
  console.log('Toolbar injection, languages, shared card, catch messages, ant lifts, rides and drops, robot and bug drags, drowning and revival, contact, shooting, hornet aim, needles and knockback, text effects and cleanup passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
