const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto').webcrypto;
const script = name => fs.readFileSync('outputs/PageHop/' + name + '.js', 'utf8');
const read = path => fs.readFileSync(path, 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const manifest = JSON.parse(read('outputs/PageHop/manifest.json'));
function harness(extra) {
  const sent = [];
  const ctx = vm.createContext({
    crypto, AbortController, setTimeout, clearTimeout,
    async fetch(url, options) {
      sent.push({url, options, ...JSON.parse(options.body)});
      return {status:200};
    }, ...extra,
  });
  vm.runInContext(script('usage'), ctx);
  return {sent, ctx};
}

async function site(demo, preview = false) {
  const links = {}, window = {};
  const {sent, ctx} = harness({
    window, location: {origin: preview ? 'http://127.0.0.1:4173' : 'https://ritajie.github.io',
      pathname:demo ? '/PageHop/demo.html' : '/PageHop/', search:'?private-search'},
    document: {
      getElementById: id => id === 'demo-controls' && demo,
      querySelectorAll(selector) {
        return [{addEventListener(type, fn) {
          links[selector] = () => fn({isTrusted:true});
        }, hasAttribute: () => true}];
      },
    },
  });
  vm.runInContext(read('web/assets/usage.js'), ctx);
  await tick();
  if (preview) {
    assert.equal(window.__pageHopObserve, undefined);
    assert.equal(Object.keys(links).length, 0);
    return assert.equal(sent.length, 0);
  }
  assert.deepEqual(sent.map(x => x.event), ['site_visit']);
  assert.equal(sent[0].properties.channel, demo ? 'demo' : 'home');
  if (demo) {
    const game = {score:1234};
    window.__pageHopObserve(game);
    window.__pageHopObserve(game);
    game.onRound('restart', 12);
    game.onRound('revive', 14);
    game.onRound('stop', 20);
    await tick();
    assert.deepEqual(sent.slice(1).map(x => x.event), ['game_start','game_restart','game_revive','game_end']);
    assert.equal(sent.at(-1).properties.duration_seconds, 20);
    assert.equal(new Set(sent.slice(1).map(x => x.distinct_id)).size, 1);
  } else {
    links['#archive']();
    await tick();
    assert.equal(sent.at(-1).event, 'download_click');
  }
  assert.ok(sent.every(x => !x.options.body.includes('private-search')));
}

async function manual(firefox) {
  const events = {};
  const on = name => ({addListener(fn) { events[name] = fn; }});
  let permitted = false;
  const browser = {
    runtime: {id:'own', onStartup:on('startup'), onInstalled:on('installed'), onMessage:on('message'),
      getManifest: () => firefox ? {...manifest, browser_specific_settings:{gecko:{}}} : manifest},
    action: {onClicked:on('click')},
    storage: {onChanged:on('storage')},
    permissions: {onRemoved:on('removed'), getAll:async () =>
      permitted ? {data_collection:['technicalAndInteraction']} : {data_collection:[]}},
  };
  const {sent, ctx} = harness({browser});
  for (const file of ['worker','version','manual']) vm.runInContext(script(file),ctx);
  const sender = {id:'own',tab:{url:'https://private.example/'},frameId:0};
  const message = {type:'pagehop.round',action:'start',elapsed:0,id:'12-34-56-78',score:1234};
  const deliver = data => new Promise(resolve => {
    if (!events.message(data, sender, resolve)) resolve();
  });
  if (firefox) {
    await deliver(message);
    assert.equal(sent.length,0,'No data on denied permission');
    permitted = true;
  }
  events.message(message,{...sender,tab:{incognito:true}});
  events.message(message,{...sender,id:'other'});
  events.message(message,{...sender,frameId:2});
  await deliver({...message,action:'private'});
  await deliver({...message,id:sender.tab.url});
  await deliver({...message,elapsed:Infinity});
  assert.equal(sent.length,0);
  let game;
  const mock = {runtime:{...browser.runtime,sendMessage:async data=>{
    if (data !== 'pagehop.check') await deliver(data);
  }}};
  const window = {chrome:mock,__pageHopStart(){
    if (game) return game.onRound('restart',5);
    game=window.__pageHop_v1={};
  }};
  const launch = () => vm.runInNewContext(script('start'), {window,crypto});
  launch();
  launch();
  game.onRound('revive',10);
  game.onRound('stop',14.6);
  await tick();
  assert.deepEqual(sent.map(x=>x.event),['game_start','game_restart','game_revive','game_end']);
  assert.equal(sent.at(-1).properties.duration_seconds,15);
  assert.equal(game.onRound,null);
  for (const {url,options,properties} of sent) {
    assert.equal(url,'https://eu.i.posthog.com/i/v0/e/');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    assert.equal(properties.version,manifest.version);
    assert.equal(properties.channel,'manual');
    assert.equal(properties.$process_person_profile,false);
    assert.equal(properties.$geoip_disable,true);
    assert.doesNotMatch(options.body,/private|score|location|url|keyCode|textContent|title/);
  }
  if (firefox) {
    permitted = false;
    events.removed({data_collection:['technicalAndInteraction']});
    await deliver(message);
    assert.equal(sent.length,4);
  }
}

async function network() {
  const attempts = [];
  const {ctx} = harness({
    setTimeout(fn,ms) { if (ms === 1500) queueMicrotask(fn); },
    async fetch(url,opts) { attempts.push(opts.body); throw Error('offline'); },
  });
  const usage = vm.runInContext('PageHopUsage',ctx);
  await usage.game('start',0,'manual','id',()=>true);
  assert.equal(attempts.length,2);
  assert.equal(attempts[0],attempts[1]);
  ctx.fetch = async (url,opts) => {
    attempts.push(opts.body);
    usage.cancel();
    return {status:503};
  };
  await usage.game('start',0,'manual','id',()=>true);
  assert.equal(attempts.length,3,'No retry after revoking consent');
}

for (const file of ['web/home.html', 'web/index.html']) {
  assert.doesNotMatch(read(file), /share-usage|usage\.css/);
}
assert.doesNotMatch(read('web/home.html'), /href="privacy\.html"/);
assert.match(read('web/index.html'), /href="privacy\.html"/);
for (const file of ['web/assets/usage.js', 'outputs/PageHop/start.js', 'outputs/PageHop/manual.js', 'outputs/PageHop/usage.js']) {
  assert.doesNotMatch(read(file), /pagehop\.usage\.v1|pagehop\.options|openOptionsPage/);
}
Promise.all([manual(false), manual(true), site(false), site(true), site(false,true), site(true,true), network()]).then(()=>{
  console.log('Default reporting, Firefox permissions, preview isolation, redaction and bounded retry passed');
}).catch(error=>{console.error(error);process.exitCode=1;});
