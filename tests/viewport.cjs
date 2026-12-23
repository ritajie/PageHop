const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('outputs/PageHop/game.js', 'utf8');

function box(tagName, left, top, width, height, css, ...children) {
  const el = {
    nodeType: 1, tagName, localName: tagName.toLowerCase(), namespaceURI: 'http://www.w3.org/1999/xhtml',
    firstChild: children[0], textContent: 'Title',
    style: {display: 'block', visibility: 'visible', contain: 'none', zIndex: 'auto',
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
      if (this.node.lines) return this.node.lines;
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

  // A theme reveals a title by changing only its id. A content blocker
  // can then collapse the banner above it via an arbitrary attribute.
  for(const name of ['id','data-theme','data-hide-banner']){
    assert.ok(watchOptions.attributes && (!watchOptions.attributeFilter ||
      watchOptions.attributeFilter.includes(name)), 'Observe '+name);
  }
  const link=box('A',180,330,200,20,{display:'none'}, {nodeType:3,data:'Title',length:5});
  html.firstChild=link;
  scan();
  assert.equal(platforms.length,0);
  link.id='linkTitle';
  link.style.display='block';
  scan();
  x=260;y=302;vy=vx=0;buffer=grace=drop=0;
  for(let i=0;i<30;i++)step(1/120);
  assert.equal(ground.node,link.firstChild);
  link.getBoundingClientRect=title(180,234).getBoundingClientRect;
  scan();
  assert.equal(ground?.node,link.firstChild);
  assert.equal(y,236);
  assert.equal(platforms.length,1);

  // Both lines of one unbroken run have the same node and start offset.
  // When a banner appears, the first line takes the second line's old spot.
  const linesAt=top=>[top,top+20].map(t=>title(180,t).getBoundingClientRect());
  link.firstChild.lines=linesAt(234);
  scan();
  land(platforms[1]);
  link.firstChild.lines=linesAt(254);
  scan();
  assert.equal(y,276);
  assert.equal(ground,platforms[1]);
  link.style.display='none';
  scan();
  assert.equal(ground,null);
  assert.equal(platforms.length,0);

  // A collapsed GitLab checklist still returns range boxes over the buttons
  // below it. Only the first direct summary is painted while closed.
  const summary=box('SUMMARY',100,200,200,20,{}, {nodeType:3,data:'Scope',length:5});
  const paragraph=title(120,280);
  const details=box('DETAILS',100,200,700,20,{},
    {nodeType:3,data:'Intro',length:5},summary,paragraph,
    box('SUMMARY',100,320,200,20,{}, {nodeType:3,data:'Extra',length:5}));
  html.firstChild=details;
  details.open=false;
  scan();
  assert.deepEqual(platforms.map(p=>p.node),[summary.firstChild]);
  assert.deepEqual(glyphs.map(p=>p.node),[summary.firstChild]);
  details.open=true;
  scan();
  x=220;
  land(platforms.find(p=>p.node===paragraph.firstChild));
  details.open=false;
  scan();
  assert.equal(ground,null);
  assert.deepEqual(platforms.map(p=>p.node),[summary.firstChild]);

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

  // V2EX's saved nodes render #linkTitle in a closed <node-sidebar>.
  // Only the extension API can see the text. The host spans the whole row.
  const remote={nodeType:3,data:'远程工作',length:4,charWidth:14};
  const linkTitle=box('A',1146,319,56,16,{display:'inline'},remote);
  linkTitle.id='linkTitle';
  const sidebar=box('NODE-SIDEBAR',1105,310,170,34,{});
  const closed={mode:'closed',firstChild:box('DIV',1105,310,170,34,{},linkTitle)};
  sidebar.shadowRoot=null;
  const svg=box('SVG',800,100,200,200,{});
  svg.namespaceURI='http://www.w3.org/2000/svg';
  html.firstChild=box('DIV',800,100,480,350,{},sidebar,svg,box('SELECT',900,300,60,30,{}));
  chrome.dom.openOrClosedShadowRoot=el=>{
    assert.notEqual(el,svg);
    assert.notEqual(el.tagName,'SELECT');
    return el===sidebar ? closed : null;
  };
  scan();
  assert.equal(platforms.length,1,'Closed sidebar title should be a platform');
  assert.deepEqual([platforms[0].a,platforms[0].b],[1146,1202]);
  assert.ok(observed.has(closed));
  x=1174;y=280;vy=vx=0;buffer=grace=drop=0;
  for(let i=0;i<35;i++)step(1/120);
  assert.equal(ground?.node,remote);
  scan();
  assert.equal(ground?.node,remote);
  remote.data='远';remote.length=1;
  scan();
  assert.equal(platforms[0].b,1160);
  assert.equal(ground,null);
  delete chrome.dom.openOrClosedShadowRoot;
  scan();
  assert.equal(platforms.length,0,'Without a privileged API the host must not become a platform');
  assert.ok(!observed.has(closed));
  globalThis.browser={runtime:{id:'firefox-test'}};
  sidebar.openOrClosedShadowRoot=closed;
  scan();
  assert.equal(platforms[0].node,remote);
  assert.ok(observed.has(closed));
  delete globalThis.browser;
  html.firstChild=null;
  scan();
  assert.ok(!observed.has(closed));

  // The text box can extend above a tightly cropped video caption. Keep the
  // visible row, but not an earlier row with only its bottom edge showing.
  html.firstChild=box('DIV',100,500,390,16,{overflowY:'hidden'},
    title(100,483),title(100,496));
  scan();
  assert.equal(platforms.length,1);
  assert.deepEqual([platforms[0].a,platforms[0].b,platforms[0].h],[100,300,500]);

  // Douyin translates a one-slide track above the viewport after swiping.
  // Later slides overflow its own box but are visible inside the player.
  const caption=title(176,630),danmu=title(310,120),reply=title(970,210);
  const slide=box('DIV',160,56,1120,650,{overflowX:'hidden',overflowY:'hidden'},caption,danmu,reply);
  const track=box('DIV',160,-1268,1120,650,{display:'flex',transform:'matrix(1,0,0,1,0,-1324)'},
    title(176,-700),slide,title(310,790));
  track.clientHeight=650;
  track.scrollHeight=6608;
  html.firstChild=box('DIV',160,56,1120,664,{overflowX:'hidden',overflowY:'hidden'},track);
  scan();
  assert.equal(platforms.length,3);
  assert.equal(platforms[0].node,danmu.firstChild);
  assert.equal(platforms[1].node,reply.firstChild);
  assert.equal(platforms[2].node,caption.firstChild);
  x=240;y=615;vy=vx=0;buffer=grace=drop=0;
  for(let i=0;i<20;i++)step(1/120);
  assert.equal(ground.node,caption.firstChild);
  track.style.overflowY='hidden';
  scan();
  assert.equal(platforms.length,0);
  assert.equal(ground,null);

  // An independent comment scroller moves by exactly one row. Keep the
  // original comment underfoot even with another line now at the old height.
  const comment=title(700,250),other=title(700,290);
  const list=box('DIV',700,200,250,100,{overflowY:'scroll'},comment,other);
  list.scrollTop=0;
  html.firstChild=list;
  for(const el of [comment,other]){
    const rect=el.getBoundingClientRect();
    el.getBoundingClientRect=()=>({...rect,top:rect.top-list.scrollTop,bottom:rect.bottom-list.scrollTop});
  }
  scan();
  x=745;land(platforms[0]);
  list.scrollTop=40;
  scan();
  assert.equal(ground.node,comment.firstChild);
  assert.equal(y,212);
  list.scrollTop=80;
  scan();
  assert.equal(ground,null);
  assert.equal(platforms.length,1);

  // The player clips scrolling messages. No mutation or new text measurement
  // occurs between frames, even as a message enters from outside the player.
  const message=title(0,100);
  let left=810;
  message.isConnected=true;
  message.getBoundingClientRect=()=>({left,right:left+200,width:200,top:100,bottom:120,height:20});
  html.firstChild=box('DIV',100,60,700,350,{overflowX:'hidden',overflowY:'hidden'},
    message,title(320,300));
  document.getAnimations=()=>[{effect:{target:message},playState:'running',transitionProperty:'transform'}];
  scan();
  assert.equal(platforms.length,1);
  const fixedRow=platforms[0];
  left=735;
  updateMotion();
  assert.equal(platforms[1],fixedRow);
  assert.deepEqual([platforms[0].a,platforms[0].b],[735,800]);
  x=760;y=85;vy=vx=0;buffer=grace=drop=0;
  for(let i=0;i<20;i++)step(1/120);
  assert.equal(ground.node,message.firstChild);
  left=600;
  updateMotion();
  assert.equal(x,625);
  assert.equal(ground,platforms[0]);
  assert.deepEqual([glyphs[1].a,glyphs[1].b],[600,800]);
  left=480;
  scan();
  assert.equal(x,505);
  assert.equal(ground.node,message.firstChild);
  left=50;
  updateMotion();
  assert.equal(ground,null);
  assert.deepEqual([platforms[0].a,platforms[0].b],[100,250]);
  message.isConnected=false;
  updateMotion();
  assert.equal(platforms.length,1);
  assert.equal(glyphs.length,1);

  // V2EX Polish paints over the separators and last reply, then raises
  // the author and time above the opaque ::after layer.
  const author=box('A',100,200,200,20,{}, {nodeType:3,data:'tinywind',length:8});
  const lastReply=box('A',430,200,200,20,{}, {nodeType:3,data:'Gonier',length:6});
  const raised={position:'relative',zIndex:'2'};
  const timeLabel=box('SPAN',320,200,60,20,raised,{nodeType:3,data:'几秒前',length:3});
  const row=box('DIV',100,200,600,24,{display:'flex',position:'relative',pointerEvents:'none'},
    box('STRONG',100,200,200,20,raised,author),
    {nodeType:3,data:'•',length:1},timeLabel,
    box('STRONG',430,200,200,20,{},lastReply));
  row.clientWidth=600;row.clientHeight=24;
  row.after={content:'""',display:'block',position:'absolute',visibility:'visible',zIndex:'1',
    top:'0px',left:'0px',width:'600px',height:'30px',backgroundColor:'rgb(255, 255, 255)',
    opacity:'1',transform:'none',translate:'none',clipPath:'none',maskImage:'none'};
  html.firstChild=row;
  scan();
  assert.equal(platforms.length,2);
  assert.deepEqual(platforms.map(p=>p.node),[author.firstChild,timeLabel.firstChild]);
  assert.deepEqual(glyphs.map(p=>p.node),[author.firstChild,timeLabel.firstChild]);
  x=500;y=180;vy=vx=0;buffer=grace=drop=0;
  for(let i=0;i<30;i++)step(1/120);
  assert.ok(y>220 && !ground);
  for(const change of [{opacity:'.5'},{backgroundColor:'rgba(255, 255, 255, 0.5)'},
    {width:'20px'},{content:'none'},{zIndex:'-1'},{translate:'100%'}]){
    const original=row.after;
    row.after={...original,...change};
    scan();
    assert.ok(glyphs.some(p=>p.node===lastReply.firstChild));
    row.after=original;
  }
  x=500;land(platforms.find(p=>p.node===lastReply.firstChild));
  scan();
  assert.equal(ground,null);
`, {
  assert, document, html, body, heading, box, title, window: {}, chrome: {dom:{}},
  getComputedStyle: (el,part) => part==='::after' ? el.after || {content:'none'} : el.style,
  observed: targets, changes: {observe(node) {targets.add(node);}, disconnect() {targets.clear();}},
  host: {}, cuts: new Map(), eatenIcons: new Set(), syncBug() {},
}, {timeout: 2000});
console.log('viewport overflow, nested scrolling, clipped titles, moving platforms, shadow DOM, slots and covered text passed');
