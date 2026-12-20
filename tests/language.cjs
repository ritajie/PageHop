const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const language = fs.readFileSync('outputs/PageHop/language.js','utf8');
const start = fs.readFileSync('outputs/PageHop/start.js','utf8');
const key = 'pagehop.language';
const select = () => ({
  options: [],
  append(option) { this.options.push(option); },
  setAttribute(attr,value) { this[attr] = value; },
});
function site(storage, languageTag='zh-Hans'){
  const events = {};
  const picker = select();
  picker.id='language';
  const displayed=()=>picker.options.find(option=>option.value===picker.value).textContent;
  const title = {textContent:'路小跳',getAttribute:()=> 'PageHop'};
  const document = {
    documentElement:{}, currentScript:{hasAttribute:()=>true},
    createElement:()=>({}), getElementById:()=>picker,
    querySelectorAll:selector=>selector==='[data-en]'?[title]:[],
  };
  const window = {
    localStorage: storage, navigator:{language:languageTag},
    addEventListener(name, fn){ events[name]=fn; },
  };
  vm.runInNewContext(language,{window,document});
  function choose(value){ picker.value=value; picker.onchange({}); }
  return {choose,events,picker,displayed,title,window,html:document.documentElement};
}
const data = new Map();
const storage = {
  getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),
};
const home = site(storage);
assert.equal(home.html.lang,'zh-CN');
assert.equal(home.picker.value,'zh');
assert.equal(home.displayed(),'简体中文');
assert.deepEqual(home.picker.options.map(o=>[o.value,o.textContent]),[['zh','简体中文'],['en','English']]);
assert.equal(data.size,0);
home.choose('en');
assert.equal(home.displayed(),'English');
assert.equal(home.html.lang,'en');
assert.equal(home.title.textContent,'PageHop');
assert.equal(data.get(key),'en');
const demo = site(storage);
assert.equal(demo.picker.value,'en');
assert.equal(demo.html.lang,'en');
assert.deepEqual(demo.picker.options.map(o=>o.value),['zh','en']);
// The in-game picker can still clear a manual choice on the demo site.
const gamePicker=select();
demo.window.__pageHopLocale.picker(gamePicker);
assert.deepEqual(gamePicker.options.map(o=>o.value),['auto','zh','en']);
gamePicker.value='auto';
gamePicker.onchange({});
assert.equal(demo.picker.value,'zh');
assert.equal(data.size,0);
home.events.storage({key,newValue:null});
assert.equal(home.title.textContent,'路小跳');
assert.equal(home.displayed(),'简体中文');
home.window.navigator.language='en-AU';
home.events.languagechange();
assert.equal(home.html.lang,'en');
assert.equal(home.displayed(),'English');
home.choose('zh');
assert.equal(data.get(key),'zh');
home.events.languagechange();
assert.equal(home.html.lang,'zh-CN');
data.set(key,'invalid');
assert.equal(site(storage,'en-GB').displayed(),'English');
const blocked = site(new Proxy({},{get(){throw Error('Blocked');}}));
blocked.choose('en');
assert.equal(blocked.title.textContent,'PageHop');

async function extension(){
  let ui = 'zh-TW', saved, changes, started;
  const window = {
    navigator:{language:'en-GB',systemLanguage:'zh-CN'},addEventListener(){},
    get localStorage(){throw Error('Unexpected page storage access');},
    __pageHopStart(){ started=window.__pageHopLocale.language(); },
  };
  const browser = {
    i18n:{getUILanguage:()=>ui},
    storage:{
      local:{
        get:async k=>({[k]:saved}),
        set:async obj=>{saved=obj[key];},
        remove:async k=>{assert.equal(k,key);saved=undefined;},
      },
      onChanged:{addListener:fn=>{changes=fn;},removeListener:()=>{changes=null;}},
    },
  };
  const document={currentScript:null,createElement:()=>({})};
  async function inject(){
    vm.runInNewContext(language+'\n'+start,{window,browser,document});
    await window.__pageHopLocale.ready;
    return window.__pageHopLocale;
  }
  const locale=await inject();
  assert.equal(started,'zh');
  ui='fr';
  assert.equal(locale.language(),'en');
  window.navigator={language:'fr',languages:['fr','en-US'],systemLanguage:'zh'};
  assert.equal(locale.language(),'en');
  window.navigator={systemLanguage:'en-US'};
  assert.equal(locale.language(),'en');
  const picker=select(), controller=new AbortController();
  locale.picker(picker,controller.signal);
  assert.deepEqual(picker.options.map(o=>o.value),['auto','zh','en']);
  picker.value='zh';
  picker.onchange({isTrusted:false});
  assert.equal(saved,undefined);
  picker.onchange({isTrusted:true});
  assert.equal(saved,'zh');
  assert.equal(locale.language(),'zh');
  changes({[key]:{newValue:'en'}},'sync');
  assert.equal(picker.value,'zh');
  changes({[key]:{newValue:'en'}},'local');
  assert.equal(picker.value,'en');
  controller.abort();
  assert.equal(changes,null);
  const next=await inject();
  assert.equal(started,'zh','wait for saved choice before starting');
  next.picker(picker);
  picker.value='auto';
  picker.onchange({isTrusted:true});
  assert.equal(next.language(),'en');
  assert.equal(saved,undefined);

  // The previous manifest did not grant storage until the extension was reloaded.
  delete browser.storage;
  const transient=await inject();
  const session=new AbortController();
  transient.picker(picker,session.signal);
  assert.equal(started,'en');
  picker.value='zh';
  picker.onchange({isTrusted:true});
  assert.equal(transient.language(),'zh');
  session.abort();

  // A synchronous locale has no initialization promise to wait for.
  delete transient.ready;
  vm.runInNewContext(start,{window});
  assert.equal(started,'zh');
}
extension().then(()=>console.log('Browser locale, manual overrides, persistence, sync and storage fallback passed'))
  .catch(error=>{console.error(error);process.exitCode=1;});
