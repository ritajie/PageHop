const assert = require('node:assert/strict');
const vm = require('node:vm');

// A blank host page with a controlled animation clock. Without platforms
// the player falls into the water, so tests can exercise actual revival.
module.exports = function gamePage(lang, window = {}) {
  const state = {now: 0, removed: false};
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
    releasePointerCapture() {delete this.capture;}, remove() {state.removed = true;},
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
  let pending;
  function runFrames(count,interval=50) {
    for(let i=0;i<count;i++){
      const next=pending;
      assert.ok(next,'A frame must stay scheduled after the splash ends');
      pending=null;
      next(state.now+=interval);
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
    cancelAnimationFrame() {pending=null;}, requestAnimationFrame(fn) {pending=fn;return 1;},
    getComputedStyle: el => el.firstChild?{display:'block',visibility:'visible'}:{display:'none'},
    performance:{now: () => state.now},
  });
  return {context, signals, listeners, state, get pending() {return pending;}};
};
