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
  part('  function paragraphHeight', '  function scan'),
  part('  const gravity', '  // Only the sprite'),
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
  }
  platforms = [];
  ground = null;
  assert.equal(paragraphHeight(), 24);
`, {assert, scrollX: 0, scrollY: 0, getComputedStyle: el => el}, {timeout: 2000});
console.log('jump heights and platform landings passed');
