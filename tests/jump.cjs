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
  part('  const loads=', '  const fields='),
  part('  const gravity', '  const quotesByLanguage='),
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
  // Text metrics and a stale cache from an earlier version cannot change a jump.
  window.__pageHopJumpHeight=33;
  for (const height of [16, 19.2, 22, 24, 28, 32, 36, 40, 72]) {
    document.body = {lineHeight: height + 'px'};
    const line = h => ({h, a: 0, b: 900, paragraph:document.body});
    platforms = [line(500)];
    spawn();
    assert.ok(Math.abs(500 - hop() - 72) < .1);
    assert.ok(Math.abs(500 - hop() - 144) < .2);
    spawn();
    platforms = [line(427), line(428), line(500-height), line(500)];
    hop();
    for (let i=0;i<50;i++) step(1/120);
    assert.equal(ground.h,428);
  }
  document.body=null;
  platforms=[];
  spawn();
  assert.equal(jumpHeight,72);
  assert.equal(window.__pageHopJumpHeight,33);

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
  assert.equal(jumpHeight,72);
  step(1/120);
  assert.equal(ground,null);
  assert.ok(vy>115);
  walk(20,1,255);
  step(1/120);
  assert.ok(Math.abs(400-hop()-72)<.1);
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
console.log('fixed jump height, short gaps, walk-off acceleration and landings passed');
