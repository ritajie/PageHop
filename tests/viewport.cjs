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
    getClientRects() {
      if (this.node.unrendered) return [];
      const rect = this.node.parentElement.getBoundingClientRect();
      const width = this.node.charWidth ?? rect.width / this.node.length;
      return [{...rect, left: rect.left + this.startOffset*width, right: rect.left + this.endOffset*width}];
    },
  }),
};
const targets = new Set();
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

  // GitHub renders the formatted date in an open shadow root. The light DOM
  // has fallback text, but its range has no layout boxes.
  const date={nodeType:3,data:'on Aug 18, 2023',length:15,charWidth:6};
  const span=box('SPAN',204,307,90,18,{display:'inline'},date);
  const time=box('RELATIVE-TIME',200,307,94,18,{display:'inline'},
    {nodeType:3,data:'Aug 18, 2023',length:12,unrendered:true});
  time.shadowRoot={firstChild:span};
  html.firstChild=time;
  scan();
  assert.equal(platforms.length,1);
  assert.equal(platforms[0].node,date);
  assert.deepEqual([platforms[0].a,platforms[0].b],[204,294]);
  assert.ok(observed.has(time.shadowRoot));
  x=250;y=260;vy=vx=0;buffer=grace=drop=0;
  for(let i=0;i<45;i++)step(1/120);
  assert.equal(ground.node,date);
  date.data='today';date.length=5;
  scan();
  assert.equal(platforms[0].b,234);
  assert.equal(ground,null);

  // A slot renders its assigned content once, or its fallback when empty.
  const fallback=title(350,310), assigned=title(270,310);
  const slot=box('SLOT',0,0,0,0,{display:'contents'},fallback);
  slot.assignedNodes=()=>[assigned];
  time.firstChild=assigned;
  time.shadowRoot.firstChild=slot;
  scan();
  assert.equal(glyphs.length,1);
  assert.equal(glyphs[0].node,assigned.firstChild);
  slot.assignedNodes=()=>[];
  scan();
  assert.equal(glyphs.length,1);
  assert.equal(glyphs[0].node,fallback.firstChild);
  html.firstChild=null;
  scan();
  assert.ok(!observed.has(time.shadowRoot));
`, {
  assert, document, html, body, heading, box, title, window: {}, getComputedStyle: el => el.style,
  observed: targets, changes: {observe(node) {targets.add(node);}, disconnect() {targets.clear();}},
  host: {}, cuts: new Map(), eatenIcons: new Set(), syncBug() {},
}, {timeout: 2000});
console.log('viewport overflow, nested clipping, shadow DOM, slots and landing passed');
