const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('outputs/PageHop/game.js', 'utf8');

// Exercise the real scanner and physics with a single form control.
const field = {
  nodeType: 1, tagName: 'INPUT', type: 'search', placeholder: '  搜索  ', shown: true,
  get value() { throw Error('The game must not read input values'); },
  getAttribute(name) {
    assert.equal(name, 'value');
    assert.ok(['submit', 'button', 'reset'].includes(this.type));
    return this.label;
  },
  matches(selector) {
    if (selector === ':placeholder-shown') return this.shown;
    return selector.split(',').includes(this.tagName.toLowerCase());
  },
  closest() { return null; },
  getBoundingClientRect: () => ({left: 100, right: 300, top: 200, bottom: 250}),
};
const css = {visibility: 'visible', display: 'inline-block', textAlign: 'center'};
for (const side of ['Left', 'Right', 'Top', 'Bottom']) {
  css['padding' + side] = '8px';
  css['border' + side + 'Width'] = '2px';
}
const hint = {opacity: '1', fontSize: '20px'};
const line = {left: 70, right: 110, height: 20};
const range = {
  setStart(node, offset) { this.startOffset = offset; },
  setEnd(node, offset) { this.endOffset = offset; },
  getBoundingClientRect: () => line,
  getClientRects: () => range.lines,
};
const document = {
  documentElement: field, createElement: () => ({style: {}}), createRange: () => range,
};
function part(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return source.slice(a, b);
}
vm.runInNewContext([
  part('  let raf', '  const colors'),
  part('  const placeholderProbe=', '  function spawn('),
  part('  function step(dt)', '  let dead='),
].join('\n') + `
  const cuts=new Map();
  W=800; H=600;
  scan();
  assert.equal(platforms.length,1);
  assert.equal(glyphs.length,0);
  assert.equal(placeholderProbe.style.width,'180px');
  assert.equal(placeholderProbe.style.fontSize,'20px');
  assert.equal(placeholderProbe.style.textAlign,'center');
  const p=platforms[0];
  assert.deepEqual([p.a,p.b,p.h,p.start,p.end],[180,220,217,2,4]);
  x=200; y=180;
  for(let i=0;i<45;i++)step(1/120);
  assert.equal(ground,p);
  assert.equal(y,p.h);
  field.shown=false;
  scan();
  assert.equal(ground,null);
  assert.equal(platforms.length,0);
  step(1/120);
  assert.ok(y>p.h);
  field.shown=true;
  line.left=-10; line.right=210;
  scan();
  assert.deepEqual([platforms[0].a,platforms[0].b],[110,290]);
  hint.opacity='0';
  scan();
  assert.equal(platforms.length,0);
  hint.opacity='1';
  field.placeholder='   ';
  scan();
  assert.equal(platforms.length,0);

  // Google uses submit inputs with centered labels and no text children.
  field.placeholder='';
  field.label='Google Search';
  css.fontSize='14px';
  line.left=44; line.right=136; line.height=16;
  hint.opacity='0';
  for(const type of ['submit','button','reset']){
    field.type=type;
    scan();
    assert.equal(platforms.length,1,type);
    assert.equal(fields.size,0);
    assert.equal(glyphs.length,0);
    assert.equal(placeholderProbe.textContent,field.label);
    assert.equal(placeholderProbe.style.fontSize,'14px');
    const ledge=platforms[0];
    assert.deepEqual([ledge.a,ledge.b,ledge.h],[154,246,218.6]);
    ground=null; x=200; y=180; vy=0;
    for(let i=0;i<45;i++)step(1/120);
    assert.equal(ground,ledge);
  }
  field.label=' 手气不错 ';
  line.left=62; line.right=118;
  scan();
  assert.deepEqual([ground.a,ground.b,ground.start,ground.end],[172,228,1,5]);
  css.color='rgba(0, 0, 0, 0)';
  scan();
  assert.equal(platforms.length,0);
  css.color='black';
  for(const label of [null,'','   ']){
    field.label=label;
    scan();
    assert.equal(platforms.length,0);
  }
  field.label='private';
  for(const type of ['text','search','password','hidden','email','number']){
    field.type=type;
    scan();
    assert.equal(platforms.length,0);
  }
  hint.opacity='1';

  // Baidu sets the search hint on a textarea after loading. Its first line
  // stays at the top even when the field is taller than the line height.
  field.tagName='TEXTAREA';
  field.placeholder='';
  scan();
  assert.equal(platforms.length,0);
  field.placeholder='搜索一下';
  field.getBoundingClientRect=()=>({left:100,right:600,top:200,bottom:249});
  css.lineHeight='26px';
  css.textAlign='start';
  for(const side of ['Left','Right','Top','Bottom']){
    css['padding'+side]='0px';
    css['border'+side+'Width']='0px';
  }
  css.paddingRight='6px';
  hint.paddingLeft='1px';
  hint.fontSize='16px';
  range.lines=[{left:0,right:64,top:4,height:18}];
  scan();
  assert.equal(platforms.length,1);
  assert.equal(glyphs.length,0);
  assert.equal(placeholderProbe.style.lineHeight,'26px');
  assert.equal(placeholderProbe.style.width,'493px');
  assert.deepEqual([platforms[0].a,platforms[0].b,platforms[0].h],[101,165,205.8]);
  x=140; y=170; vy=0;
  for(let i=0;i<45;i++)step(1/120);
  assert.equal(ground,platforms[0]);
  field.placeholder='换一条热搜';
  range.lines[0].right=80;
  scan();
  assert.equal(ground.b,181);
  field.shown=false;
  scan();
  assert.equal(ground,null);
  assert.equal(platforms.length,0);
  field.shown=true;
  field.placeholder='第一行\\n第二行\\n第三行';
  range.lines.push({left:0,right:48,top:30,height:18},{left:0,right:48,top:56,height:18});
  scan();
  assert.equal(platforms.length,2);
  assert.equal(platforms[1].h,231.8);
`, {
  assert, document, field, hint, line, css, range, host: {}, root: {append() {}}, syncBug() {}, eatenIcons:new Map(),
  changes: {observe() {}, disconnect() {}},
  getComputedStyle: (el, pseudo) => pseudo === '::placeholder' ? hint : css,
  scrollX: 0, scrollY: 0,
}, {timeout: 2000});
console.log('button and placeholder landing, clipping, visibility and input privacy passed');
