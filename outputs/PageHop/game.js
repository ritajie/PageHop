window.__pageHopStart = () => {
  const slot = '__pageHop_v1';
  if (window[slot]) return window[slot].reset();

  const host = document.createElement('div');
  host.style.cssText = 'all:initial!important;display:block!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;overflow:hidden!important';
  const root = host.attachShadow({mode:'open'});
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  const ctx = canvas.getContext('2d');
  root.append(canvas);
  document.documentElement.append(host);
  const controller = new AbortController();
  const on = (type, fn) => window.addEventListener(type, fn, {capture:true,signal:controller.signal});
  let raf, show=false, dirty=true, lastScan=-Infinity, W,H, platforms=[], ground=null;
  let airJumpReady=true;
  let x=0,y=0,vx=0,vy=0,dir=1,grace=0,buffer=0,drop=0,age=0,flash=0;
  let sx=scrollX,sy=scrollY;
  const keys = new Set();
  const colors={k:'#172438',o:'#ff713d',l:'#ffc150',w:'#fffcef',b:'#3ddbc1',s:'#c83c32'};
  const sprite=[
    '.....kkk.......',
    '....kllok......',
    '...kkkkkkkkk...',
    '..klooooooook..',
    '.kloookkkkkkkk.',
    '.klookwwwwwwwk.',
    '.koookwwkwkwwk.',
    '.ksookbbkbkbwk.',
    '..ksookkkkkkk..',
    '...kkkkbbbk....',
    '..kookkkkkok...',
    '..ksokllokwk...',
    '...kkkssokk....',
    '.....kkkkk.....'
  ];
  // Highlight ranges keep the DOM, line wrapping and original text intact.
  const name='pagehop'+Math.random().toString(36).slice(2);
  const sheet=new CSSStyleSheet();
  sheet.replaceSync('::highlight('+name+'){color:transparent;text-shadow:none;text-decoration-color:transparent}');
  document.adoptedStyleSheets.push(sheet);
  const holes=new Highlight(), cuts=new Map();
  CSS.highlights.set(name,holes);
  const segments=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  const shots=[], bits=[];
  let cooldown=0;
  function restore(){
    holes.clear();cuts.clear();shots.length=bits.length=0;
    cooldown=0;dirty=true;
  }
  function fire(){
    if(cooldown>0)return;
    cooldown=.15;
    shots.push({x:x+13*dir,y:y-15,dx:dir*680});
  }
  function breakText(p,shot){
    const n=p.node;
    if(!n.isConnected||n.parentElement?.isContentEditable)return false;
    const radius=4;
    const spans=segments.segment(n.data);
    const probe=document.createRange();
    // Narrow the hit to the current line before looking at individual glyphs.
    function find(a,b){
      if(b<=a)return;
      probe.setStart(n,a);probe.setEnd(n,b);
      if(!Array.from(probe.getClientRects()).some(r=>Math.abs(r.top-p.top)<1 && r.right>=shot.x-radius && r.left<=shot.x+radius))return;
      if(b-a>16){
        const mid=(a+b)>>1;
        return find(a,mid)??find(mid,b);
      }
      for(let i=a;i<b;){
        const {index,segment}=spans.containing(i);
        i=index+segment.length;
        if(!segment.trim())continue;
        probe.setStart(n,index);probe.setEnd(n,i);
        const r=probe.getBoundingClientRect();
        if(Math.abs(r.top-p.top)<1 && r.right>p.a && r.left<p.b && r.left<=shot.x+radius && r.right>=shot.x-radius)return probe.cloneRange();
      }
    }
    const hit=find(p.start,p.end);
    if(!hit)return false;
    const rect=hit.getBoundingClientRect();
    holes.add(hit);
    if(!cuts.has(n))cuts.set(n,[]);
    cuts.get(n).push(hit);
    for(let i=0;i<16;i++)bits.push({
      x:rect.left+Math.random()*rect.width,y:rect.top+Math.random()*rect.height,
      dx:shot.dx*.13+Math.random()*250-125,dy:-60-Math.random()*230,
      life:.32+Math.random()*.35,color:[colors.o,colors.b,colors.l,colors.k][i%4]
    });
    dirty=true;
    return true;
  }
  function effects(dt){
    cooldown-=dt;
    if(keys.has('KeyJ'))fire();
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i];
      s.x+=s.dx*dt;
      if(s.x<0||s.x>W||platforms.some(p=>!p.icon && s.x>=p.a-6 && s.x<=p.b+6 &&
          s.y>=p.top-3 && s.y<=p.bottom+3 && breakText(p,s)))shots.splice(i,1);
    }
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i];
      b.dy+=840*dt;b.x+=b.dx*dt;b.y+=b.dy*dt;b.life-=dt;
      if(b.life<=0)bits.splice(i,1);
    }
  }
  function paintEffects(){
    for(const s of shots){
      for(let i=3;i>=0;i--){
        const size=8-i*2;
        ctx.fillStyle=[colors.k,colors.o,colors.l,colors.b][i];
        ctx.fillRect(s.x-s.dx*i*.009-size/2,s.y-size/2,size,size);
      }
      ctx.fillStyle=colors.l;ctx.fillRect(s.x-2,s.y-2,4,4);
    }
    for(const b of bits){
      ctx.fillStyle=b.color;
      const size=Math.min(5,Math.ceil(b.life*18));
      ctx.fillRect(Math.round(b.x),Math.round(b.y),size,size);
    }
  }
  function resize(){
    W=innerWidth; H=innerHeight;
    const ratio=Math.min(2,devicePixelRatio);
    canvas.width=W*ratio;canvas.height=H*ratio;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    dirty=true;
  }
  const probeLine=document.createElement('div');
  probeLine.style.cssText='all:initial;position:absolute;visibility:hidden;white-space:pre;line-height:normal';
  root.append(probeLine);
  function paragraphHeight(){
    let paragraph=ground?.paragraph, distance=Infinity;
    if(!paragraph){
      for(const p of platforms){
        if(!p.paragraph)continue;
        const d=Math.hypot(p.h-y,Math.max(0,p.a-x,x-p.b));
        if(d<distance){distance=d;paragraph=p.paragraph}
      }
    }
    if(!paragraph)return 24;
    const css=getComputedStyle(paragraph);
    const line=parseFloat(css.lineHeight);
    if(line>0)return line;
    // Resolve line-height: normal using the paragraph font in the overlay.
    probeLine.style.font=css.font;
    probeLine.style.lineHeight='normal';
    probeLine.textContent=paragraph.textContent.trim().slice(0,40).replace(/\s+/g,' ')||'Mg';
    return probeLine.getBoundingClientRect().height||24;
  }
  const minIconWidth=32; // CSS pixels
  function scan(){
    dirty=false;
    for(const [node,list] of cuts){
      if(!node.isConnected||list.some(r=>r.collapsed||r.startContainer!==node||r.endContainer!==node)){
        for(const r of list)holes.delete(r);
        cuts.delete(node);
      }
    }
    const next=[];
    const range=document.createRange();
    // Walk visible subtrees, preserving wrapped lines as separate ledges.
    function visit(el, left, top, right, bottom, fixed){
      if(el===host || next.length>3500 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD)$/.test(el.tagName)) return;
      const r=el.getBoundingClientRect();
      const css=getComputedStyle(el);
      if(css.display==='none'||css.opacity==='0'||css.contentVisibility==='hidden') return;
      fixed ||= css.position==='fixed'||css.position==='sticky';
      const visible=css.visibility==='visible';
      const nearby=r.right>left && r.left<right && r.bottom>top && r.top<bottom;
      function add(rect,node,icon=false){
        let a=Math.max(left,rect.left),b=Math.min(right,rect.right);
        const h=rect.top+(icon?0:rect.height*.1);
        if(b-a<1 || rect.height<1 || h<top || h>=bottom)return;
        if(icon && b-a<minIconWidth){
          const center=(a+b)/2;
          a=Math.max(0,Math.min(W-minIconWidth,center-minIconWidth/2));
          b=Math.min(W,a+minIconWidth);
        }
        next.push({a,b,h,node,icon,fixed,paragraph:el.closest("p"),top:rect.top,bottom:rect.bottom,start:range.startOffset,end:range.endOffset});
      }
      if(visible && nearby && !el.matches('button,a,input,select,textarea')){
        const named=/(icon|symbol|octicon|\bfa[srbld]?\b)/i.test(el.getAttribute('class')||'') || el.hasAttribute('data-icon');
        const picture=el.matches('svg,img');
        const graphic=picture || (!el.firstElementChild && !el.textContent.trim() &&
          (named || el.matches('[role="img"],i') || (css.maskImage && css.maskImage!=='none') || css.backgroundImage.startsWith('url(')));
        if(graphic && r.width<=(named?160:64) && r.height<=(named?160:64)){
          const padding=side=>parseFloat(css['padding'+side])+parseFloat(css['border'+side+'Width']);
          const a=r.left+padding('Left'), b=r.right-padding('Right');
          const t=r.top+padding('Top'), u=r.bottom-padding('Bottom');
          const pseudo=!picture && ['::before','::after'].some(part=>{
            const c=getComputedStyle(el,part).content;
            return c && c!=='none' && c!=='normal' && c!=='""';
          });
          if(picture || pseudo || (css.maskImage && css.maskImage!=='none') || css.backgroundImage.startsWith('url(')){
            add({left:a,right:b,top:t,bottom:u,height:u-t},el,true);
            return;
          }
        }
      }
      if(css.display!=='contents'){
        if(css.overflowX!=='visible'){left=Math.max(left,r.left);right=Math.min(right,r.right)}
        if(css.overflowY!=='visible'){top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom)}
        if(right<=left||bottom<=top) return;
        if(!nearby && r.height>0 && r.width>0 && el!==document.documentElement && el!==document.body) return;
      }
      for(let n=el.firstChild;n;n=n.nextSibling){
        if(n.nodeType===1) visit(n,left,top,right,bottom,fixed);
        else if(visible && n.nodeType===3 && n.length){
          let cursor=0;
          function piece(end){
            if(end<=cursor)return;
            // Measure non-space runs separately so padding and word gaps stay open.
            const runs=/[^\s\u200b]+/gu;
            runs.lastIndex=cursor;
            let match;
            while(next.length<3500 && (match=runs.exec(n.data)) && match.index<end){
              range.setStart(n,match.index);
              range.setEnd(n,Math.min(end,runs.lastIndex));
              for(const line of range.getClientRects())add(line,n);
              if(runs.lastIndex>=end)break;
            }
          }
          for(const cut of cuts.get(n)?.sort((a,b)=>a.startOffset-b.startOffset) || []){
            piece(cut.startOffset);
            cursor=Math.max(cursor,cut.endOffset);
          }
          piece(n.length);
        }
      }
    }
    visit(document.documentElement,0,0,W,H,false);
    platforms=next.sort((a,b)=>a.h-b.h);
    if(ground) ground=platforms.find(p=>p.node===ground.node && overlaps(p) && Math.abs(p.h-y)<3) || null;
    if(ground)y=ground.h;
    syncCoin();
  }
  const gravity=1600;
  let jumpHeight=48;
  const overlaps=p=>x>=p.a && x<p.b;
  function spawn(){
    const score=p=>Math.abs(p.h-H*.56)+Math.abs((p.a+p.b)/2-W*.42)*.35+Math.max(0,22-(p.b-p.a));
    const candidates=platforms.filter(p=>p.h>=33 && p.b>15 && p.a<=W-15);
    const marked=candidates.filter(p=>p.node?.parentElement?.hasAttribute("data-pagehop-start"));
    ground=marked.sort((a,b)=>(b.b-b.a)-(a.b-a.a))[0] || candidates.sort((a,b)=>score(a)-score(b))[0] || null;
    x=ground?Math.max(15,Math.min(W-15,(ground.a+ground.b)/2)):W/2;
    y=ground?ground.h:Math.max(33,H*.25);
    airJumpReady=true;vx=vy=drop=buffer=0;flash=ground ? .25 : 0;
  }
  const idleMs=5000;
  let elapsed=0,lastControl=null;
  function activeMs(now=performance.now()){
    return elapsed+(lastControl===null?0:Math.min(idleMs,now-lastControl));
  }
  function control(){
    const now=performance.now();
    elapsed=activeMs(now);
    lastControl=now;
  }
  function pauseClock(){
    elapsed=activeMs();
    lastControl=null;
  }
  function seconds(){
    const ms=activeMs();
    return ms>0&&ms<1000?'不到 1':String(Math.floor(ms/1000));
  }
  const quips={
    any:[
      '你猜的时间比这短吧？','这段时间算带薪休息吗？','刚才这段，算工时吗？',
      '你管这叫「就玩一下」？','这段时间，咱俩平分？','要写进今天的工时表吗？',
      '这段休息时间，批准了。','你说的「马上」有这么久吗？','再给自己批十秒？',
      '这段时间过得还挺快吧？','这点时间，周报怎么写？','这段时间就当在等编译吧。'
    ],
    start:[
      '秒表才刚启动呢。','这点时间，算你没玩。','还没到十秒，挺克制。','按分钟算，还是零。','计时刚开始就来查分啦？','这几秒，眨眨眼就过去了。'
    ],
    short:[
      '十秒体验时间已经用完了。','还没半分钟，不急。','说好只玩十秒的呢？','离半分钟还差{half}秒。','再玩{half}秒就半分钟了。','半分钟以内，都算试玩吗？'
    ],
    half:[
      '半分钟就这么过去了。','再过{next}秒就满一分钟了。','舍不得剩下这{next}秒？','半分钟打底，剩下的算加时。','一分钟还没到，先别心虚。','刚才那半分钟，算热身？'
    ],
    minute:[
      '一分钟体验到期，自动续了？','刚才那一分钟，你察觉了吗？','一分钟原来这么短。','说好的休息一分钟呢？','离两分钟还差{next}秒。','这一分钟，算你在等开会。'
    ],
    minutes:[
      '这{min}分钟过得比开会快吧？','刚才那{min}分钟，能报加班吗？','再过{next}秒，凑够{more}分钟。','你这「一会儿」起码{min}分钟。','原来「马上」是{min}分钟起步。','计时器都数完{min}个整分钟了。'
    ],
    long:[
      '五分钟休息时间已经用完啦。','这{min}分钟，够开个短会了。','说好五分钟，怎么又加时了？','再玩{next}秒就{more}分钟了。','{min}分钟了，该换我休息了吧？','刚刚那五分钟，感觉像几秒？'
    ],
    seven:[
      '七分钟了，泡面都快凉了。','五分钟休息，外加两分钟彩蛋。','离十分钟还差{ten}秒。','这{min}分钟，咖啡应该能喝了。','七分钟都过去了，还在热身？','你这五分钟，至少多送了两分钟。'
    ],
    nine:[
      '还有{ten}秒就两位数了。','第十分钟，终于想起看表了？','九分钟了，四舍五入算十分钟？','再过{ten}秒，课间就结束了。','九分钟也算「没玩多久」吗？','九分钟都玩了，还差这{ten}秒？'
    ],
    ten:[
      '一个课间过去了，上课吗？','十分钟了，刚才谁说就一下？','两个五分钟，中间都没歇吧？','十分钟起步，你还挺舍得。','这十分钟要是开会就没这么快了。','十分钟过去了，咖啡喝了吗？'
    ],
    twelve:[
      '十二分钟，够煮两锅溏心蛋了。','离一刻钟还有{quarter}秒。','这{min}分钟，够听三首歌了。','十分钟的闹钟，是不是按掉了？','说好歇十分钟，怎么还送加时？','再过{quarter}秒，就能按刻算了。'
    ],
    fourteen:[
      '一刻钟倒计时，还剩{quarter}秒。','十四分钟了，现在停还不到一刻钟。','再过{quarter}秒，就满三个五分钟。','十四分钟过得像十四秒吧？','这十四分钟，你给自己批假了吗？','离一刻钟只差最后这{quarter}秒了。'
    ],
    fifteen:[
      '一刻钟了，站会都该散了。','十五分钟，够眯一小觉了。','恭喜，集齐三个五分钟。','一小时的四分之一，花在这儿了。','一刻钟的休息，安排得挺满。','刚才那一刻钟，真没快进。'
    ],
    seventeen:[
      '一刻钟打不住，还得加两分钟。','这{min}分钟，要是午睡该醒了。','再过{twenty}秒，就满二十分钟。','十七分钟了，刚才的茶还热吗？','这{min}分钟，够听完一张短专辑了。','你的一刻钟怎么有{min}分钟？'
    ],
    nineteen:[
      '还差{twenty}秒，凑齐两个课间。','十九分钟了，还好没到二十。','再玩{twenty}秒，就占了一小时的三分之一。','十九分钟，你还记得第一秒吗？','第十九分钟过去了，要续吗？','离二十分钟只剩{twenty}秒啦。'
    ],
    twenty:[
      '一小时的三分之一，交代在这儿了。','二十分钟，够看一集短剧了。','这二十分钟，午休算用掉了吗？','四个五分钟，拼成一个「马上」。','二十分钟了，要不起来走两步？','这{min}分钟，按工时算可不少。'
    ],
    twentyTwo:[
      '再过{tomato}秒，就满一个番茄钟。','这{min}分钟，专注力倒是挺稳。','二十分钟都打不住，你赢了。','这{min}分钟，够绕楼散个步了。','离半小时还有{remaining}。','你说歇一会儿，原来是{min}分钟。'
    ],
    twentyFive:[
      '一个番茄钟，专门用来划水。','二十五分钟了，按理该休息了。','刚才这五个五分钟，算谁的？','离半小时就剩{remaining}了。','番茄钟响了，划水也要劳逸结合。','{min}分钟了，给眼睛放个假吧。'
    ],
    almost:[
      '半小时倒计时，还剩{left}秒。','现在收手，还能说没到半小时。','再过{left}秒，六个五分钟就齐了。','这{min}分钟，过得比午休还快吧？','都快半小时了，还想再玩十秒？','差{left}秒，你就能按半小时报工了。'
    ]
  };
  const stages=[
    [10,'start'],[30,'short'],[60,'half'],[120,'minute'],[300,'minutes'],
    [420,'long'],[540,'seven'],[600,'nine'],[720,'ten'],[840,'twelve'],
    [900,'fourteen'],[1020,'fifteen'],[1140,'seventeen'],[1200,'nineteen'],
    [1320,'twenty'],[1500,'twentyTwo'],[1680,'twentyFive'],[1800,'almost']
  ];
  const recent=[];
  let quip=null;
  function timeJoke(ms){
    if(ms>1800000)return '划水超过半小时了，给工作留点时间吧！';
    if(ms===1800000)return '整整半小时，一秒都不差。';
    const s=Math.floor(ms/1000), min=Math.floor(s/60);
    const stage=stages.find(([end])=>s<end)[1];
    const fresh=list=>list.filter(line=>!recent.includes(line));
    const specific=fresh(quips[stage]), general=fresh(quips.any);
    const pool=specific.length && (!general.length || Math.random()<.75)?specific:general;
    const line=pool[Math.floor(Math.random()*pool.length)];
    recent.push(line);
    if(recent.length>16)recent.shift();
    const left=1800-s;
    const remaining=Math.floor(left/60)+'分'+(left%60?left%60+'秒':'钟');
    const values={half:30-s,next:60-s%60,min,more:min+1,ten:600-s,quarter:900-s,
      twenty:1200-s,tomato:1500-s,left,remaining};
    return line.replace(/\{(\w+)\}/g,(_,key)=>values[key]);
  }
  function celebrate(){
    const ms=activeMs(),s=Math.floor(ms/1000);
    quip={time:'划水 '+(ms>0&&ms<1000?'不到 1':s)+' 秒',text:timeJoke(ms),at:performance.now()};
  }
  const quipHeight=42;
  function quipTop(){
    const above=y-32-7-quipHeight;
    return above>=4 ? above : y+7;
  }
  function paintQuip(){
    if(!quip)return;
    const t=(performance.now()-quip.at)/1000;
    if(t>=2){quip=null;return}
    ctx.save();
    ctx.globalAlpha=Math.min(1,t/0.16,(2-t)/0.48);
    ctx.font='400 12px system-ui,sans-serif';
    const w=Math.min(Math.max(32,W-12),Math.ceil(Math.max(ctx.measureText(quip.time).width,ctx.measureText(quip.text).width))+18);
    const left=Math.max(6,Math.min(W-w-6,x-w/2));
    const top=quipTop();
    ctx.fillStyle='rgba(251,250,246,.87)';
    ctx.strokeStyle='rgba(50,60,72,.12)';
    ctx.lineWidth=1;
    ctx.beginPath();ctx.roundRect(Math.round(left)+.5,Math.round(top)+.5,w,quipHeight,8);ctx.fill();ctx.stroke();
    ctx.fillStyle='#52606d';ctx.textAlign='left';ctx.textBaseline='middle';ctx.direction='ltr';
    ctx.fillText(quip.time,left+9,top+13,w-18);
    ctx.fillText(quip.text,left+9,top+30,w-18);
    ctx.restore();
  }
  const actions={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',ArrowDown:'down',KeyS:'down',KeyJ:'shoot',KeyP:'platform',KeyR:'reset',Escape:'exit'};
  function input(e){
    const action=actions[e.code];
    if(!action || (dead && action!=='reset' && action!=='exit'))return;
    if(e.type==='keyup'){
      if(!keys.delete(e.code))return;
    }else{
      const target=e.composedPath()[0];
      if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing|| (action!=='exit' && (target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))))return;
      keys.add(e.code);
      if(!e.repeat){
        if(['left','right','jump','down','shoot'].includes(action))control();
        if(action==='exit')stop();
        if(action==='jump')buffer=.13;
        if(action==='down'&&ground){jumpHeight=2*paragraphHeight();ground=null;grace=0;drop=.07;vy=105}
        if(action==='platform'){show=!show}
        if(action==='shoot')fire();
        if(action==='reset')reset();
      }
    }
    e.preventDefault();e.stopImmediatePropagation();
  }
  function step(dt){
    age+=dt;drop-=dt;flash-=dt;buffer-=dt;
    const move=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    if(move)dir=move;
    vx+=Math.max(-2100*dt,Math.min(2100*dt,move*255-vx));
    x=Math.max(15,Math.min(W-15,x+vx*dt));
    if(ground&&!overlaps(ground)){jumpHeight=2*paragraphHeight();ground=null}
    grace=ground ? .09 : grace-dt;
    if(buffer>0 && (grace>0 || airJumpReady)){
      if(ground)jumpHeight=2*paragraphHeight();
      // A subpixel allowance covers the time step straddling the apex.
      vy=-Math.sqrt(2*gravity*(jumpHeight+.08));
      if(grace<=0){
        airJumpReady=false;
        flash=.14;
      }
      ground=null;
      buffer=grace=drop=0;
    }
    if(ground)return;
    const old=y,initial=vy;
    vy=Math.min(950,vy+gravity*dt);
    y+=(initial+vy)*.5*dt;
    if(y<33){y=33;vy=Math.max(0,vy)}
    if(vy>=0){
      const hit=platforms.find(p=>p.h>=old-.01 && p.h<=y && p.h>=33 && overlaps(p) && drop<=0);
      if(hit){ground=hit;airJumpReady=true;y=hit.h;vy=0;flash=.14}
    }
    if(y>=H)drown();
  }
  let dead=false,waterTime=0;
  const drops=[];
  function drown(){
    pauseClock();quip=null;
    dead=true;waterTime=0;ground=null;
    keys.clear();shots.length=bits.length=0;
    for(let i=0;i<66;i++){
      const side=i%2?1:-1;
      const speed=Math.random();
      drops.push({x:x+side*Math.random()*11,y:H,
        dx:side*(24+speed*200)+vx*.2,dy:-160-Math.random()*350+speed*90,
        size:3+Math.floor(Math.random()*5),color:['#1076cd','#00b9ef','#58e6ff','#c0faff'][i%4]});
    }
  }
  function splash(dt){
    waterTime+=dt;
    for(const d of drops){
      d.dy+=1100*dt;d.x+=d.dx*dt;d.y+=d.dy*dt;
    }
  }
  function paintWater(){
    const t=waterTime;
    ctx.globalAlpha=Math.min(1,Math.max(0,(1.1-t)*3));
    // Two spreading wave crests with a bright pixel foam edge.
    for(const side of [-1,1]){
      for(let i=0;i<240;i+=4){
        const crest=Math.exp(-Math.pow((i-190*t)/20,2));
        const jet=Math.exp(-Math.pow((i-68*t)/15,2));
        const h=Math.round((20*crest+74*jet+4)*Math.sin(Math.min(1,t*7)*1.57)*Math.max(0,1-t)/3)*3;
        if(!h)continue;
        const a=Math.round(x)+(side<0?-i-4:i);
        ctx.fillStyle='#127acb';ctx.fillRect(a,H-h,4,h);
        ctx.fillStyle='#15cafa';ctx.fillRect(a,H-h,4,Math.ceil(h*.55));
        ctx.fillStyle='#a1faff';ctx.fillRect(a,H-h,4,3);
      }
    }
    for(const d of drops){
      if(d.y>H)continue;
      ctx.fillStyle=d.color;
      ctx.fillRect(Math.round(d.x),Math.round(d.y),d.size,d.size+Math.round(Math.abs(d.dy)*.008));
    }
    ctx.globalAlpha=1;
  }
  // Only the sprite accepts pointer events. Capture keeps fast drags on target.
  const handle=document.createElement('div');
  handle.style.cssText='position:absolute;top:0;left:0;width:34px;height:36px;pointer-events:auto;touch-action:none;user-select:none;cursor:grab';
  root.append(handle);
  let drag=null;
  function moveDrag(e){
    if(!drag||e.pointerId!==drag.id)return;
    e.stopPropagation();
    const next=Math.max(15,Math.min(W-15,e.clientX+drag.ox));
    if(Math.abs(next-x)>1)dir=Math.sign(next-x);
    const oldX=x,oldY=y;
    x=next;
    y=Math.max(33,Math.min(H-1,e.clientY+drag.oy));
    if(x!==oldX||y!==oldY)control();
    collect(oldX,oldY);
  }
  function release(e){
    if(!drag||(e&&e.pointerId!==drag.id))return;
    const id=drag.id;
    drag=null;
    if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
    handle.style.cursor='grab';
    buffer=0;
    jumpHeight=2*paragraphHeight();
    // A drop just inside a line should land on its top edge.
    if(dirty){sx=scrollX;sy=scrollY;scan()}
    const ledge=platforms.filter(p=>p.h>=33&&overlaps(p)&&p.h<=y+4&&p.h>=y-18).sort((a,b)=>Math.abs(a.h-y)-Math.abs(b.h-y))[0];
    if(ledge){ground=ledge;y=ledge.h;flash=.14}
  }
  handle.onpointerdown=e=>{
    if(dead||drag||e.button!==0||!e.isPrimary)return;
    e.preventDefault();e.stopPropagation();
    control();
    handle.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,ox:x-e.clientX,oy:y-e.clientY};
    handle.style.cursor='grabbing';
    ground=null;keys.clear();airJumpReady=true;
    vx=vy=grace=drop=buffer=flash=0;
  };
  handle.onpointermove=moveDrag;
  handle.onpointerup=e=>{moveDrag(e);release(e)};
  handle.onpointercancel=handle.onlostpointercapture=release;
  handle.onclick=e=>{e.preventDefault();e.stopPropagation()};
  function paintJets(){
    const tick=Math.floor(age*30);
    ctx.shadowColor='#ff7b27';ctx.shadowBlur=6;
    for(const side of [-1,1]){
      const center=side*5;
      const length=8+(tick*3+side*2)%5;
      for(let i=0;i<length;i++){
        const wobble=i<4?0:Math.round(Math.sin(i*.7+tick+side)*1.4)*2;
        const radius=i<3?4:i<length-3?3:1;
        const a=center+wobble;
        ctx.fillStyle=i<length-2?'#ff5b23':'#ff9731';
        ctx.fillRect(a-radius,i*2,radius*2,2);
        if(i<length-3){
          ctx.fillStyle=i<3?'#fffbd1':'#ffda42';
          ctx.fillRect(a-radius+1,i*2,radius*2-2,2);
        }
      }
      ctx.fillStyle='#ff941c';
      ctx.fillRect(center+side*(tick%4),length*2+3+(tick%3)*2,2,3);
    }
    ctx.shadowBlur=0;
  }
  let coin=null,score=0,chain=0,lastPickup=-Infinity,nextCoin=0;
  const bursts=[];
  function rollCoin(){
    const choices=[];
    for(const p of platforms){
      if(p.h<39||p.b<14||p.a>W-14)continue;
      const cx=Math.max(14,Math.min(W-14,(p.a+p.b)/2));
      if(Math.hypot(cx-x,p.h-y)<55)continue;
      choices.push({p,x:cx,y:p.h-17});
    }
    const near=choices.filter(c=>Math.abs(c.x-x)<340 && Math.abs(c.p.h-y)<165);
    const pool=near.length && Math.random()<.75?near:choices;
    if(pool.length)coin=pool[Math.floor(Math.random()*pool.length)];
    else if(W>90&&H>100)coin={x:W*(x<W/2 ? .75 : .25),y:H*(.22+.5*Math.random())};
    nextCoin=age+.45;
  }
  function syncCoin(){
    if(!coin?.p)return;
    const prev=coin.p;
    const p=platforms.find(q=>q.node===prev.node && q.start===prev.start && q.end===prev.end &&
      q.h>=39 && q.a<W-14 && q.b>14 && Math.abs(q.h-prev.h)<36);
    coin=p?{p,x:Math.max(14,Math.min(W-14,(p.a+p.b)/2)),y:p.h-17}:null;
  }
  function coinY(){return coin.y+3*Math.sin(age*5)}
  function collect(fromX=x,fromY=y){
    if(!coin||dead)return;
    // Sweep the sprite centre along fast mouse movements.
    const dx=x-fromX,dy=y-fromY,ax=coin.x-fromX,ay=coinY()-fromY+16;
    const t=Math.min(1,Math.max(0,(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
    if(Math.abs(ax-dx*t)>21||Math.abs(ay-dy*t)>25)return;
    chain=age-lastPickup<=5?Math.min(5,chain+1):1;
    score+=10*chain;
    celebrate();
    bursts.push({x:coin.x,y:coinY(),at:age});
    coin=null;lastPickup=age;nextCoin=age+.65;
  }
  function star(x,y,r,color){
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x)-1,Math.round(y)-r,2,2*r);
    ctx.fillRect(Math.round(x)-r,Math.round(y)-1,2*r,2);
  }
  function rewards(){
    if(!coin&&age>=nextCoin)rollCoin();
    collect();
    if(coin){
      const cx=Math.round(coin.x),cy=Math.round(coinY());
      ctx.save();ctx.translate(cx,cy);
      const width=2+Math.round(8*Math.abs(Math.cos(age*3)));
      ctx.shadowColor='#ffad00';ctx.shadowBlur=9;
      ctx.fillStyle='#763705';ctx.fillRect(-width,-7,2*width,14);
      ctx.shadowBlur=0;
      for(let j=-5;j<=5;j++){
        const half=Math.max(1,width-[0,0,0,1,2,5][Math.abs(j)]);
        ctx.fillStyle='#6b360c';ctx.fillRect(-half,j*2-1,half*2,2);
        if(Math.abs(j)<5){
          ctx.fillStyle=j<0?'#ffe75a':'#ffae12';
          ctx.fillRect(1-half,j*2-1,half*2-2,2);
        }
      }
      if(width>=6){
        ctx.fillStyle='#df7100';ctx.fillRect(-3,-5,6,11);
        ctx.fillStyle='#fff6ab';ctx.fillRect(-2,-6,3,10);
        ctx.fillRect(-width+3,-5,2,4);
      }
      star(10,-8,3+Math.round(Math.sin(age*8)*2),'#ffad00');
      star(10,-8,2,'#fffde0');
      ctx.restore();
    }
    while(bursts.length&&age-bursts[0].at>=.65)bursts.shift();
    for(const b of bursts){
      const t=age-b.at;
      ctx.save();
      ctx.globalAlpha=1-t/.65;
      for(let i=0;i<14;i++){
        const a=i*2.4,r=(i%2?44:68)*(1-(1-t)**4);
        star(b.x+Math.cos(a)*r,b.y+Math.sin(a)*r+65*t*t,Math.ceil(5-6*t),['#ffad00','#ff6531','#00c499'][i%3]);
      }
      ctx.restore();
    }
  }
  function reset(){
    release();
    pauseClock();quip=null;
    coin=null;score=chain=nextCoin=bursts.length=0;lastPickup=-Infinity;
    dead=false;drops.length=0;keys.clear();grace=0;dir=1;
    sx=scrollX;sy=scrollY;
    restore();scan();spawn();
    cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(frame);
  }
  function draw(){
    ctx.clearRect(0,0,W,H);
    handle.hidden=dead;
    if(dead){paintWater();return}
    handle.style.transform='translate('+Math.round(x-17)+'px,'+Math.round(y-34)+'px)';
    if(show){
      ctx.fillStyle='#0ac7b785';
      for(const p of platforms)if(p!==ground)ctx.fillRect(p.a,p.h-2,p.b-p.a,2);
    }
    paintEffects();rewards();
    ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(dir,1);
    if(drag)paintJets();
    const run=ground&&Math.abs(vx)>10, stride=run?Math.round(Math.sin(age*24)*3):0;
    const bob=ground?(run?Math.abs(stride)>1?1:0:Math.sin(age*4)>0?1:0):0;
    ctx.shadowColor='#ffffff';ctx.shadowBlur=0;
    for(const side of [-1,1]){
      const foot=side*(5+stride), lift=drag?0:ground?(stride*side>1?2:0):(side===1?4:0);
      ctx.fillStyle=colors.k;ctx.fillRect(foot-4,-6-lift,9,6);
      ctx.fillStyle=colors.b;ctx.fillRect(foot-2,-4-lift,5,2);
    }
    sprite.forEach((row,j)=>[...row].forEach((c,i)=>{
      if(colors[c]){ctx.fillStyle=colors[c];ctx.fillRect(i*2-15,j*2-32+bob,2,2)}
    }));
    if(flash>0){
      ctx.fillStyle=colors.l;
      for(const s of [-1,1])ctx.fillRect(s*(20-flash*42),-10+flash*48,4,3);
    }
    ctx.restore();
    paintQuip();
  }
  let last=performance.now();
  function frame(now){
    if(!host.isConnected)return stop();
    if(!dead&&!drag&&(keys.has('KeyJ')||keys.has('ArrowLeft')||keys.has('ArrowRight')||keys.has('KeyA')||keys.has('KeyD')))control();
    if(!dead&&dirty&&now-lastScan>65){
      if(ground&&!ground.fixed){x+=sx-scrollX;y+=sy-scrollY}
      sx=scrollX;sy=scrollY;
      scan();lastScan=now;
      if(drag){x=Math.min(x,W-15);y=Math.min(y,H-1)}
      else if(y>=H)drown();else if(y<32)spawn();
    }
    let dt=Math.min(.05,(now-last)/1000);last=now;
    while(dt>0){const t=Math.min(dt,1/120);if(dead)splash(t);else{if(drag)age+=t;else step(t);if(!dead)effects(t)}dt-=t}
    draw();if(!dead||waterTime<1.1)raf=requestAnimationFrame(frame);
  }
  const changes=new MutationObserver(()=>dirty=true);
  const size=new ResizeObserver(()=>dirty=true);
  function stop(){
    release();restore();
    CSS.highlights.delete(name);
    document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==sheet);
    controller.abort();changes.disconnect();size.disconnect();cancelAnimationFrame(raf);host.remove();delete window[slot];
    window.__pageHopArm?.();
  }
  window[slot]={reset,stop,get seconds(){return seconds()},get score(){return score},get state(){return dead?'dead':'playing'}};
  on('keydown',input);on('keyup',input);const suspend=()=>{pauseClock();keys.clear();release()};
  on('blur',e=>{if(e.target===window)suspend()});
  on('visibilitychange',()=>{if(document.hidden)suspend()});
  on('scroll',()=>dirty=true);on('resize',resize);on('load',()=>dirty=true);
  changes.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','open']});
  size.observe(document.documentElement);
  resize();scan();spawn();raf=requestAnimationFrame(frame);
};
void 0;
