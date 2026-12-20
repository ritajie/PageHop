const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('outputs/PageHop/game.js', 'utf8');

function box(tagName, left, top, width, height, css, ...children) {
  const el = {
    nodeType: 1, tagName, firstChild: children[0], textContent: 'Title',
    style: {display: 'block', visibility: 'visible', contain: 'none',
      overflowX: 'visible', overflowY: 'visible', ...css},
    getBoundingClientRect: () => ({left, top, width, height, right: left+width, bottom: top+height}),
    matches: () => false, closest: () => null, getAttribute: () => null, hasAttribute: () => false,
  };
  children.forEach((child, i) => {
    child.parentElement = el;
    child.nextSibling = children[i+1];
  });
  return el;
}
function title(left, top) {
  return box('H1', left, top, 200, 20, {}, {nodeType: 3, data: 'Title', length: 5});
}

// Like YouTube's watch page, the app is out of flow and both root boxes are flat.
const heading = title(400, 575);
const panel = box('DIV', 950, 100, 120, 80, {overflowX:'hidden', overflowY:'auto'},
  title(930, 120), title(930, 200));
const app = box('YTD-APP', 0, 0, 1280, 2806, {position:'absolute'}, heading, panel, title(400, 800));
const body = box('BODY', 0, 0, 1280, 0, {overflowX:'auto', overflowY:'scroll'}, app);
const html = box('HTML', 0, 0, 1280, 0, {}, body);
const document = {
  documentElement: html, body,
  createRange: () => ({
    setStart(node, offset) { this.node = node; this.startOffset = offset; },
    setEnd(node, offset) { this.endOffset = offset; },
    getClientRects() { return [this.node.parentElement.getBoundingClientRect()]; },
  }),
};
const scanner = source.slice(source.indexOf('  function* placeholderRects'), source.indexOf('  const quotesByLanguage='));
const step = source.slice(source.indexOf('  function step(dt)'), source.indexOf('  let dead='));
vm.runInNewContext(scanner + step + `
  const W=1280, H=720, keys=new Set();
  let ground=null, x,y,vx,vy,drop,buffer,flash,airJumpReady,age=0,grace=0;
  scan();
  assert.equal(platforms.length,2);
  assert.deepEqual([platforms[0].a,platforms[0].b,platforms[0].h],[950,1070,122]);
  spawn();
  assert.equal(ground.node,heading.firstChild);
  scan();
  assert.equal(ground.node,heading.firstChild);
  buffer=.13;
  step(1/120);
  assert.equal(ground,null);
  for(let i=0;i<80;i++)step(1/120);
  assert.equal(ground.node,heading.firstChild);

  // When the root handles overflow itself, body can be an independent scroller.
  html.style.overflowX=html.style.overflowY='auto';
  scan();
  assert.equal(platforms.length,0);
  assert.equal(ground,null);
  body.style.overflowX=body.style.overflowY='visible';
  scan();
  assert.equal(platforms.length,2);

  html.style.overflowX=html.style.overflowY='visible';
  body.style.overflowX=body.style.overflowY='hidden';
  body.style.contain='paint';
  scan();
  assert.equal(platforms.length,0);
`, {
  assert, document, html, body, heading, window: {}, getComputedStyle: el => el.style,
  host: {}, cuts: new Map(), eatenIcons: new Set(), syncBug() {},
}, {timeout: 2000});
console.log('viewport overflow, nested clipping, spawn and landing passed');
