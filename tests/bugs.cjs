const assert = require('node:assert/strict');
const src = require('node:fs').readFileSync(__dirname+'/../outputs/PageHop/game.js','utf8');
function cut(a,b){
  const start=src.indexOf(a),end=src.indexOf(b,start+1);
  assert(start>=0 && end>start);
  return src.slice(start,end);
}
const code=cut('  function paintStinger','  function paintEffects')+
  cut('  const splashes=', '  function paintWater')+
  cut('  function joinTextLines','  const fields')+cut('  const types=','  function reset(){');

// Capture the sprite in its own coordinates, independent of flight and screen position.
const ctx={save(){},restore(){},translate(){}};
function render(paint,originY=16){
  const pixels=Array.from({length:originY+16},()=>Array(64).fill(null));
  const frame={pixels,angle:0,sx:1,sy:1};
  Object.assign(ctx,{
    scale(sx,sy){frame.sx*=sx;frame.sy*=sy},
    rotate(angle){frame.angle+=angle},
    fillRect(x,y,w,h){
      for(let j=0;j<h;j++)for(let i=0;i<w;i++)pixels[originY+y+j][32+x+i]=this.fillStyle;
    }
  });
  paint();
  return frame;
}
function countCrosses(pixels){
  // Check both diagonals and the contrasting background of the 5 x 5 eye.
  let count=0;
  for(let y=2;y<30;y++)for(let x=2;x<pixels[y].length-2;x++){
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
let press=null;
function release(){drag=press=null}
function resetJumps(){}
let celebrations=0,cardAnchor=null;
function celebrate(){celebrations++}
let sample=.45;
const Math=Object.create(globalThis.Math);
Math.random=()=>sample;
const getComputedStyle=()=>({fontSize:'20px',fontStyle:'normal',fontWeight:'400',fontFamily:'sans-serif',color:'black'});
function findLetter(p,at){
  const n=p.node;
  const which=Math.floor((at-n.left)/20);
  const left=n.left+which*20,top=p.h-2;
  return {startContainer:n,startOffset:which,toString:()=>'字',getBoundingClientRect:()=>({left,top,right:left+20,bottom:top+20,width:20,height:20})};
}
`+code+`
return {firstTouch,test(){
  function tick(dt=1/120){age+=dt;advanceBug(x,y,dt)}
  function advance(s){for(let i=0;i<Math.round(s*120);i++)tick()}
  function finishFall(){
    const points=score;
    const before=splashes.length,fallen=knockouts.slice();
    let lastY;
    for(let i=0;i<360&&knockouts.length;i++){
      assert.equal(bugs.length,0,'no live bug during knockout');
      lastY=knockouts[0].y;
      tick();
    }
    assert.equal(knockouts.length,0);
    const positions=items=>items.map(item=>item.x).sort((a,b)=>a-b);
    assert.deepEqual(positions(splashes.slice(before)),positions(fallen));
    assert(lastY>=H-16,'the bug must drop past the ledges to the screen bottom');
    assert.equal(score,points);
  }
  function awaitSpawn(){
    for(let i=0;i<240&&!bugs[0];i++)tick();
    assert(bugs[0] && !knockouts[0]);
  }
  const base={closest:()=>null,isConnected:true};
  const node={...base,getBoundingClientRect:()=>({left:160,top:130,right:190,bottom:160,height:30,width:30})};
  const icon={node,a:160,b:190,top:130,bottom:160,h:130,icon:true};
  syncBug([icon]);
  // Sample evenly across the full random range, including both ends of each slot.
  const counts=new Map();
  for(let i=0;i<types.length*100;i++){
    sample=(i+.5)/(types.length*100);
    spawnBug();
    const {kind}=bugs.pop();
    counts.set(kind,(counts.get(kind)||0)+1);
  }
  assert.equal(counts.size,9);
  for(const kind of types)assert.equal(counts.get(kind),100,kind);
  nextBug=age;
  for(let i=0;i<types.length;i++){
    sample=(i+.5)/types.length;
    if(knockouts[0])finishFall();
    awaitSpawn();
    assert.equal(bugs[0].kind,types[i]);
    assert.equal(bugs[0].target,null);
    assert.equal(countCrosses(render(()=>drawBug(bugs[0])).pixels),0);
    const prior=bugs[0];
    advanceBug(x,y,1/120);
    assert.equal(bugs[0],prior);
    bugs[0].x=100;bugs[0].y=80;
    x=100;y=58;
    if(prior.kind==='roach')prior.runUntil=age+4; // Final knockout uses the common arc.
    touchBug(bugs[0],100,168);
    assert.equal(impacts.at(-1).touch.move,'up');assert.equal(bugs.length,0);assert.equal(score,i+1);
    assert.equal(knockouts[0].kind,types[i]);assert.equal(knockouts[0].facing,prior.facing);
    assert.equal(knockouts[0].at,age);assert.equal(knockouts[0].y,80);
    touchBug(bugs[0],100,168);assert.equal(score,i+1);
    assert.equal(celebrations,score);
    advance(.7);assert.equal(bugs.length,0);
    assert(Math.abs(knockouts[0].x-100)<1e-6);
    const pose=render(paintFallen);
    const cos=Math.cos(pose.angle);
    assert.deepEqual([pose.sx*cos,pose.sy*cos],[-prior.facing,-1],'the last pose is upside down');
    assert.equal(countCrosses(pose.pixels),prior.kind==='snail'?2:1);
  }
  // These phases put the live wings up and down. Knocked-out wings stay folded.
  const wings=(t,ko)=>render(()=>paintBug('fly',0,0,1,t,false,ko)).pixels;
  assert.notDeepEqual(wings(.02,false),wings(.06,false));
  assert.deepEqual(wings(.02,true),wings(.06,true));
  const hornet=render(()=>paintBug('hornet',0,0,1,.03,false)).pixels;
  const bands=[-16,-13,-12,-9,-7].map(px=>hornet[16][32+px]);
  assert.deepEqual(bands,['#f73623','#181a26','#f73623','#181a26','#f73623']);
  const shaft=render(()=>paintStinger(-20)).pixels;
  const thickness=px=>shaft.filter(row=>row[32+px]).length;
  assert.equal(thickness(-20),1);
  assert(thickness(-20)<thickness(-15) && thickness(-15)<thickness(-9));
  x=10;y=490;
  let cancelled=0;
  node.animate=()=>({pause(){},cancel(){cancelled++}});
  sample=.4;
  finishFall();awaitSpawn();advance(3);
  assert.equal(bugs[0].target,null);
  advance(5);assert.equal(bugs[0].target.node,node);
  const partial=bugs[0].target;
  assert.equal(foodAt(icon,175),null,'a second bug cannot claim a partially eaten icon');
  age=partial.arrival+6.01;bite(bugs[0],partial);
  assert.equal(partial.mask.currentTime,400);
  hitBug(bugs[0],null);assert.equal(cancelled,1);assert.equal(eatenIcons.size,0);
  finishFall();awaitSpawn();advance(8);const full=bugs[0].target;
  age=full.arrival+15.1;bite(bugs[0],full);
  assert.equal(eatenIcons.size,1);assert.equal(eaten,1);
  assert.equal(foodAt(icon,175),null,'the icon stays unavailable before the next scan');
  syncBug([]);dirty=false;assert.ok(bugs[0].falling);
  hitBug(bugs[0],null);assert.equal(eatenIcons.size,1);assert.equal(cancelled,1);
  finishFall();
  const textNode={...base,left:200,parentElement:base,getRootNode:()=>({nodeType:9})};
  const line=(a,b,h=150,flow=textNode)=>({node:textNode,a,b,top:h-2,bottom:h+18,h,flow,icon:false});
  function place(kind,at,facing=1){
    bugs.length=0;
    nextBug=age+spawnInterval;
    bugs.push({kind,x:at,y:150-foot,ledge:ledges[0],scrollX:sx,scrollY:sy,target:null,facing,birthAt:Infinity});
    wander(bugs[0]);bugs[0].waitUntil=age;
  }
  const row=[line(200,440)];
  syncBug(row);dirty=false;
  assert.equal(pace.beetle,36);
  assert.equal(pace.fly,84);
  assert.equal(pace.roach,140);
  assert(!isFlier('roach'),'roaches spawn on a ledge instead of patrolling the air');
  sample=.6; // Exercise the eating branch for ants too.
  for(const kind of types.filter(k=>!isFlier(k))){
    place(kind,230);
    const before=bugs[0].x;
    const walk=kind==='roach'?1:3;
    advance(walk);
    assert(Math.abs(bugs[0].x-before-pace[kind]*walk)<.001);
    assert.equal(bugs[0].y,141);assert.equal(bugs[0].target,null);
    for(let i=0;i<840&&!bugs[0].target;i++)tick();
    const t=bugs[0].target;
    assert(t && t.range);
    assert.equal(t.duration,kind==='worm'?5:15);
    const foodX=bugs[0].x;
    for(let i=0;i<t.duration-1;i++){
      advance(1);
      syncBug(row);
      assert.equal(bugs[0].target,t);
      assert.equal(bugs[0].x,foodX);
      assert.equal(bugs[0].y,141);
    }
    assert.ok(holes.has(t.range));
    hitBug(bugs[0],null);assert(!holes.has(t.range));
    if(kind==='roach'){age=bugs[0].downUntil;hitBug(bugs[0],null)}
    finishFall();
  }
  place('worm',240);advance(9);
  const prior=bugs[0],meal=bugs[0].target;
  assert(meal);
  age=meal.arrival+4.99;bite(bugs[0],meal);
  assert.equal(bugs[0].target,meal);assert.equal(eaten,1);
  age+=.02;bite(bugs[0],meal);
  assert.equal(holes.size,1);assert.equal(cuts.get(textNode)[0],meal.range);
  assert.equal(eaten,2);assert.equal(bugs[0].target,null);assert.equal(bugs[0],prior);
  const split=[line(200,meal.left),line(meal.left+meal.width,440)];
  syncBug(split);dirty=false;advance(2);
  assert.equal(bugs[0].y,141);assert.equal(bugs[0].target,null);assert(bugs[0].x<meal.left);
  // Walking has no step-over grace. A removed glyph splits a continuous row.
  bugs.length=0;
  syncBug([line(200,240),{...line(240,250),space:true},line(250,300),line(310,440),line(250,450,220)]);
  assert.equal(ledges.length,3);assert.equal(ledges[0].b,300);
  sample=.1;place('ant',299.99);tick();
  assert.equal(bugs[0].facing,-1);assert(!bugs[0].falling);
  sample=.01;advance(.6);assert(!bugs[0].falling);assert(bugs[0].x<300);
  // A short row above another one distinguishes takeoff from a deliberate drop.
  bugs.length=0;
  syncBug([line(200,220),line(160,260,220)]);
  for(const kind of ['aphid','roach']){
    for(const [edge,side] of [[200,-1],[219.99,1]]){
      for(sample of [0,1/3-Number.EPSILON,1/3,2/3-Number.EPSILON,2/3,.99]){
        place(kind,edge,side);
        const bug=bugs[0];
        tick();
        if(sample<1/3){
          assert(bug.flight && !bug.falling && !bug.ledge,kind+' takes off over a lower row');
          assert.equal(bug.flight.ax,edge);
          advance(bug.flight.duration+.05);
          assert.equal(bug.ledge,ledges[1]);
        }else if(sample<2/3){
          assert.equal(bug.facing,-side);
          assert(bug.ledge && !bug.flight && !bug.falling);
          advance(bug.waitUntil-age+.03);
          assert((bug.x-edge)*side<0,kind+' walks back along the short row');
        }else{
          assert(bug.falling && !bug.flight && !bug.ledge);
          advance(.5);
          assert.equal(bug.ledge,ledges[1]);
        }
      }
    }
  }
  // Even on an isolated word, takeoff needs no nearby destination or cooldown.
  bugs.length=0;
  syncBug([line(200,220)]);
  for(const kind of ['aphid','roach']){
    for(sample of [.2,.8]){
      place(kind,219.99);
      tick();
      const bug=bugs[0];
      assert(bug.flight && !bug.falling && !bug.ledge);
      if(sample<1/3)assert.equal(bug.flight.ax,219.99);
      else assert(bug.flight.ax>220,kind+' takes flight after stepping into empty space');
    }
  }
  bugs.length=0;
  syncBug([line(200,300),line(310,440),line(250,450,220)]);
  sample=.01;
  // Unlike winged adults, nymphs can only drop when stepping off a row.
  for(const [edge,side] of [[200,-1],[299.99,1]]){
    place('aphid',edge,side);
    const adult=bugs[0];
    tick();
    const route=adult.flight;
    assert(route && !adult.falling && !adult.ledge);
    assert.equal(route.ax,edge);
    tick();
    assert(adult.y<route.ay);
    advance(route.duration);
    assert(adult.ledge && !adult.flight && !adult.falling);
    place('aphid',edge,side);
    bugs[0].young=true;
    tick();
    assert(bugs[0].falling && !bugs[0].flight);
  }
  place('worm',299.99);tick();assert(bugs[0].falling);
  const fallX=bugs[0].x;
  for(let i=0;i<90&&bugs[0].falling;i++){
    const prev=bugs[0].y;tick();assert(bugs[0].y>=prev);assert.equal(bugs[0].x,fallX);
  }
  assert.equal(bugs[0].y,211);assert(!bugs[0].falling);
  place('snail',200);bugs[0].facing=-1;tick();assert(bugs[0].falling);
  const snailX=bugs[0].x,priorWaves=splashes.length;
  for(let i=0;i<150 && bugs[0];i++)tick();
  assert.equal(bugs.length,0);
  assert.equal(splashes.length,priorWaves+1);
  assert.equal(splashes.at(-1).x,snailX);
  assert.equal(dead,false);
  // Rebind a moving crawler on scroll, and fall if its support is shot away.
  sample=.42;syncBug(row);place('worm',350);
  sy=50;syncBug([line(200,440,100)]);assert.equal(bugs[0].y,91);
  syncBug([line(200,320,100),line(366,440,100)]);assert(bugs[0].falling);
  // Losing support only calls for wings if the fall has no landing.
  for(const kind of ['aphid','roach']){
    bugs.length=0;syncBug(row);place(kind,320);
    const winged=bugs[0],side=line(400,520,210);
    syncBug([side]);
    assert(winged.flight && !winged.falling && !winged.ledge,kind+' takes off immediately');
    assert.equal(winged.flight.ay,141);
    advance(winged.flight.duration+.05);
    assert.equal(winged.ledge,ledges[0]);
    assert.equal(winged.y,side.h-foot);

    bugs.length=0;syncBug(row);place(kind,320);
    const falling=bugs[0];
    syncBug([side,line(300,350,280)]);
    advance(.2);
    assert(falling.falling && !falling.flight && falling.y>141);
    syncBug([side]);
    assert(falling.flight && !falling.falling,'the landing vanished in midair');
    syncBug([]);
    advance(5);
    assert(bugs[0]===falling && falling.flight && falling.y+foot<H,'stay airborne without any platforms');
    syncBug([icon]);
    advance(falling.flight.duration+.05);
    if(falling.flight)advance(falling.flight.duration+.05);
    assert.equal(falling.ledge,icon);

    // A drop in a corner can leave no room to dodge an approaching player.
    place(kind,15);
    const corner=bugs[0];
    corner.y=H-foot;
    fall(corner);
    robotAt(65,H-60);tick();
    assert(corner.flight && !corner.falling);
    robotAt(900,490);advance(.2);
    assert(corner.y<H-foot);
  }
  robotAt(10,490);
  bugs.length=0;syncBug(row);place('aphid',320);
  bugs[0].young=true;
  syncBug([]);advance(1.5);
  assert.equal(bugs.length,0,'a nymph cannot fly');
  // Check both path curvature and nonuniform speed, including vertical tracks.
  for(const [ex,ey] of [[330,141],[380,141],[310,244],[410,277]]){
    place('fly',310);bugs[0].ledge=null;
    setFlight(bugs[0],ex,ey,null);const f=bugs[0].flight;
    const length=(Math.hypot(f.cx-f.ax,f.cy-f.ay)+Math.hypot(ex-f.cx,ey-f.cy)+Math.hypot(ex-f.ax,ey-f.ay))/2;
    assert.equal(f.duration,Math.max(1,length/42)/2);
    const sampleAt=u=>{age=f.begin+f.duration*u;flyStep(bugs[0]);return [bugs[0].x,bugs[0].y]};
    const [x1,y1]=sampleAt(.1),[xm,ym]=sampleAt(.5);
    assert(Math.abs((xm-f.ax)*(ey-f.ay)-(ym-f.ay)*(ex-f.ax))>200);
    assert(Math.hypot(x1-f.ax,y1-f.ay)<.09*Math.hypot(ex-f.ax,ey-f.ay));
    sampleAt(1.01);assert.equal(bugs[0].x,ex);assert.equal(bugs[0].y,ey);
  }
  syncBug(row);place('fly',320);bugs[0].ledge=null;
  advance(3);assert.equal(bugs[0].target,null);
  for(let i=0;i<3000&&!bugs[0].target;i++)tick();
  assert(bugs[0].target);const still=bugs[0].x,flightMeal=bugs[0].target;
  advance(biteTime-2);assert.equal(bugs[0].target,flightMeal);assert.equal(bugs[0].x,still);
  advance(2.1);assert.equal(bugs[0].target,null);assert.equal(eaten,3);
  // A knockout is visual only. It passes through platforms and cannot score twice.
  bugs.length=0;dirty=false;
  syncBug([...row,line(200,440,260)]);
  function knock(dx,dy,shot=0){
    place('beetle',320,-1);
    const {x:cx,y:cy}=bugs[0],points=score;
    x=cx;y=cy+16;
    if(shot)hitBug(bugs[0],null,shot);
    else touchBug(bugs[0],x-dx*100,y-dy*100);
    assert.equal(bugs.length,0);assert.equal(score,points+1);
    assert.equal(knockouts[0].x,cx);assert.equal(knockouts[0].y,cy);
    const {vx,spin}=knockouts[0];
    assert.equal(Math.abs(spin),1);
    assert(dx?vx*dx>0:Math.abs(vx)<1e-6);
    advance(.1);
    const angle=render(paintFallen).angle;
    assert(angle*spin>0 && Math.abs(angle)<Math.PI,'the sprite turns in the direction of impact');
    assert(dx?(knockouts[0].x-cx)*dx>0:Math.abs(knockouts[0].x-cx)<1e-6);
    const travelY=knockouts[0].y-cy;
    touchBug(bugs[0],cx,cy+16);assert.equal(score,points+1);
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
  bugs.length=0;syncBug(row);
  // Every species sees only its front and ignores the robot while eating.
  for(const kind of types){
    for(const side of [-1,1]){
      place(kind,320,side);
      const bug=bugs[0];
      bug.birthAt=age+100;
      robotAt(320-side*55);tick();
      assert.equal(bug.facing,side,kind+' must ignore its blind side');
      assert(!bug.alert && !bug.fleeUntil && !bug.shellUntil,kind);
      robotAt(bug.x+side*55,bug.y+16);tick();
      if(kind==='bombardier'){
        assert.equal(bug.alert?.side,side);
        assert(!bug.fleeUntil && !bug.alert.fired);
        const warning=()=>render(()=>drawBug(bug),28).pixels.slice(0,12).flat().includes('#ffcc38');
        assert(warning(),'the warning mark appears above the beetle');
        advance(.15);
        assert.equal(bug.facing,-side);
        assert(!bug.alert.fired && !knockback);
        advance(.16);
        assert(!warning(),'the warning disappears when the blast fires');
        assert.equal(blasts.at(-1).side,side);
        assert(knockback>0 && vx*side>0 && vy<0);
      }else if(kind==='hornet'){
        assert.equal(bug.facing,side);
        assert(bug.alert && !bug.flight && !bug.fleeUntil,'aim even at close range');
      }else if(kind==='snail'){
        assert.equal(bug.facing,side,'a snail must not turn away');
        assert(snailHidden(bug) && !bug.fleeUntil,'hide before contact');
        const at=bug.x,until=bug.shellUntil;
        advance(1);
        assert.equal(bug.x,at);
        assert.equal(bug.shellUntil,until,'staying nearby must not extend the timer');
        age=until;tick();
        assert(!snailHidden(bug),'peek after three seconds');
        advance(.12);
        assert(snailHidden(bug),'hide again if the robot is still in front');
      }else{
        assert.equal(bug.facing,-side,kind+' must turn away from a visible robot');
        assert(bug.fleeUntil>age,kind);
        assert(!bug.alert && !bug.shellUntil,kind+' flees before special defenses');
        if(isFlier(kind))assert(bug.flight?.evading,kind);
        else{
          const before=bug.x;
          advance(.25);
          assert((bug.x-before)*side<0,kind+' must move away after turning');
        }
      }
      robotAt(10,490);
      place(kind,310,side);
      const eater=bugs[0];eater.birthAt=age+100;
      const meal=foodAt(food[0],side>0?321:299);
      startMeal(eater,meal);advance(1.1);
      const at=eater.x,stage=meal.stage;
      for(const approach of [-side,side]){
        robotAt(at+approach*55,eater.y+16);advance(1.1);
        assert.equal(eater.target,meal,kind+' keeps eating');
        assert.equal(eater.x,at,kind);assert.equal(eater.facing,side,kind);
        assert(!eater.alert && !eater.shellUntil && !eater.fleeUntil,kind);
        assert(holes.has(meal.range),kind+' preserves its partial bite');
      }
      assert(meal.stage>stage,kind+' continues chewing');
      releaseBite(eater);
    }
  }
  // Detection has a strict front, range and vertical limit. A glimpse is not
  // continuous tracking: moving around behind a fleeing bug does not retarget it.
  for(const [px,py] of [[620,157],[375,190],[320,205]]){
    place('beetle',320);robotAt(px,py);tick();
    assert.equal(bugs[0].facing,1);assert(!bugs[0].fleeUntil);
  }
  place('beetle',320);robotAt(375);tick();
  const escaping=bugs[0];
  robotAt(escaping.x+65);advance(.3);
  assert.equal(escaping.facing,-1);assert(escaping.x<320);
  // Short-flight species use the same field of view while airborne.
  for(const kind of ['aphid','roach']){
    place(kind,320);const flier=bugs[0];flier.ledge=null;
    flier.birthAt=age+100;
    setFlight(flier,410,141,null);
    const route=flier.flight;
    robotAt(265,157);tick();
    assert.equal(flier.flight,route);assert(!flier.fleeUntil);
    robotAt(flier.x+55,flier.y+16);tick();
    assert(flier.flight.evading);assert.equal(flier.facing,-1);
    robotAt(10,490);advance(flier.flight.duration+.1);
    assert(!flier.flight && (flier.ledge || flier.falling));
  }
  place('aphid',320);bugs[0].young=true;
  robotAt(265);tick();assert.equal(bugs[0].facing,1);
  robotAt(375);tick();assert.equal(bugs[0].facing,-1);
  // Only a close approach on the same level triggers the shell.
  for(const side of [-1,1]){
    for(const [distance,height] of [[82,0],[55,33]]){
      place('snail',320,side);
      robotAt(320+side*distance,157+height);tick();
      assert(!bugs[0].shellUntil && !bugs[0].fleeUntil);
    }
    // Direct frontal contact also closes the shell and pushes it.
    place('snail',320,side);
    const snail=bugs[0],points=score;
    robotAt(320+side*60);
    const exposed=render(()=>drawBug(snail)).pixels;
    x=320;touchBug(snail,320+side*60,150);
    const until=snail.shellUntil;
    assert.equal(until,age+3);
    assert.equal(score,points);assert.equal(bugs[0],snail);
    assert.notDeepEqual(render(()=>drawBug(snail)).pixels,exposed);
    robotAt(10,490);advance(.2);
    assert(Math.abs(snail.x-(320-side*36))<.01);
    assert.equal(snail.shellUntil,until);
    age=until;tick();
    assert(!snail.shellUntil,'the shell opens after three seconds');
    assert.equal(score,points);
    for(const [dx,dy,attack] of [[-side*65,0,'side'],[0,-80,'down'],[0,80,'up']]){
      place('snail',320,side);
      robotAt(320+dx,150+dy);
      const before=score;
      moveTo(320,150);
      assert(!bugs.length && score===before+1 && lastAttack===attack);
      robotAt(10,490);finishFall();
    }
  }
  // Hornets can plan a meal near the robot. Flies still avoid that area.
  for(const kind of ['hornet','fly']){
    place(kind,320);robotAt(400,157);
    bugs[0].hungryAt=age;
    planFlight(bugs[0]);
    assert.equal(!!bugs[0].flight.meal,kind==='hornet');
  }
  // Hornets attack. Bombardiers and snails keep walking until their own range.
  for(const kind of types){
    for(const side of [-1,1]){
      for(const distance of [140,250,299]){
        place(kind,400,side);robotAt(400-side*distance,157);tick();
        assert.equal(bugs[0].facing,side,kind+' ignores a robot behind it');
        assert(!bugs[0].fleeUntil,kind);
        robotAt(bugs[0].x+side*distance,bugs[0].y+16);tick();
        if(kind==='bombardier' || kind==='hornet' || kind==='snail'){
          assert.equal(bugs[0].facing,side);
          assert(!bugs[0].fleeUntil && !bugs[0].shellUntil);
          assert.equal(!!bugs[0].alert,kind==='hornet');
          continue;
        }
        assert.equal(bugs[0].facing,-side,kind+' flees inside 300px');
        assert(bugs[0].fleeUntil>age && !bugs[0].alert,kind);
      }
      place(kind,400,side);robotAt(400+side*300,157);tick();
      assert(!bugs[0].fleeUntil,kind+' does not flee at the 300px boundary');
    }
  }
  blasts.length=0;
  for(const side of [-1,1]){
    place('bombardier',320,side);
    robotAt(320+side*120);tick();
    assert.equal(bugs[0].alert?.side,side);
    moveTo(320+side*35);
    assert(knockback>0 && vx*side>0,'a rush triggers an immediate burst before contact');
    blasts.length=0;
    place('bombardier',320,side);
    robotAt(320+side*90);advance(.15);
    robotAt(320-side*60);advance(.2);
    assert.equal(blasts.at(-1).side,side,'jumping over the bug cannot redirect a burst');
    assert.equal(knockback,0);
  }
  // Physical frontal contact still sprays, including during a pending scan.
  for(const side of [-1,1]){
    dirty=true;blasts.length=0;place('bombardier',320,side);
    robotAt(320+side*60);
    const points=score;
    x=320;touchBug(bugs[0],320+side*60,150);
    assert(bugs[0] && score===points && knockback>0);
    assert.equal(blasts.at(-1).side,side);
  }
  dirty=false;
  // A feeding bombardier neither warns nor sprays at a nearby robot.
  place('bombardier',310);
  robotAt(10,490);
  startMeal(bugs[0],foodAt(food[0],321));
  advance(3.1);
  const current=bugs[0].target,stage=current.stage;
  assert(stage>0 && holes.has(current.range));
  robotAt(407);advance(.35);
  assert.equal(knockback,0);assert(!bugs[0].alert);assert.equal(bugs[0].target,current);
  assert(current.stage>=stage && holes.has(current.range));
  robotAt(10,490);advance(2);
  assert.equal(bugs[0].target,current);assert(current.stage>stage);
  releaseBite(bugs[0]);
  // Approaches from the rear and direct jumps still score on first contact.
  for(const [px,py,move] of [[240,150,'side'],[320,235,'up']]){
    const points=score;
    blasts.length=0;place('bombardier',320);robotAt(px,py);advance(.4);
    assert.equal(blasts.length,0);
    assert.equal(knockback,0);assert.equal(bugs[0].facing,1);
    moveTo(bugs[0].x,bugs[0].y+16);
    assert.equal(bugs.length,0);assert.equal(score,points+1);assert.equal(lastAttack,move);
    robotAt(10,490);finishFall();
  }
  // At both edges, crawlers look back and defend themselves or turn away.
  // Every visible heading lasts at least .18s, and a blocked edge rolls once.
  for(const kind of types.filter(k=>!isFlier(k))){
    for(const side of [-1,1]){
      const edge=side>0?439.99:200;
      sample=.45;place(kind,edge,side);
      const bug=bugs[0];bug.birthAt=age+100;
      robotAt(edge-side*55);tick();
      assert.equal(bug.facing,-side,kind+' turns normally at the edge');
      sample=.01; // Would fall if the same edge rolled again.
      if(kind==='bombardier'){
        advance(.8);
        assert(knockback>0 && vx*side<0 && bug.x===edge);
        continue;
      }
      if(kind==='snail'){
        advance(.8);
        assert(snailHidden(bug) && bug.facing===-side && bug.x===edge);
        robotAt(10,490);advance(3);
        assert(!snailHidden(bug) && (bug.x-edge)*side<0,'resume walking when safe');
        continue;
      }
      let last=age,reversals=0;
      for(let i=0;i<240;i++){
        const before=bug.facing;tick();
        if(before!==bug.facing){
          assert(age-last>=lookTime-1e-8,kind+' should hold each head turn');
          reversals++;last=age;
        }
        assert.equal(bug.x,edge,kind);
        assert(!bug.falling && !bug.flight,kind+' must not reroll a blocked edge');
      }
      assert(reversals>=4 && reversals<=10,kind+' repeatedly looks back without jitter');
      robotAt(10,490);advance(1);
      assert((bug.x-edge)*side<0,kind+' leaves the edge when the robot is gone');
    }
  }
  sample=.45;
  // A visible collision course bends away; food behind us is not telepathically guarded.
  place('fly',320);bugs[0].ledge=null;robotAt(380,157);
  setFlight(bugs[0],400,141,null);tick();
  const dodge=bugs[0].flight;
  assert(dodge.ex<320);
  assert(Math.abs((dodge.cx-dodge.ax)*(dodge.ey-dodge.ay)-(dodge.cy-dodge.ay)*(dodge.ex-dodge.ax))>100);
  advance(.6);assert(Math.hypot(bugs[0].x-x,bugs[0].y-y+16)>60);
  bugs.length=0;syncBug([line(200,240),line(400,440)]);
  sample=.05;robotAt(220);place('fly',340);bugs[0].ledge=null;
  bugs[0].hungryAt=age;tick();
  assert(bugs[0].flight.meal.x<240,'a robot behind the fly cannot influence food selection');
  // With no robot on the page, its last position is safe to visit and eat at.
  dead=true;blasts.length=0;bugs.length=0;cuts.clear();holes.clear();syncBug(row);
  robotAt(320);sample=(types.indexOf('bombardier')+.5)/types.length;spawnBug();
  assert.equal(bugs[0].kind,'bombardier');
  bugs[0].facing=1;robotAt(355);
  advance(.9);
  assert.ok(bugs[0].x>320 && !bugs[0].alert && !blasts.length);
  bugs[0].hungryAt=age;tick();
  assert.ok(bugs[0].target);
  advance(biteTime+.1);
  assert.ok(!bugs[0].target && dirty);
  bugs.length=0;dirty=false;syncBug([line(200,240)]);
  robotAt(220);place('fly',228);bugs[0].ledge=null;
  bugs[0].hungryAt=age;tick();
  assert.ok(bugs[0].flight.meal && !bugs[0].flight.evading);
  // All ages use the same game clock, even while the robot is under water.
  bugs.length=0;cuts.clear();holes.clear();sy=0;sample=(types.indexOf('aphid')+.5)/types.length;
  const rows=[line(200,440),line(260,600,245),line(390,680,325)];
  syncBug(rows);
  spawnBug();
  const mom=bugs[0], home=mom.ledge;
  assert.equal(mom.kind,'aphid');
  assert(Math.abs(mom.birthAt-age-(5+sample*5))<.001);
  const due=mom.birthAt;
  sample=.42;
  mom.hungryAt=age;
  advance(3);
  assert.equal(bugs.length,1);
  const original=mom.target;
  assert.ok(original?.stage && holes.has(original.range));
  const priorEaten=eaten;
  // Two insects must not chew the same letter.
  const other={...mom,target:null,x:mom.x,hungryAt:age};
  bugs.push(other);
  crawl(other,1/120);
  assert(!other.target);
  disappear(other);
  // Birth takes priority over the unfinished meal, even at the first deadline.
  advance(due-age-.3);
  assert(preparingBirth(mom) && !mom.target);
  assert(!holes.has(original.range) && eaten===priorEaten);
  mom.hungryAt=age;
  advance(.2);
  assert.equal(bugs.length,1);
  assert(!mom.target);
  while(age<due)tick();
  const baby=bugs[1],birthX=mom.x,side=mom.facing;
  assert(mom.departure.walking && !mom.flight && mom.ledge && !mom.target);
  assert(Math.abs(mom.birthAt-age-7.1)<.001);
  const nextDue=mom.birthAt;
  assert(sameLine(baby.ledge,home));
  assert(baby.young && !baby.target && !baby.birthAt);
  advance(.7);
  assert(Math.abs(mom.x-birthX-side*7)<.01);
  assert(!mom.flight && !mom.target);
  syncBug(rows);
  advance(.69);
  assert(!mom.flight && !mom.target);
  tick(.02);
  const route=mom.flight;
  assert.ok(route && !mom.ledge && !mom.target && !mom.departure);
  assert(Math.abs(route.ax-birthX-side*14)<.01);
  assert.equal(route.begin,age);
  assert.notEqual(route.ey,home.h-foot);
  tick();
  assert(mom.y<route.ay);
  syncBug(rows);
  assert.equal(mom.flight,route);
  advance(route.duration+.05);
  assert(mom.ledge && mom.ledge.h!==home.h && !mom.flight);
  assert.equal(mom.birthAt,nextDue,'landing must not postpone the next birth');
  // After the mother is gone, a nymph can eat but never grow, fly or reproduce.
  dead=false;robotAt(10,490);
  hitBug(mom,null);
  assert.equal(bugs.length,1);
  nextBug=Infinity; // Isolate the nymph's life cycle from periodic arrivals.
  advance(10);
  assert(baby.target && baby.target!==original);
  advance(biteTime);
  assert.equal(eaten,priorEaten+1);
  dirty=false;syncBug(rows);
  baby.hungryAt=Infinity;
  advance(180);
  assert.equal(bugs.length,1);
  assert.equal(bugs[0],baby);
  assert(baby.young && !baby.flight && !preparingBirth(baby));
  assert.equal(baby.birthAt,undefined);
  // Even a long relocation must fit between successive five-second births.
  sample=0;
  syncBug([line(200,300),line(800,930,320)]);
  place('aphid',230);
  const frequent=bugs[0];
  frequent.birthAt=nextBirth();
  for(let i=1;i<=3;i++){
    const start=age;
    assert.equal(frequent.birthAt,start+5);
    advance(4.98);
    assert.equal(bugs.length,i);
    assert(preparingBirth(frequent));
    while(age<start+5)tick();
    assert.equal(bugs.length,i+1);
    assert(bugs[i].young);
    bugs[i].waitUntil=Infinity; // Keep earlier nymphs from walking off the edge.
  }
  sample=.42;
  // A short ledge holds the mother completely still for one second.
  while(bugs.length)disappear(bugs[0]);
  syncBug([line(200,220),line(260,600,245)]);place('aphid',210);
  const trapped=bugs[0];trapped.birthAt=age;
  tick();
  assert(!trapped.departure.walking && !trapped.flight);
  const pausedPose=render(()=>drawBug(trapped)).pixels;
  advance(.99);
  assert(!trapped.flight && !trapped.target);
  assert.equal(trapped.x,210);
  assert.deepEqual(render(()=>drawBug(trapped)).pixels,pausedPose);
  tick(.02);
  assert(trapped.flight && trapped.flight.ax===210);
  // Turn away from the edge when there is room for two steps behind her.
  syncBug(row);place('aphid',204,-1);
  const parent=bugs[0];parent.birthAt=age;
  tick();
  assert(parent.departure.walking && parent.facing===1);
  advance(1.41);
  assert(Math.abs(parent.flight.ax-218)<.01);
  assert(parent.flight.ex>parent.x+80);
  advance(4);
  assert.equal(parent.ledge,ledges[0]);
  // A single mother at the cap must not queue extra births.
  parent.birthAt=age;
  for(let i=0;i<17;i++)bugs.push({...bugs[1],x:210+i*13});
  tick();
  assert.equal(bugs.length,20);
  assert.equal(bugs.filter(b=>b.young).length,19);
  assert(parent.departure && !parent.flight);
  advance(1.41);
  assert.equal(bugs.filter(b=>b.flight).length,1);
  advance(4);
  parent.birthAt=age;
  tick();
  assert.equal(bugs.length,20);
  assert(parent.birthAt>age && !parent.flight);
  dead=false;
  const points=score;
  for(const b of [...bugs])hitBug(b,null);
  assert.equal(score,points+20);
  assert.equal(bugs.length,0);
  assert.equal(knockouts.length,20);
  assert.equal(impacts.length,20,'a simultaneous hit must keep every impact');
  robotAt(10,490);finishFall();awaitSpawn();
  assert.equal(impacts.length,0);
  assert.equal(bugs.length,1);
  assert.equal(celebrations,score);

  // Keep the original insect alive and advance the game clock to each deadline.
  disappear(bugs[0]);
  syncBug([line(100,900)]);sample=.4;spawnBug();
  const first=bugs[0],since=age;
  first.waitUntil=Infinity;
  advance(59.99);
  assert.equal(bugs.length,1);
  age=since+60;advanceBug(x,y,0);
  assert.equal(bugs.length,2);
  assert.equal(bugs[0],first);
  assert(Math.abs(first.x-bugs[1].x)>=30);
  bugs[1].waitUntil=Infinity;
  age=since+90;hitBug(bugs[1],null);
  advance(2);
  assert.equal(bugs.length,1,'partial clear must not cause a quick respawn');
  assert.equal(nextBug,since+120);
  for(let n=2;n<=20;n++){
    age=since+60*n;advanceBug(x,y,0);
    assert.equal(bugs.length,n);
    bugs[n-1].waitUntil=Infinity;
  }
  assert.equal(new Set(bugs.map(b=>b.x)).size,20);
  age=since+60*21;advanceBug(x,y,0);
  assert.equal(bugs.length,20);
  disappear(bugs[19]);advance(1);
  assert.equal(bugs.length,19,'full minutes must not queue up');
  // A scheduled arrival and a birth can compete for the last free slot.
  first.kind='aphid';first.birthAt=age=since+60*22;
  advanceBug(x,y,0);
  assert.equal(bugs.length,20);
  assert.ok(first.birthAt>age && !first.departure);
  spawnBug();
  assert.equal(bugs.length,20);
  blasts.length=0;
  const leftBug=bugs[1],rightBug=bugs[2];
  leftBug.kind=rightBug.kind='bombardier';
  spray(leftBug,1,false);spray(rightBug,-1,false);
  assert.deepEqual(blasts.map(g=>g.side),[1,-1]);
  advance(.5);
  assert.equal(blasts.length,0);
  {
    // Cockroaches need two separate contacts, with a timed chase between them.
    bugs.length=knockouts.length=0;cuts.clear();holes.clear();dead=false;
    syncBug([line(100,950)]);dirty=false;robotAt(10,490);
    function checkRoachSpeed(roach,speed,evading=false){
      setFlight(roach,900,70,null,evading);
      let distance=0;
      for(let i=0;i<30;i++){
        const ax=roach.x,ay=roach.y;
        age+=1/120;followCurve(roach);
        distance+=Math.hypot(roach.x-ax,roach.y-ay);
      }
      assert(Math.abs(distance-speed*.25)<1,'flight covers the expected distance in a quarter second');
    }
    for(const evading of [false,true]){
      place('roach',320);bugs[0].ledge=null;robotAt(10,490);
      checkRoachSpeed(bugs[0],140,evading);
    }
    // Ground activity dominates: a short flight follows at least eight seconds
    // of crawling, then landing starts another full walking interval.
    place('roach',320);robotAt(10,490);
    const walker=bugs[0],walkStarted=age;
    walker.hungryAt=Infinity;
    assert(walker.ledge && !walker.flight);
    for(let i=0;i<2400&&!walker.flight;i++)tick();
    assert(walker.flight,'a roach can take a short flight before any revival');
    const walkingTime=age-walkStarted,airTime=walker.flight.duration;
    assert(walkingTime>=8 && airTime<2 && walkingTime>airTime*4);
    for(let i=0;i<300&&walker.flight;i++)tick();
    assert(!walker.flight && walker.ledge && !walker.falling);
    assert.equal(walker.walked,0);
    walker.hungryAt=Infinity;
    advance(7);
    assert(!walker.flight && walker.ledge,'landing cannot chain into another flight');
    // A missing nearby destination keeps it on the page and postpones a retry.
    bugs.length=0;syncBug([line(200,220)]);dirty=false;place('roach',210);
    const boxed=bugs[0];boxed.walked=boxed.flyAfter;boxed.hungryAt=Infinity;
    tick();assert(!boxed.flight && boxed.ledge);assert.equal(boxed.walked,0);
    bugs.length=0;syncBug([line(100,950)]);dirty=false;
    for(const running of [false,true]){
      place('roach',320);robotAt(260,157);
      if(running)bugs[0].runUntil=age+4;
      advance(.25);
      assert(Math.abs(bugs[0].x-(running?390:355))<.001,'crawling keeps the normal and doubled speeds');
    }
    // First contact lifts the body before the half-turn, then gravity lands it.
    place('roach',320);robotAt(10,490);
    const bumped=bugs[0],beforeBump=score;
    hitBug(bumped,null,1);
    const bumpAt=bumped.bumpAt,downUntil=bumped.downUntil;
    const bumpPose=()=>render(()=>paintBug('roach',0,0,1,age,false,false,bumped));
    assert.equal(bumped.y,141);assert(bumped.vy<0 && bumped.falling);
    assert.equal(bumpPose().angle,0);assert.equal(bumpPose().sy,1);
    advance(.025);
    assert(bumped.y<137,'the body rises visibly before turning');
    assert.equal(bumpPose().angle,0);
    advance(.05);
    assert(bumpPose().angle>0 && bumpPose().angle<Math.PI,'the flip has an intermediate pose');
    advance(.1);
    assert.equal(bumpPose().sy,-1,'the faster flip finishes within 0.175 seconds');
    advance(.075);
    assert(bumped.y>=113 && bumped.y<=117,'the bounce peaks about 27px above the line');
    advance(.1);
    assert.equal(bumpPose().sy,-1);
    hitBug(bumped,null,1);
    assert.equal(bumped.bumpAt,bumpAt,'hits during the bounce must not restart it');
    assert.equal(bumped.downUntil,downUntil);
    advance(.4);
    assert.equal(bumped.y,141);assert(!bumped.falling && bumped.ledge);
    assert.equal(score,beforeBump);assert.equal(knockouts.length,0);
    for(const [px,py] of [[250,157],[390,157],[320,80],[320,230]]){
      place('roach',320);robotAt(px,py);
      const roach=bugs[0],points=score;
      moveTo(320,157);
      assert(roachDown(roach),'every approach direction can stun a roach');
      assert.equal(score,points);assert.equal(knockouts.length,0);
      assert.equal(roach.downUntil,age+2);
      const until=roach.downUntil,stunX=roach.x;
      for(let i=0;i<120;i++){
        tick();hitBug(roach,null,1);
        assert.equal(roach.downUntil,until,'repeated hits cannot extend the stun');
        assert.equal(roach.x,stunX,'a stunned roach cannot walk');
      }
      assert.equal(score,points);assert.equal(bugs[0],roach);
      age=until;advanceOne(roach,x,y,0);
      assert(roachRunning(roach));assert.equal(roach.runUntil,age+4);
      assert.equal(bugs[0],roach,'waking inside the player must not score');
      advance(.1);
      assert.equal(bugs[0],roach,'continued overlap must not score');
      robotAt(roach.x+px-320,roach.y+16+py-157);advanceOne(roach,x,y,0);
      assert(!roach.needsSeparation);
      moveTo(roach.x,roach.y+16);
      assert.equal(bugs.length,0);assert.equal(score,points+1);
      robotAt(10,490);finishFall();
    }
    // Missing both chases leaves the next hit lethal, even after the second timeout.
    place('roach',320);robotAt(10,490);
    const survivor=bugs[0],initialScore=score;
    for(let i=0;i<2;i++){
      hitBug(survivor,null,1);
      assert(roachDown(survivor));
      hitBug(survivor,null,1);
      assert.equal(score,initialScore);
      age=survivor.downUntil;advanceOne(survivor,x,y,0);
      assert.equal(survivor.runUntil,age+4);
      age=survivor.runUntil;advanceOne(survivor,x,y,0);
      assert(!roachRunning(survivor));
    }
    hitBug(survivor,null,1);
    assert.equal(bugs.length,0);assert.equal(score,initialScore+1);
    finishFall();
    // A new roach gets its own two chances.
    place('roach',320);robotAt(10,490);
    let roach=bugs[0],points=score;
    hitBug(roach,null,1);
    age=roach.downUntil;advanceOne(roach,x,y,0);
    const runEnd=roach.runUntil;
    assert(roach.awakened);
    checkRoachSpeed(roach,280);
    assert.equal(roach.target,null,'a fleeing roach does not eat');
    assert.equal(roach.runUntil,runEnd);
    age=runEnd;advanceOne(roach,x,y,0);
    assert(!roachRunning(roach));assert.equal(roach.target,null);
    assert(roach.awakened,'the antennae sweep back after the chase');
    checkRoachSpeed(roach,140);
    hitBug(roach,null,1);
    assert(roachDown(roach));assert.equal(score,points);
    // Bullets follow the same states, including immunity while down.
    age=roach.downUntil;hitBug(roach,null,1);
    assert.equal(bugs.length,0);assert.equal(score,points+1);
    robotAt(10,490);finishFall();
    // A hit restores a partially eaten icon immediately, without awarding a point.
    syncBug([icon]);dirty=false;place('roach',175);
    roach=bugs[0];roach.y=icon.h-foot;
    eatenIcons.clear();
    // Earlier tests permanently consumed this icon, so obtain a fresh target.
    const fresh=foodAt(icon,175);
    startMeal(roach,fresh);age+=6;bite(roach,roach.target);
    const cancelledBefore=cancelled;
    hitBug(roach,null,1);
    assert.equal(cancelled,cancelledBefore+1);assert.equal(roach.target,null);
    assert.equal(eatenIcons.size,0);
    // Crawling still reaches real letters and keeps them claimed while chewing.
    bugs.length=0;syncBug([line(100,950)]);dirty=false;
    place('roach',320);roach=bugs[0];roach.hungryAt=age;
    for(let i=0;i<600&&!roach.target;i++)tick();
    assert(roach.target?.range,'a crawling roach finds text to eat');
    const letter=roach.target;
    assert.equal(letter.duration,15);
    age+=2;bite(roach,letter);
    assert(holes.has(letter.range));assert(!roach.flight);
    hitBug(roach,null,1);
    assert(!holes.has(letter.range));assert(roachDown(roach));
    // Roaches can fly across ledge gaps before and after their first revival.
    syncBug([line(100,340),line(100,950,220)]);dirty=false;
    place('roach',339.99);roach=bugs[0];roach.ledge=null;robotAt(10,490);
    setFlight(roach,500,80,null);advance(.25);
    assert(roach.x>340 && Math.abs(roach.y-141)>1 && !roach.falling,JSON.stringify({x:roach.x,y:roach.y,falling:roach.falling,flight:roach.flight}));
    hitBug(roach,null,1);
    assert(roach.falling && !roach.flight,'a stunned flying roach falls with folded wings');
    const downEnd=roach.downUntil;
    for(let i=0;i<120&&roach.falling;i++)tick();
    assert(!roach.falling && roach.ledge);
    assert.equal(roach.downUntil,downEnd);
    age=downEnd;advanceOne(roach,x,y,0);
    assert(!roach.flight && !roach.falling && roach.ledge,'waking resumes crawling on the landing');
    const fleeingUntil=roach.runUntil;
    advance(.25);
    syncBug([line(100,340),line(100,950,220)]);
    assert.equal(roach.runUntil,fleeingUntil);
    assert(!roach.flight && roach.ledge);
    hitBug(roach,null,1);robotAt(10,490);finishFall();
    syncBug([line(100,950)]);dirty=false;place('roach',320);roach=bugs[0];
    hitBug(roach,null,1);
    const stunnedUntil=roach.downUntil;
    syncBug([]);dirty=false;
    assert(roach.falling);tick();
    assert(roach.y<141);assert.equal(roach.downUntil,stunnedUntil);
    // Holding a roach freezes its timers. It keeps recovering after player death.
    roach.held={tilt:0,movedAt:age};const heldUntil=roach.downUntil,heldBumpAt=roach.bumpAt;
    assert.equal(render(()=>drawBug({...roach,x:0,y:4})).sy,1,'dragging early in the bounce preserves the upright pose');
    advance(.5);assert(Math.abs(roach.downUntil-heldUntil-.5)<.001);
    assert(Math.abs(roach.bumpAt-heldBumpAt-.5)<.001,'holding freezes the flip animation too');
    roach.held=null;dead=true;
    advance(.3);
    assert(roach.flight && !roach.falling && roachDown(roach),'recover at the top of an unsupported bounce');
    assert(Math.abs(roach.downUntil-heldUntil-.5)<.001);
    age=roach.downUntil;
    advanceOne(roach,x,y,0);
    assert(roachRunning(roach));assert.equal(roach.target,null);
    dead=false;
    // Down pose is upside down with closed eyes, distinct from the final knockout.
    const downPose=render(()=>paintBug('roach',0,0,1,0,false,false,{downUntil:2}));
    assert.equal(downPose.sy,-1);assert.equal(countCrosses(downPose.pixels),0);
    const sprint=render(()=>paintBug('roach',0,0,1,0,false,false,{awakened:true,runUntil:4}));
    assert(sprint.pixels[16-14][32+14],'the upper feeler points ahead during the chase');
    assert(sprint.pixels[16-6][32+27],'the lower feeler points ahead during the chase');
    assert.equal(sprint.pixels[16-14][32-3],null);
    assert(!sprint.pixels.flat().includes('#82cffc'),'a running roach has no sweat effect');
    const feeding=t=>render(()=>paintBug('roach',0,0,1,t,true)).pixels;
    assert.notDeepEqual(feeding(0),feeding(.15),'mouth and feelers move during feeding');
    const antenna=(awakened,facing=1)=>render(()=>paintBug('roach',0,0,facing,0,false,false,{awakened,held:{}}));
    assert(antenna(false).pixels[16-14][32+14],'the initial feelers point ahead');
    assert.equal(antenna(true).pixels[16-14][32+14],null);
    assert(antenna(true).pixels[16-14][32-3],'the feelers point back after the chase');
    assert.equal(antenna(true,-1).sx,-1,'the whole pose mirrors when facing left');
    const flying=t=>render(()=>paintBug('roach',0,0,1,t,false,false,{flight:{}})).pixels;
    assert.notDeepEqual(flying(.02),flying(.08),'live wings flap before the first revival');
    assert(!feeding(0).flat().includes('#efd49c'),'wings fold while eating');
    assert(!render(()=>paintBug('roach',0,0,1,0,false)).pixels.flat().includes('#efd49c'),'wings stay folded while crawling');
  }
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
test();console.log('Bug contact, knockout arcs and sprites, minute spawns, shared population cap, feeding, roaming, ledges, scrolling, curved flight, avoidance, bombardier defense, aphid colonies and cockroach chases passed');
