// Run the actual physics functions without starting the browser overlay.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('outputs/PageHop/game.js', 'utf8');

function part(start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'Missing source boundary: ' + start);
  return source.slice(a, b);
}

const physics = [
  part('  let raf', '  const colors'),
  part('  function pageLineHeight', '  function scan'),
  part('  const gravity', '  const english='),
  part('  const actions=', '  let dead='),
].join('\n');

vm.runInNewContext(physics + `
  W = 900;
  H = 800;
  function hop() {
    buffer = .13;
    let min = y;
    do {
      step(1 / 120);
      min = Math.min(min, y);
    } while (vy < 0);
    return min;
  }
  for (const height of [16, 19.2, 22, 24, 28, 32, 36, 40]) {
    // A new document gets its own initial height.
    delete window.__pageHopJumpHeight;
    document.body = {lineHeight: height + 'px'};
    const paragraph = {lineHeight: height + 'px'};
    const line = i => ({h: 500 - height * i, a: 0, b: 900, paragraph});
    platforms = [line(0)];
    spawn();
    assert.ok(Math.abs(500 - hop() - 2 * height) < .1);
    assert.ok(Math.abs(500 - hop() - 4 * height) < .2);
    spawn();
    platforms = [line(2), line(1), line(0)];
    hop();
    for (let i = 0; i < 50; i++) step(1 / 120);
    assert.equal(ground.h, 500 - 2 * height);
    // Moving to differently styled text or respawning must keep that height.
    paragraph.lineHeight = '72px';
    ground = line(0); y = ground.h; grace = 0; airJumpReady = true;
    assert.ok(Math.abs(500 - hop() - 2 * height) < .1);
    spawn();
    const startY = y;
    assert.ok(Math.abs(startY - hop() - 2 * height) < .1);
  }
  platforms = [];
  ground = null;
  document.body = {};
  assert.equal(pageLineHeight(), 24);
  document.body = {lineHeight:'normal',fontSize:'20px'};
  assert.equal(pageLineHeight(), 30);
  document.body = null;
  document.documentElement = {lineHeight:'28px'};
  assert.equal(pageLineHeight(), 28);
  document.body = {lineHeight:'24px'};
  // Fresh runs must agree even when their spawn text and visible platforms differ.
  for(const [height,top] of [[18,500],[72,650]]){
    delete window.__pageHopJumpHeight;
    platforms=[{a:100,b:600,h:top,paragraph:{lineHeight:height+'px'}}];
    spawn();
    assert.ok(Math.abs(top-hop()-48)<.1);
  }
  // Once initialized, later page style changes also cannot change jump height.
  document.body.lineHeight='40px';
  spawn();
  assert.equal(jumpHeight,48);
  document.body = {};
  platforms = [];
  delete window.__pageHopJumpHeight;
  spawn();
  assert.equal(jumpHeight, 48);

  function walk(gap, direction, speed, offset=0) {
    const paragraph={lineHeight:'72px'};
    const left={a:100,b:300,h:400,paragraph};
    const right={a:300+gap,b:600,h:400+offset,paragraph};
    platforms=[left,right];
    ground=direction===1 ? left : right;
    x=direction===1 ? left.b-.5 : right.a+.5;
    y=ground.h; vx=direction*speed; vy=buffer=drop=grace=flash=0;
    keys.clear();
    keys.add(direction===1 ? 'ArrowRight' : 'ArrowLeft');
    return direction===1 ? right : left;
  }
  for(const direction of [-1,1]){
    for(const speed of [0,255]){
      const next=walk(20,direction,speed);
      for(let i=0;i<24;i++){
        step(1/120);
        assert.equal(y,400);
        assert.equal(vy,0);
      }
      assert.equal(ground,next);
      assert.ok(flash<=0);
    }
    const next=walk(12,direction,255,2);
    for(let i=0;i<10;i++)step(1/120);
    assert.equal(ground,next);
    assert.equal(y,next.h);
  }
  // A stride must not create a solid platform in empty space.
  walk(20,1,0);
  for(let i=0;i<5;i++)step(1/120);
  keys.clear();
  for(let i=0;i<15;i++)step(1/120);
  assert.ok(x>300 && x<320 && !ground && y>400);
  walk(20,1,255);
  step(1/120);
  const card={hidden:true}, dead=false;
  input({type:'keydown',code:'ArrowDown',composedPath:()=>[{}],
    preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(jumpHeight,48);
  step(1/120);
  assert.equal(ground,null);
  assert.ok(vy>115);
  walk(20,1,255);
  step(1/120);
  assert.ok(Math.abs(400-hop()-48)<.1);
  walk(50,1,255);
  for(let i=0;i<6;i++)step(1/120);
  assert.equal(ground,null);
  assert.ok(y>400 && y<401);
  const earlySpeed=vy;
  for(let i=0;i<12;i++)step(1/120);
  assert.ok(vy>earlySpeed && y>405);
  assert.equal(ground,null);
  walk(8,1,255,24);
  for(let i=0;i<40;i++)step(1/120);
  assert.equal(ground,platforms[1]);
  assert.equal(y,424);
`, {assert, performance, window: {}, document: {}, scrollX: 0, scrollY: 0, getComputedStyle: el => el}, {timeout: 2000});
console.log('jump heights, short gaps, walk-off acceleration and landings passed');
