const assert = require('node:assert/strict');
const src = require('node:fs').readFileSync(__dirname+'/../outputs/PageHop/game.js','utf8');
function cut(a,b){
  const start=src.indexOf(a),end=src.indexOf(b,start+1);
  assert(start>=0 && end>start);
  return src.slice(start,end);
}
const code=cut('  function joinTextLines','  const fields')+cut('  const types=','  function reset(){');

// Capture the sprite in its own coordinates, independent of flight and screen position.
const ctx={save(){},restore(){},translate(){}};
function render(paint){
  const pixels=Array.from({length:32},()=>Array(32).fill(null));
  const frame={pixels,angle:0,sx:1,sy:1};
  Object.assign(ctx,{
    scale(sx,sy){frame.sx*=sx;frame.sy*=sy},
    rotate(angle){frame.angle+=angle},
    fillRect(x,y,w,h){
      for(let j=0;j<h;j++)for(let i=0;i<w;i++)pixels[16+y+j][16+x+i]=this.fillStyle;
    }
  });
  paint();
  return frame;
}
function countCrosses(pixels){
  // Check both diagonals and the contrasting background of the 5 x 5 eye.
  let count=0;
  for(let y=2;y<30;y++)for(let x=2;x<30;x++){
    const ink=pixels[y][x],paper=pixels[y][x+1];
    if(!ink||!paper||ink===paper)continue;
    let match=true;
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      if(pixels[y+j][x+i]!==(Math.abs(i)===Math.abs(j)?ink:paper))match=false;
    }
    if(match)count++;
  }
  return count;
}
const {firstTouch,test}=new Function('assert','ctx','render','countCrosses',`
let dir=1,x=120,y=120,age=0,dirty=false,dead=false,W=1000,H=500,jumpHeight=72;
let bits=[],cuts=new Map(),holes=new Set(),colors={},sx=0,sy=0,fields=new Map();
let vx=0,vy=0,ground=null,grace=0,buffer=0,drop=0,airJumpReady=true,flash=0,drag=null,knockback=0;
function release(){drag=null}
let celebrations=0;
function celebrate(){celebrations++}
let sample=.45;
const Math=Object.create(globalThis.Math);
Math.random=()=>sample;
const getComputedStyle=()=>({fontSize:'20px',fontStyle:'normal',fontWeight:'400',fontFamily:'sans-serif',color:'black'});
function findLetter(p,at){
  const n=p.node;
  const which=Math.floor((at-n.left)/20);
  const left=n.left+which*20,top=p.h-2;
  return {startContainer:n,toString:()=>'字',getBoundingClientRect:()=>({left,top,right:left+20,bottom:top+20,width:20,height:20})};
}
`+code+`
return {firstTouch,test(){
  function tick(dt=1/120){age+=dt;advanceBug(x,y,dt)}
  function advance(s){for(let i=0;i<Math.round(s*120);i++)tick()}
  function finishFall(){
    const points=score;
    let lastY;
    for(let i=0;i<360&&fallen;i++){
      assert.equal(bug,null,'no live bug during knockout');
      lastY=fallen.y;
      tick();
    }
    assert.equal(fallen,null);
    assert(lastY>=H-16,'the bug must drop past the ledges to the screen bottom');
    assert.equal(score,points);
  }
  function awaitSpawn(){
    for(let i=0;i<240&&!bug;i++)tick();
    assert(bug && !fallen);
  }
  const base={closest:()=>null,isConnected:true};
  const node={...base,getBoundingClientRect:()=>({left:160,top:130,right:190,bottom:160,height:30,width:30})};
  const icon={node,a:160,b:190,top:130,bottom:160,h:130,icon:true};
  syncBug([icon]);
  for(let i=0;i<types.length;i++){
    sample=(i+.5)/types.length;
    if(fallen)finishFall();
    awaitSpawn();
    assert.equal(bug.kind,types[i]);
    assert.equal(bug.target,null);
    assert.equal(countCrosses(render(drawBug).pixels),0);
    const prior=bug;
    advanceBug(x,y,1/120);
    assert.equal(bug,prior);
    bug.x=100;bug.y=80;
    x=100;y=58;
    touchBug(100,168);
    assert.equal(impact.touch.move,'up');assert.equal(bug,null);assert.equal(score,i+1);
    assert.equal(fallen.kind,types[i]);assert.equal(fallen.facing,prior.facing);
    assert.equal(fallen.at,age);assert.equal(fallen.y,80);
    touchBug(100,168);assert.equal(score,i+1);
    assert.equal(celebrations,score);
    advance(.7);assert.equal(bug,null);
    assert(Math.abs(fallen.x-100)<1e-6);
    const pose=render(paintFallen);
    const cos=Math.cos(pose.angle);
    assert.deepEqual([pose.sx*cos,pose.sy*cos],[-prior.facing,-1],'the last pose is upside down');
    assert.equal(countCrosses(pose.pixels),prior.kind==='snail'?2:1);
  }
  // These phases put the live wings up and down. Knocked-out wings stay folded.
  const wings=(t,ko)=>render(()=>paintBug('fly',0,0,1,t,false,ko)).pixels;
  assert.notDeepEqual(wings(.04,false),wings(.12,false));
  assert.deepEqual(wings(.04,true),wings(.12,true));
  x=10;y=490;
  let cancelled=0;
  node.animate=()=>({pause(){},cancel(){cancelled++}});
  sample=.4;
  finishFall();awaitSpawn();advance(3);
  assert.equal(bug.target,null);
  advance(5);assert.equal(bug.target.node,node);
  const partial=bug.target;
  age=partial.arrival+15.01;bite(partial);
  assert.equal(partial.mask.currentTime,500);
  hitBug(null);assert.equal(cancelled,1);assert.equal(eatenIcons.size,0);
  finishFall();awaitSpawn();advance(8);const full=bug.target;
  age=full.arrival+30.1;bite(full);
  assert.equal(eatenIcons.size,1);assert.equal(eaten,1);
  syncBug([]);dirty=false;assert.ok(bug.falling);
  hitBug(null);assert.equal(eatenIcons.size,1);assert.equal(cancelled,1);
  finishFall();
  const textNode={...base,left:200,parentElement:base};
  const line=(a,b,h=150,flow=textNode)=>({node:textNode,a,b,top:h-2,bottom:h+18,h,flow,icon:false});
  function place(kind,at,facing=1){
    bug={kind,x:at,y:150-foot,ledge:ledges[0],scrollX:sx,scrollY:sy,target:null,facing};
    wander();bug.waitUntil=age;
  }
  const row=[line(200,440)];
  syncBug(row);dirty=false;
  for(const kind of types.filter(k=>k!=='fly')){
    place(kind,230);
    const before=bug.x;
    advance(3);
    assert(Math.abs(bug.x-before-pace[kind]*3)<.001);
    assert.equal(bug.y,141);assert.equal(bug.target,null);
    advance(7);
    const t=bug.target;
    assert(t && t.range);
    const foodX=bug.x;
    for(let i=0;i<23;i++){
      advance(1);
      syncBug(row);
      assert.equal(bug.target,t);
      assert.equal(bug.x,foodX);
      assert.equal(bug.y,141);
    }
    assert.ok(holes.has(t.range));
    hitBug(null);assert(!holes.has(t.range));
    finishFall();
  }
  place('worm',240);advance(9);
  const prior=bug,meal=bug.target;
  assert(meal);
  age=meal.arrival+29.99;bite(meal);
  assert.equal(bug.target,meal);assert.equal(eaten,1);
  age+=.02;bite(meal);
  assert.equal(holes.size,1);assert.equal(cuts.get(textNode)[0],meal.range);
  assert.equal(eaten,2);assert.equal(bug.target,null);assert.equal(bug,prior);
  const split=[line(200,meal.left),line(meal.left+meal.width,440)];
  syncBug(split);dirty=false;advance(2);
  assert.equal(bug.y,141);assert.equal(bug.target,null);assert(bug.x<meal.left);
  // Walking has no step-over grace. A removed glyph splits a continuous row.
  bug=null;
  syncBug([line(200,240),{...line(240,250),space:true},line(250,300),line(310,440),line(250,450,220)]);
  assert.equal(ledges.length,3);assert.equal(ledges[0].b,300);
  sample=.1;place('ant',299.99);tick();
  assert.equal(bug.facing,-1);assert(!bug.falling);
  sample=.01;advance(.6);assert(!bug.falling);assert(bug.x<300);
  place('worm',299.99);tick();assert(bug.falling);
  const fallX=bug.x;
  for(let i=0;i<90&&bug.falling;i++){
    const prev=bug.y;tick();assert(bug.y>=prev);assert.equal(bug.x,fallX);
  }
  assert.equal(bug.y,211);assert(!bug.falling);
  place('snail',200);bug.facing=-1;tick();assert(bug.falling);
  for(let i=0;i<150 && bug;i++)tick();
  assert.equal(bug,null);
  // Rebind a moving crawler on scroll, and fall if its support is shot away.
  sample=.42;syncBug(row);place('worm',350);
  sy=50;syncBug([line(200,440,100)]);assert.equal(bug.y,91);
  syncBug([line(200,320,100),line(366,440,100)]);assert(bug.falling);
  // Check both path curvature and nonuniform speed, including vertical tracks.
  for(const [ex,ey] of [[380,141],[310,244],[410,277]]){
    place('fly',310);bug.ledge=null;
    setFlight(ex,ey,null);const f=bug.flight;
    const sampleAt=u=>{age=f.begin+f.duration*u;flyStep();return [bug.x,bug.y]};
    const [x1,y1]=sampleAt(.1),[xm,ym]=sampleAt(.5);
    assert(Math.abs((xm-f.ax)*(ey-f.ay)-(ym-f.ay)*(ex-f.ax))>200);
    assert(Math.hypot(x1-f.ax,y1-f.ay)<.09*Math.hypot(ex-f.ax,ey-f.ay));
    sampleAt(1.01);assert.equal(bug.x,ex);assert.equal(bug.y,ey);
  }
  syncBug(row);place('fly',320);bug.ledge=null;
  advance(3);assert.equal(bug.target,null);
  for(let i=0;i<3000&&!bug.target;i++)tick();
  assert(bug.target);const still=bug.x,flightMeal=bug.target;
  advance(28);assert.equal(bug.target,flightMeal);assert.equal(bug.x,still);
  advance(2.1);assert.equal(bug.target,null);assert.equal(eaten,3);
  // A knockout is visual only. It passes through platforms and cannot score twice.
  bug=null;dirty=false;
  syncBug([...row,line(200,440,260)]);
  function knock(dx,dy,shot=0){
    place('beetle',320,-1);
    const {x:cx,y:cy}=bug,points=score;
    x=cx;y=cy+16;
    if(shot)hitBug(null,shot);
    else touchBug(x-dx*100,y-dy*100);
    assert.equal(bug,null);assert.equal(score,points+1);
    assert.equal(fallen.x,cx);assert.equal(fallen.y,cy);
    const {vx,spin}=fallen;
    assert.equal(Math.abs(spin),1);
    assert(dx?vx*dx>0:Math.abs(vx)<1e-6);
    advance(.1);
    const angle=render(paintFallen).angle;
    assert(angle*spin>0 && Math.abs(angle)<Math.PI,'the sprite turns in the direction of impact');
    assert(dx?(fallen.x-cx)*dx>0:Math.abs(fallen.x-cx)<1e-6);
    const travelY=fallen.y-cy;
    touchBug(cx,cy+16);assert.equal(score,points+1);
    x=10;y=490;
    finishFall();
    return {travelY,spin};
  }
  const right=knock(1,0),left=knock(-1,0);
  assert.equal(right.spin,-left.spin);
  assert(right.travelY<0 && left.travelY<0);
  assert(knock(0,-1).travelY<right.travelY);
  assert(knock(0,1).travelY>0);
  knock(1,-1);knock(-1,1);
  knock(1,0,1);knock(-1,0,-1);
  // Move the robot explicitly so collision detection sees the entire approach.
  function robotAt(px,py=150){
    x=px;y=py;vx=vy=knockback=flash=0;
    ground=py===150?ledges[0]:null;
  }
  function moveTo(px,py=150){
    const oldX=x,oldY=y;
    x=px;y=py;age+=1/120;advanceBug(oldX,oldY,1/120);
  }
  bug=null;syncBug(row);
  assert(types.includes('bombardier'));
  place('bombardier',280);robotAt(420);advance(.4);
  assert.equal(bug.facing,1);assert.equal(knockback,0);assert.equal(gas,null);
  for(const side of [1,-1]){
    gas=null;
    if(side>0){
      place('bombardier',320,side);robotAt(417);
    }else{
      place('bombardier',335,side);robotAt(210);vx=120;
    }
    // An approaching robot and a stationary one both trigger the warning turn.
    for(let i=0;i<20;i++)moveTo(x+vx/120);
    assert.equal(bug.facing,-side);
    assert.equal(vy,0);assert.equal(knockback,0);assert.equal(gas,null);
    for(let i=0;i<24&&!knockback;i++)moveTo(x+vx/120);
    assert(vx*side>0 && vy<0 && knockback>0,'the blast pushes out and up');
    assert.equal(ground,null);assert.equal(gas.side,side);
  }
  // Rush from either side, including inside the warning distance and while
  // waiting for a layout rescan. The turn must not expose the guarded side.
  for(const side of [-1,1]){
    for(const distance of [24,48,79,117,145]){
      dirty=distance===79;
      gas=null;place('bombardier',320,side);
      robotAt(320+distance*side);vx=-side*255;
      const points=score;
      for(let i=0;i<72 && bug && !knockback;i++)moveTo(x+vx/120);
      assert.ok(bug && score===points && knockback>0 && gas?.side===side);
      assert.ok((x-bug.x)*side>0 && vx*side>0);
    }
  }
  dirty=false;
  // Escaping the original line of fire during the wind-up avoids the blast.
  for(const [px,py] of [[417,70],[235,150]]){
    gas=null;place('bombardier',320);
    robotAt(417);advance(.13);
    assert.equal(bug.facing,-1);
    robotAt(px,py);advance(.35);
    assert.equal(gas.side,1,'a missed blast stays on the original side');
    assert.equal(knockback,0);assert.equal(vx,0);assert.equal(vy,0);
  }
  // Turning to defend must not abandon the partially eaten letter.
  place('bombardier',310);
  robotAt(10,490);
  startMeal(foodAt(food[0],321));
  advance(3.1);
  const current=bug.target,stage=current.stage;
  assert(stage>0 && holes.has(current.range));
  robotAt(407);advance(.35);
  assert(knockback>0);assert.equal(bug.target,current);
  assert(current.stage>=stage && holes.has(current.range));
  robotAt(10,490);advance(2);
  assert.equal(bug.target,current);assert(current.stage>stage);
  releaseBite();
  // Approaches from the rear and direct jumps still score on first contact.
  for(const [px,py,move] of [[240,150,'side'],[320,235,'up']]){
    const points=score;
    gas=null;place('bombardier',320);robotAt(px,py);advance(.4);
    assert.equal(gas,null);
    assert.equal(knockback,0);assert.equal(bug.facing,1);
    moveTo(bug.x,bug.y+16);
    assert.equal(bug,null);assert.equal(score,points+1);assert.equal(lastAttack,move);
    robotAt(10,490);finishFall();
  }
  // Ordinary crawlers escape on foot and do not oscillate when cornered.
  for(const kind of types.filter(k=>k!=='bombardier'&&k!=='fly')){
    place(kind,320);robotAt(375);advance(.6);
    assert.equal(bug.facing,-1);assert(bug.x<320);assert.equal(bug.y,141);
  }
  place('ant',439.99);robotAt(385);
  let reversals=0;
  for(let i=0;i<144;i++){
    const before=bug.facing;tick();
    if(before!==bug.facing)reversals++;
    assert.equal(bug.y,141);
  }
  assert(reversals<=2,'a cornered crawler must not flip every frame');
  // A collision course bends away, and safer food wins when both are in reach.
  place('fly',320);bug.ledge=null;robotAt(380,157);
  setFlight(400,141,null);tick();
  const dodge=bug.flight;
  assert(dodge.ex<320);
  assert(Math.abs((dodge.cx-dodge.ax)*(dodge.ey-dodge.ay)-(dodge.cy-dodge.ay)*(dodge.ex-dodge.ax))>100);
  advance(.6);assert(Math.hypot(bug.x-x,bug.y-y+16)>60);
  bug=null;syncBug([line(200,240),line(400,440)]);
  sample=.05;robotAt(220);place('fly',340);bug.ledge=null;
  bug.hungryAt=age;tick();
  assert(bug.flight.meal.x>=400,'prefer the unguarded food');
  // With no robot on the page, its last position is safe to visit and eat at.
  dead=true;gas=null;bug=null;syncBug(row);
  robotAt(320);sample=.95;spawnBug();
  assert.equal(bug.kind,'bombardier');
  bug.facing=1;robotAt(355);
  advance(.9);
  assert.ok(bug.x>320 && !bug.alert && !gas);
  bug.hungryAt=age;tick();
  assert.ok(bug.target);
  advance(30.1);
  assert.ok(!bug.target && dirty);
  bug=null;dirty=false;syncBug([line(200,240)]);
  robotAt(220);place('fly',228);bug.ledge=null;
  bug.hungryAt=age;tick();
  assert.ok(bug.flight.meal && !bug.flight.evading);
  assert.equal(celebrations,score);
}}
`)(assert,ctx,render,countCrosses);
for(const [ax,ay,bx,by,move,rad] of [
 [0,-65,0,72,'up',-Math.PI/2],[0,79,0,-58,'down',Math.PI/2],
 [90,0,-120,0,'side',0],[-104,0,100,0,'side',Math.PI],
 [90,-90,-140,140,'diagonal',-Math.PI/4],[-100,100,100,-100,'diagonal',3*Math.PI/4],
 [-7,-80,-7,80,'up',-Math.PI/2],[0,-25,0,-22,'up',-Math.PI/2],
 [0,-1000,0,1000,'up',-Math.PI/2]]){
 const hit=firstTouch(ax,ay,bx,by);assert.equal(hit.move,move);assert.ok(Math.abs(hit.angle-rad)<1e-6);
}
assert.equal(firstTouch(-90,24,100,24),null);assert.equal(firstTouch(-40,0,-100,0),null);
test();console.log('Bug contact, knockout arcs and sprites, respawn, feeding, roaming, ledges, scrolling, curved flight, avoidance and bombardier defense passed');
