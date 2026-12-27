// Loaded inside the game VM by tests/game.cjs. Only arrange the starting
// positions and hunger. Let the frame loop choose and resolve each reaction.
{
  const random=Math.random;
  const fps=60;
  const advance=seconds=>runFrames(Math.round(seconds*fps),1000/fps);
  function until(condition,seconds,message){
    for(let i=0;i<seconds*fps && !condition();i++)runFrames(1,1000/fps);
    assert.ok(condition(),message);
  }
  function start(kind,playerX,bugX,facing=1){
    reset();
    Math.random=()=>(types.indexOf(kind)+.5)/types.length;
    runFrames(1,1000/fps);
    Math.random=()=>.49;
    const bug=bugs[0];
    assert.equal(bug.kind,kind);
    x=playerX;
    bug.x=bugX;
    bug.facing=facing;
    return bug;
  }
  function feeding(kind){
    const bug=start(kind,340,476);
    bug.hungryAt=age;
    until(()=>bug.target,.5,'should start eating with the robot behind it');
    return bug;
  }
  function shoot(){
    keyEvent('keydown','AltLeft');
    keyEvent('keyup','AltLeft');
    assert.equal(shots.length,1);
    until(()=>!shots.length,.6,'bullet should reach the insect');
  }

  const scenarios={
    bombardier(){
      for(const side of [-1,1]){
        const bug=start('bombardier',512+side*175,512-side*175,side);
        keyEvent('keydown',side>0?'ArrowLeft':'ArrowRight');
        // Keep running after landing. The original side must be guarded again.
        for(let pass=0;pass<2;pass++){
          until(()=>bug.alert && !bug.alert.fired,1.5,'missing warning on approach '+(pass+1));
          const gap=(x-bug.x)*side;
          assert(gap>114 && gap<=120,'warning must begin at 120px');
          const warning=bug.alert.at;
          until(()=>bug.facing===-side,.2,'should turn during the warning');
          until(()=>bug.alert?.fired,.25,'should fire before contact');
          assert(age-warning>=.3-1e-8 && age-warning<.33);
          assert.equal(blasts.at(-1).side,side);
          assert((x-bug.x)*side>23 && vx*side>0 && vy<0 && !ground);
          advance(.1);
          assert(ctx.fills.has('#b2dc5a'),'the green gas cloud should be drawn during knockback');
          assert.equal(score,0);
        }
      }
    },
    worm(){
      const worm=feeding('worm'),meal=worm.target;
      x=600;
      advance(4.9);
      assert(worm.target===meal && holes.has(meal.range) && !eaten);
      advance(.2);
      assert.equal(eaten,1,'a worm finishes in five seconds despite nearby movement');
      assert(!platforms.some(p=>covers(p,meal.x)),'the eaten glyph leaves a gap');
    },
    beetle(){
      const beetle=start('beetle',695,360);
      advance(.3);
      const before=beetle.x;
      advance(.5);
      assert(Math.abs(beetle.x-before-18)<.01,'walk at 36px/s outside sight');
      keyEvent('keydown','ArrowLeft');
      until(()=>beetle.facing===-1,.3,'turn when approached from the front');
      keyEvent('keyup','ArrowLeft');
      advance(.2);
      const turn=beetle.x;
      advance(.4);
      assert(turn-beetle.x>20,'accelerate away from the robot');
      advance(.2);
      const calm=beetle.x;
      advance(.5);
      assert(Math.abs(calm-beetle.x-18)<.01,'resume normal walking after fleeing');
    },
    ant(){
      for(const roll of [.5,.499]){
        const ant=start('ant',340,476);
        Math.random=()=>roll;
        ant.hungryAt=age;
        advance(.3);
        if(roll===.5){
          assert(ant.target && !ant.load,'the other half of pickups become meals');
          continue;
        }
        const cargo=ant.load;
        assert(cargo && !ant.target && holes.has(cargo.range));
        x=620;
        advance(2.8);
        assert(!cargo.lifted && ant.x===476,'approaching cannot interrupt the three-second lift');
        advance(.4);
        assert(cargo.lifted && cargo.x===ant.x && ant.x<476);
        advance(4.7);
        assert(ant.load===cargo && !cargo.placing,'carry for five seconds before lowering');
        advance(1.2);
        assert(cargo.resting && !ant.load && holes.has(cargo.range) && !eaten);
      }
    },
    snail(){
      const walking=start('snail',695,360);
      keyEvent('keydown','ArrowLeft');
      until(()=>snailHidden(walking),1.5,'a walking snail must hide before contact');
      keyEvent('keyup','ArrowLeft');
      assert(x-walking.x>75 && x-walking.x<82,'hide just inside 82px');
      assert(walking.facing===1 && !walking.fleeUntil && !walking.slide);

      const snail=feeding('snail');
      x=590;
      keyEvent('keydown','ArrowLeft');
      until(()=>snail.shellUntil,.6,'frontal contact while eating must close the shell');
      keyEvent('keyup','ArrowLeft');
      assert(!snail.target && !score);
      x=620;
      advance(2.9);
      assert(snail.shellUntil && Math.abs(snail.x-440)<.01,'one shove slides the shell 36px');
      advance(.2);
      assert(!snail.shellUntil,'reopen after three seconds');
      x=340;
      keyEvent('keydown','ArrowRight');
      until(()=>score===1,.5,'a rear hit defeats the exposed snail');
    },
    fly(){
      const fly=start('fly',695,350);
      fly.y-=70;
      fly.hungryAt=age;
      Math.random=()=>.8;
      until(()=>fly.flight?.meal,.5,'a hungry fly should head for a letter');
      const meal=fly.flight.meal;
      keyEvent('keydown','ArrowLeft');
      until(()=>fly.flight?.evading,.5,'a frontal approach must divert the incoming flight');
      keyEvent('keyup','ArrowLeft');
      const turn=fly.x;
      advance(.5);
      assert(fly.x<turn && !fly.target && !holes.has(meal.range));
      x=695; // Give the fly room to return to the text without another dodge.
      until(()=>fly.target,6,'resume foraging after the detour');
    },
    aphid(){
      const mother=feeding('aphid'),meal=mother.target;
      x=620;
      advance(1.5);
      assert(holes.has(meal.range));
      until(()=>bugs.length===2,9,'a nearby robot cannot prevent birth');
      const child=bugs[1],birthX=mother.x;
      assert(child.young && child.kind==='aphid' && !child.flight);
      assert(!mother.target && !holes.has(meal.range) && !eaten);
      until(()=>mother.flight,2,'the mother takes off after two steps');
      assert(Math.abs(Math.abs(mother.flight.ax-birthX)-14)<.01);
      assert(child.ledge && !child.flight && !child.birthAt);
    },
    hornet(){
      const hornet=start('hornet',695,330);
      advance(.3);
      keyEvent('keydown','ArrowLeft');
      until(()=>hornet.alert,.3,'entering range should start aiming');
      keyEvent('keyup','ArrowLeft');
      const hover=hornet.x;
      advance(.75);
      assert(hornet.x===hover && !needles.length);
      advance(.1);
      assert.equal(needles.length,1,'fire after the 0.8s warning');
      keyEvent('keydown','ArrowLeft');
      until(()=>x-hornet.x<280,.4,'approach during the burst');
      keyEvent('keyup','ArrowLeft');
      until(()=>needles.length===2,.4,'keep firing inside 300px');
      assert(hornet.x===hover && hornet.alert && hornet.facing===1 && !hornet.fleeUntil);
      until(()=>knockback>0,1,'a needle should hit the approaching robot');
    },
    roach(){
      const roach=feeding('roach'),meal=roach.target;
      advance(1.5);
      assert(holes.has(meal.range));
      shoot();
      const stunned=age;
      assert(roach.downUntil && !holes.has(meal.range) && !score);
      advance(1);
      shoot();
      assert(bugs[0]===roach && !score,'hits during the stun grant no points');
      until(()=>roach.runUntil,1,'wake after the original stun, even after a second shot');
      assert(Math.abs(age-stunned-2)<.03,'play dead for two seconds');
      const origin=roach.x;
      advance(.2);
      assert(Math.abs(roach.x-origin-56)<.01,'flee at 280px/s');
      shoot();
      assert(!bugs.length && score===1,'a hit during the chase defeats the roach');
    },
  };
  assert.deepEqual(Object.keys(scenarios).sort(),[...types].sort(),'each species needs a gameplay scenario');
  for(const [kind,run] of Object.entries(scenarios)){
    try{run()}
    catch(error){throw new Error('Gameplay scenario failed for '+kind,{cause:error})}
    finally{Math.random=random;reset()}
  }
}
