window.__pageHopStart = () => {
  const slot = '__pageHop_v1';
  if (window[slot]) return window[slot].restart();

  const host = document.createElement('div');
  host.style.cssText = 'all:initial!important;display:block!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;overflow:hidden!important';
  const root = host.attachShadow({mode:'open'});
  const canvas = document.createElement('canvas');
  canvas.tabIndex = -1;
  canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none';
  const ctx = canvas.getContext('2d');
  root.append(canvas);
  document.documentElement.append(host);
  canvas.focus({preventScroll:true});
  const controller = new AbortController();
  const on = (type, fn) => window.addEventListener(type, fn, {capture:true,signal:controller.signal});
  let raf, show=false, dirty=true, lastScan=-Infinity, W,H, platforms=[], glyphs=[], ground=null;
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
  // Use the page's own icon candidates; keep the original sprite as fallback.
  let avatar=null,iconKey='',iconRequest=0;
  function iconRank(link){
    const svg=link.type==='image/svg+xml'||/\.svg(?:[?#]|$)|^data:image\/svg/i.test(link.href);
    if(svg)return 0;
    const target=24*devicePixelRatio;
    const sizes=Array.from(link.sizes||[],size=>parseInt(size,10)).filter(Number.isFinite);
    const adequate=sizes.filter(size=>size>=target);
    if(adequate.length)return 1+Math.min(...adequate)/10000;
    return sizes.length ? 4-Math.max(...sizes)/target : 2;
  }
  function updateIcon(){
    const links=[...document.querySelectorAll('link[rel~="icon" i][href],link[rel~="apple-touch-icon" i][href]')];
    const eligible=links.filter(l=>(!l.media||matchMedia(l.media).matches)&&/^(https?:|data:image\/|blob:)/i.test(l.href))
      .sort((a,b)=>iconRank(a)-iconRank(b));
    // Touch icons can be content thumbnails (e.g. Bilibili video covers).
    // Never replace a usable favicon merely to get a larger touch icon.
    const standard=eligible.filter(l=>l.rel.split(/\s+/).some(r=>/^icon$/i.test(r)));
    const urls=standard.map(l=>l.href);
    if(/^https?:$/.test(location.protocol))urls.push(location.origin+'/favicon.ico');
    const touch=eligible.filter(l=>!standard.includes(l)).map(l=>l.href);
    const key=JSON.stringify([urls,touch]);
    if(key===iconKey)return;
    iconKey=key;
    const request=++iconRequest;
    const candidates=[...new Set(urls)].slice(0,8);
    const fallback=[...new Set(touch)].filter(url=>!urls.includes(url)).slice(0,8);
    let best=null;
    function load(){
      if(request!==iconRequest||controller.signal.aborted)return;
      if(!candidates.length&&!best)candidates.push(...fallback.splice(0));
      const url=candidates.shift();
      if(!url){avatar=best;return}
      const img=new Image();
      img.referrerPolicy='no-referrer';
      img.onload=()=>{
        if(request!==iconRequest||controller.signal.aborted)return;
        if(img.naturalWidth<2||img.naturalHeight<2)return load();
        const size=Math.max(img.naturalWidth,img.naturalHeight);
        if(!best||size>Math.max(best.naturalWidth,best.naturalHeight))best=img;
        if(size<24*devicePixelRatio && !/\.svg(?:[?#]|$)|^data:image\/svg/i.test(url)){
          avatar=best;
          return load();
        }
        avatar=img;
      };
      img.onerror=load;
      img.src=url;
    }
    load();
  }
  const iconChanges=new MutationObserver(updateIcon);
  if(document.head)iconChanges.observe(document.head,{subtree:true,childList:true,attributes:true,attributeFilter:['rel','href','media','sizes','type']});
  updateIcon();

  function drawAvatar(stride,bob){
    const ink=colors.k;
    const box=(x,y,w,h,r,fill)=>{
      ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
    };
    const limb=(x1,y1,x2,y2)=>{
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
      ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke();
    };
    const flying=drag||!ground;
    for(const side of [-1,1]){
      const foot=side*(5+stride),lift=drag?0:ground?(stride*side>1?3:0):(side===1?4:0);
      limb(side*5,-11+bob,foot,-3-lift);
      box(foot-4,-5-lift,10,5,2,ink);
      box(foot-2,-4-lift,7,2,1,colors.b);
      const flick=handFlick(side*dir);
      const hand=side*(15+(flying?1:0)+flick.x);
      const reach=side===1&&cooldown>.06;
      const hy=(reach?-17:flying?-24:-12+bob-side*stride+Math.sin(age*4))+flick.y;
      limb(side*9,-17+bob,hand,hy);
      box(hand-4,hy-4,8,8,4,ink);
      box(hand-2.5,hy-2.5,5,5,2.5,colors.w);
    }
    ctx.save();
    ctx.translate(0,-20+bob);
    ctx.scale(dir,1);
    const ratio=24/Math.max(avatar.naturalWidth,avatar.naturalHeight);
    const w=avatar.naturalWidth*ratio,h=avatar.naturalHeight*ratio;
    ctx.shadowColor='#17243866';ctx.shadowBlur=3;ctx.shadowOffsetY=1;
    box(-13,-13,26,26,8,'#fffdf6');
    ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.beginPath();ctx.roundRect(-12,-12,24,24,7);ctx.clip();
    // Align the icon edges to physical pixels, including fractional browser zoom.
    const m=ctx.getTransform();
    const pw=Math.round(w*m.a),ph=Math.round(h*m.d);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.imageSmoothingEnabled=avatar.naturalWidth>=pw && avatar.naturalHeight>=ph;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(avatar,Math.round(m.e-pw/2),Math.round(m.f-ph/2),pw,ph);
    ctx.restore();
    const blink=knockback>0||age%3.7>3.585;
    for(const side of [-1,1]){
      const ex=2+side*4,ey=-17+bob;
      if(blink){box(ex-3,ey,6,2,1,ink);continue}
      box(ex-4,ey-5,8,10,4,ink);
      box(ex-2.8,ey-3.8,5.6,7.6,3,'white');
      box(ex-.6,ey-2+Math.sign(vy),3,4.5,1.5,ink);
    }
  }

  // Highlight ranges keep the DOM, line wrapping and original text intact.
  const name='pagehop'+Math.random().toString(36).slice(2);
  const sheet=new CSSStyleSheet();
  sheet.replaceSync('::highlight('+name+'){color:transparent;text-shadow:none;text-decoration-color:transparent}');
  document.adoptedStyleSheets.push(sheet);
  const holes=new Highlight(), cuts=new Map();
  const styledRoots=new Set();
  CSS.highlights.set(name,holes);
  const segments=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  const shots=[], bits=[];
  let cooldown=0;
  function restore(){
    while(bugs.length)disappear(bugs[bugs.length-1]);
    loads.length=0;
    knockouts.length=needles.length=splashes.length=0;
    for(const anim of eatenIcons.values())anim.cancel();
    eatenIcons.clear();
    holes.clear();cuts.clear();shots.length=bits.length=0;
    for(const tree of styledRoots)tree.adoptedStyleSheets=tree.adoptedStyleSheets.filter(s=>s!==sheet);
    styledRoots.clear();
    cooldown=0;dirty=true;
  }
  function fire(){
    if(cooldown>0)return;
    cooldown=.15;
    shots.push({x:x+13*dir,y:y-15,dx:dir*680});
  }
  function findLetter(p,at,radius){
    const n=p.node;
    if(!n.isConnected||n.parentElement?.isContentEditable)return false;
    const spans=segments.segment(n.data);
    const probe=document.createRange();
    // Narrow the hit to the current line before looking at individual glyphs.
    function find(a,b){
      if(b<=a)return;
      probe.setStart(n,a);probe.setEnd(n,b);
      if(!Array.from(probe.getClientRects()).some(r=>Math.abs(r.top-p.top)<1 && r.right>=at-radius && r.left<=at+radius))return;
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
        if(Math.abs(r.top-p.top)<1 && r.right>p.a && r.left<p.b && r.left<=at+radius && r.right>=at-radius)return probe.cloneRange();
      }
    }
    return find(p.start,p.end);
  }
  function breakText(p,shot){
    const hit=findLetter(p,shot.x,4);
    const n=p.node;
    if(!hit || cuts.get(n)?.some(r=>r.startOffset===hit.startOffset))return false;
    for(const bug of bugs){
      const range=bug.target?.range;
      if(range?.startContainer===n && range.startOffset===hit.startOffset)releaseBite(bug);
    }
    const rect=hit.getBoundingClientRect();
    cutLetter(n,hit);
    for(let i=0;i<16;i++)bits.push({
      x:rect.left+Math.random()*rect.width,y:rect.top+Math.random()*rect.height,
      dx:shot.dx*.13+Math.random()*250-125,dy:-60-Math.random()*230,
      life:.32+Math.random()*.35,color:[colors.o,colors.b,colors.l,colors.k][i%4]
    });
    return true;
  }
  function effects(dt){
    cooldown-=dt;
    if(shooting())fire();
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i];
      const from=s.x;
      s.x+=s.dx*dt;
      let first=null;
      for(const bug of bugs){
        const radius=bug.young?8:14;
        if(bug.held || Math.abs(s.y-bug.y)>radius-2 ||
           bug.x<Math.min(from,s.x)-radius || bug.x>Math.max(from,s.x)+radius)continue;
        if(!first || (bug.x-first.x)*s.dx<0)first=bug;
      }
      if(first){
        hitBug(first,null,Math.sign(s.dx));
        shots.splice(i,1);
        continue;
      }
      if(s.x<0||s.x>W||glyphs.some(p=>!p.icon && s.x>=p.a-6 && s.x<=p.b+6 &&
          s.y>=p.top-3 && s.y<=p.bottom+3 && breakText(p,s)))shots.splice(i,1);
    }
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i];
      b.dy+=840*dt;b.x+=b.dx*dt;b.y+=b.dy*dt;b.life-=dt;
      if(b.life<=0)bits.splice(i,1);
    }
  }
  // Draw left from the shaft to the tip, both on the insect and in flight.
  function paintStinger(tip){
    ctx.fillStyle='#181a26';
    ctx.fillRect(tip,0,4,1);
    ctx.fillRect(tip+4,-1,6,3);
    ctx.fillRect(tip+10,-2,10,5);
    ctx.fillRect(tip+14,-3,4,7);
    ctx.fillStyle='#ff432c';ctx.fillRect(tip+15,-2,2,5);
    ctx.fillStyle='#8794aa';ctx.fillRect(tip+9,-1,4,3);
    ctx.fillStyle='#fff5d9';ctx.fillRect(tip+9,-1,4,1);ctx.fillRect(tip+5,0,4,1);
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
    for(const needle of needles){
      ctx.save();
      ctx.translate(Math.round(needle.x),Math.round(needle.y));
      ctx.rotate(Math.atan2(-needle.dy,-needle.dx));
      paintStinger(0);
      ctx.restore();
    }
    for(const b of bits){
      ctx.fillStyle=b.color;
      const size=Math.min(5,Math.ceil(b.life*18));
      ctx.fillRect(Math.round(b.x),Math.round(b.y),size,size);
    }
  }
  function resize(){
    W=host.clientWidth||innerWidth;H=host.clientHeight||innerHeight;
    canvas.width=Math.round(W*devicePixelRatio);
    canvas.height=Math.round(H*devicePixelRatio);
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    if(dead)positionRecovery();
    // Resizing clears the canvas, and paused frames skip the usual draw call.
    if(!card.hidden){
      positionCard();
      draw();
    }
    updateIcon();
    dirty=true;
  }
  // Placeholders and native button labels have no text nodes. Measure
  // their visible text in the overlay without changing the page.
  const placeholderProbe=document.createElement('div');
  placeholderProbe.style.cssText='all:initial;position:absolute;left:0;top:0;visibility:hidden;white-space:pre';
  root.append(placeholderProbe);
  function* placeholderRects(el,css,r,range){
    const shown=el.matches(':placeholder-shown');
    fields.set(el,shown);
    if(shown)yield* controlTextRects(el,css,r,range,el.placeholder,getComputedStyle(el,'::placeholder'));
  }
  function* controlTextRects(el,css,r,range,text,placeholder){
    const multiline=el.tagName==='TEXTAREA';
    if(!multiline)text=text.replace(/[\r\n]/g,'');
    if(!text.trim())return;
    const ink=placeholder||css;
    if(ink.opacity==='0'||ink.visibility==='hidden'||/^rgba\(.*, 0\)$/.test(ink.color))return;
    const inset=side=>parseFloat(css['padding'+side])+parseFloat(css['border'+side+'Width'])+
      (parseFloat(placeholder?.['padding'+side])||0);
    const left=r.left+inset('Left'),right=r.right-inset('Right');
    const top=r.top+inset('Top'),bottom=r.bottom-inset('Bottom');
    if(right<=left||bottom<=top)return;
    const style=placeholderProbe.style;
    style.width=(right-left)+'px';
    style.whiteSpace=multiline?css.whiteSpace:'pre';
    style.overflowWrap=multiline?css.overflowWrap:'normal';
    style.lineHeight=multiline?css.lineHeight:'normal';
    for(const key of ['direction','textAlign','textIndent'])style[key]=css[key];
    for(const key of ['fontFamily','fontSize','fontStyle','fontWeight','fontStretch','letterSpacing','wordSpacing','textTransform'])style[key]=ink[key];
    placeholderProbe.textContent=text;
    range.setStart(placeholderProbe.firstChild,text.length-text.trimStart().length);
    range.setEnd(placeholderProbe.firstChild,text.trimEnd().length);
    // Inputs center their single line. Textareas lay out from the top,
    // even when the search box is taller than its first line.
    const lines=multiline?range.getClientRects():[range.getBoundingClientRect()];
    for(const line of lines){
      const y=multiline?top+line.top:(top+bottom-Math.min(line.height,bottom-top))/2;
      const end=Math.min(bottom,y+line.height);
      if(y>=bottom||end<=top)continue;
      yield {left:Math.max(left,left+line.left),right:Math.min(right,left+line.right),
        top:Math.max(top,y),bottom:end,height:end-Math.max(top,y)};
    }
  }
  const minIconWidth=32; // CSS pixels
  // Keep the original glyph ranges for shots and bugs. Only walking uses
  // the continuous surface between words in the same inline layout.
  function joinTextLines(rects){
    const surfaces=[],groups=new Map();
    for(const r of rects){
      if(r.icon){surfaces.push(r);continue}
      if(!groups.has(r.flow))groups.set(r.flow,[]);
      const lines=groups.get(r.flow);
      const mid=(r.top+r.bottom)/2;
      let line=lines.find(l=>Math.abs(l.mid-mid)<=Math.max(2,Math.min(l.height,r.bottom-r.top)*.4));
      if(!line){
        line={mid,height:r.bottom-r.top,parts:[]};
        lines.push(line);
      }
      line.parts.push(r);
    }
    for(const lines of groups.values()){
      for(const {parts} of lines){
        let ledge=null,edge=-Infinity;
        for(const part of parts.sort((a,b)=>a.a-b.a)){
          // Only rendered whitespace can span a gap. Padding, margins and
          // destroyed characters leave real gaps, even on the same line.
          if(part.a>edge+.5)ledge=null;
          edge=Math.max(edge,part.b);
          if(part.space)continue;
          if(!ledge){
            ledge={...part};
            surfaces.push(ledge);
          }else{
            ledge.b=Math.max(ledge.b,part.b);
            ledge.h=Math.min(ledge.h,part.h);
          }
        }
      }
    }
    return surfaces.sort((a,b)=>a.h-b.h);
  }
  // Moving letters have stable identities across scans, separate from page geometry.
  const loads=[];
  // Only text nodes and icons can be shot or eaten.
  const isControlText=p=>!p.icon && p.node.nodeType===1;
  const fields=new Map();
  let lastFieldCheck=-Infinity;
  // CSS translations change screen coordinates without DOM mutations. Keep
  // local line boxes so even a message starting outside its player can enter.
  const movers=[];
  let staticPlatforms=[],staticGlyphs=[];
  function movingElements(){
    const targets=new Set();
    for(const animation of document.getAnimations?.() || []){
      const effect=animation.effect;
      if(!effect?.target || effect.pseudoElement || animation.playState!=='running')continue;
      const moves=animation.transitionProperty ? ['transform','translate'].includes(animation.transitionProperty) :
        effect.getKeyframes().some(k=>k.transform || k.translate);
      if(moves)targets.add(effect.target);
    }
    return targets;
  }
  function ride(m,r){
    x=Math.max(15,Math.min(W-15,x+r.left-m.left));
    y+=r.top-m.top;
  }
  function updateMotion(rescanning=false){
    if(!movers.length)return;
    let rebuild=rescanning;
    for(const m of movers){
      const connected=m.el.isConnected;
      const r=connected && !rescanning ? m.el.getBoundingClientRect() : m;
      if(!rescanning && r.left===m.left && r.top===m.top && connected)continue;
      if(ground?.motion===m)ride(m,r);
      const dy=r.top-m.top;
      m.left=r.left;m.top=r.top;
      // Horizontal travel only changes the ends of existing platforms.
      // Keep their identity and order until one enters or leaves the clip.
      for(const p of m.parts){
        p.a=Math.max(m.clip.left,r.left+p.localLeft);
        p.b=Math.min(m.clip.right,r.left+p.localRight);
        p.h+=dy;p.top+=dy;p.bottom+=dy;
        const visible=connected && p.a<p.b && p.h>=m.clip.top && p.h<m.clip.bottom;
        if(visible!==p.visible || dy)rebuild=true;
        p.visible=visible;
      }
    }
    if(rebuild){
      platforms=staticPlatforms.slice();
      glyphs=staticGlyphs.slice();
      for(const m of movers){
        for(const p of m.lines)if(p.visible)platforms.push(p);
        for(const p of m.letters)if(p.visible)glyphs.push(p);
      }
      platforms.sort((a,b)=>a.h-b.h);
    }
    if(!rescanning && ground?.motion && (!ground.visible || ground.h<33 || !overlaps(ground)))ground=null;
  }
  // Themes and content blockers can select any attribute. Batch their
  // mutations with other layout changes in frame(), including in shadow roots.
  const watchOptions={childList:true,subtree:true,characterData:true,attributes:true};
  const extensionDOM=globalThis.browser?.dom ?? globalThis.chrome?.dom;
  function componentRoot(el){
    if(el.shadowRoot)return el.shadowRoot;
    // Only query HTML elements that can host author shadow trees. Never
    // descend into the browser's private form controls or media controls.
    if(el.namespaceURI!=='http://www.w3.org/1999/xhtml' ||
        !(el.localName.includes('-') || /^(article|aside|blockquote|body|div|footer|h[1-6]|header|main|nav|p|section|span)$/.test(el.localName)))return null;
    if(extensionDOM?.openOrClosedShadowRoot)return extensionDOM.openOrClosedShadowRoot(el);
    // Firefox exposes this property to content scripts instead.
    return globalThis.browser?.runtime?.id ? el.openOrClosedShadowRoot : null;
  }
  function* renderedChildren(el,shadow){
    // Closed details can still report layout boxes for unpainted content.
    // Only the first direct summary is visible.
    if(el.tagName==='DETAILS' && !el.open){
      for(let n=el.firstChild;n;n=n.nextSibling){
        if(n.tagName==='SUMMARY'){yield n;break}
      }
      return;
    }
    // Follow the rendered tree. Assigned nodes replace a slot's fallback.
    if(el.tagName==='SLOT'){
      const assigned=el.assignedNodes();
      if(assigned.length){yield* assigned;return}
    }
    if(shadow)changes.observe(shadow,watchOptions);
    for(let n=(shadow||el).firstChild;n;n=n.nextSibling)yield n;
  }
  // A flex or grid row can paint an opaque ::after over its contents and
  // raise selected items above it. Covered text still has DOM range boxes.
  function coverLevel(el,css){
    if(css.position!=='relative' || !/^(inline-)?(flex|grid)$/.test(css.display) || !el.firstChild)return 0;
    const layer=getComputedStyle(el,'::after');
    if(layer.content!=='""' || layer.position!=='absolute' || layer.display==='none' ||
        layer.visibility!=='visible' || !(layer.zIndex>0) || layer.opacity!=='1' ||
        !layer.backgroundColor.startsWith('rgb(') || layer.transform!=='none' ||
        layer.translate!=='none' || layer.clipPath!=='none' || layer.maskImage!=='none')return 0;
    const left=parseFloat(layer.left),top=parseFloat(layer.top);
    // clientWidth and clientHeight round fractional CSS pixels.
    return left<=0 && top<=0 && left+parseFloat(layer.width)>=el.clientWidth-.5 &&
      top+parseFloat(layer.height)>=el.clientHeight-.5 ? Number(layer.zIndex) : 0;
  }
  function scan(){
    dirty=false;
    if(ground?.motion?.el.isConnected)ride(ground.motion,ground.motion.el.getBoundingClientRect());
    fields.clear();
    movers.length=0;
    const moving=movingElements();
    for(const [node,list] of cuts){
      for(let i=list.length-1;i>=0;i--){
        const r=list[i];
        if(node.isConnected && !r.collapsed && r.startContainer===node && r.endContainer===node)continue;
        holes.delete(r);
        list.splice(i,1);
      }
      if(!list.length)cuts.delete(node);
    }
    const next=[];
    const range=document.createRange();
    const html=document.documentElement,body=document.body;
    // Document observers don't cross shadow boundaries. Drop stale roots
    // and subscribe again as we discover the currently visible components.
    changes.disconnect();
    changes.observe(html,watchOptions);
    let bodyOverflowOnViewport=false;
    // Walk visible subtrees, preserving wrapped lines as separate ledges.
    function visit(el, left, top, right, bottom, fixed, flow, scroller, motion, cover=0){
      if(el===host || eatenIcons.has(el) || next.length>3500 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD)$/.test(el.tagName)) return;
      const r=el.getBoundingClientRect();
      const css=getComputedStyle(el);
      if(css.display==='none'||css.opacity==='0'||css.contentVisibility==='hidden') return;
      if(!motion && moving.has(el)){
        motion={el,left:r.left,top:r.top,clip:{left,top,right,bottom},parts:[]};
        movers.push(motion);
        left=top=-Infinity;right=bottom=Infinity;
      }
      fixed ||= css.position==='fixed'||css.position==='sticky';
      if(!flow || !['inline','contents'].includes(css.display) || el.matches('button,[role="button"]'))flow=el;
      // An item with its own stacking context moves as a unit. Descendants
      // of an auto-level item can still rise above the cover independently.
      if(cover && css.zIndex!=='auto'){
        if(Number(css.zIndex)<=cover)return;
        cover=0;
      }
      const visible=!cover && css.visibility==='visible';
      const nearby=r.right>left && r.left<right && r.bottom>top && r.top<bottom;
      function add(rect,node,icon=false,space=false,fragment=0){
        let a=Math.max(left,rect.left),b=Math.min(right,rect.right);
        // A tight line-height can clip the font's ascent above a visible title.
        let h=rect.top+(icon?0:rect.height*.1);
        if(!icon && h<top && rect.top+rect.height/2>=top)h=top;
        if(b-a<=0 || rect.height<1 || h<top || h>=bottom)return;
        if(icon && b-a<minIconWidth){
          const center=(a+b)/2;
          a=motion ? center-minIconWidth/2 : Math.max(0,Math.min(W-minIconWidth,center-minIconWidth/2));
          b=motion ? a+minIconWidth : Math.min(W,a+minIconWidth);
        }
        next.push({a,b,h,node,icon,fixed,flow,space,scroller,motion,fragment,paragraph:el.closest("p"),top:rect.top,bottom:rect.bottom,start:range.startOffset,end:range.endOffset});
      }
      if(el.tagName==='INPUT'||el.tagName==='TEXTAREA'){
        if(!visible || !nearby)return;
        if(el.tagName==='INPUT' && ['submit','button','reset'].includes(el.type)){
          // Only these input types use the value attribute as a public label.
          const label=el.getAttribute('value');
          if(label)for(const line of controlTextRects(el,css,r,range,label))add(line,el);
        }else if(el.placeholder){
          for(const line of placeholderRects(el,css,r,range))add(line,el);
        }
        return;
      }
      const shadow=componentRoot(el);
      if(visible && nearby && !el.matches('button,a,select')){
        const named=/(icon|symbol|octicon|\bfa[srbld]?\b)/i.test(el.getAttribute('class')||'') || el.hasAttribute('data-icon');
        const picture=el.matches('svg,img');
        const graphic=picture || (!shadow && !el.firstElementChild && !el.textContent.trim() &&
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
      // Root overflow applies to the viewport. With visible overflow on html,
      // the viewport takes body's overflow instead, unless containment intervenes.
      // Both boxes can have zero height above an absolutely positioned app.
      if(el===html){
        bodyOverflowOnViewport=css.overflowX==='visible' && css.overflowY==='visible' && css.contain==='none';
      }else if(css.display!=='contents' && !(el===body && bodyOverflowOnViewport && css.contain==='none')){
        if(css.overflowX!=='visible'){left=Math.max(left,r.left);right=Math.min(right,r.right)}
        if(css.overflowY!=='visible'){top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom)}
        if(right<=left||bottom<=top) return;
        // A carousel track can be a single slide tall and translated entirely
        // offscreen while later slides still paint inside the viewport.
        if(!nearby && r.height>0 && r.width>0 && el!==body &&
            !(css.overflowY==='visible' && el.scrollHeight>el.clientHeight) &&
            !(css.overflowX==='visible' && el.scrollWidth>el.clientWidth))return;
        if(el!==document.scrollingElement && /^(auto|scroll)$/.test(css.overflowY)){
          scroller={el,offset:el.scrollTop};
        }
      }
      const childCover=cover || coverLevel(el,css);
      for(const n of renderedChildren(el,shadow)){
        if(n.nodeType===1) visit(n,left,top,right,bottom,fixed,flow,scroller,motion,childCover);
        else if(visible && !childCover && n.nodeType===3 && n.length){
          let cursor=0;
          function piece(end){
            if(end<=cursor)return;
            // Measure whitespace too, including nodes between inline tags.
            const runs=/[^\s\u200b]+|[\s\u200b]+/gu;
            runs.lastIndex=cursor;
            let match;
            while(next.length<3500 && (match=runs.exec(n.data)) && match.index<end){
              range.setStart(n,match.index);
              range.setEnd(n,Math.min(end,runs.lastIndex));
              const space=/^[\s\u200b]/u.test(match[0]);
              let fragment=0;
              for(const line of range.getClientRects())add(line,n,false,space,fragment++);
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
    visit(html,0,0,W,H,false);
    const stationary=[];
    for(const p of next){
      if(p.motion)p.motion.parts.push(p);
      else stationary.push(p);
    }
    const shootable=p=>!p.space && !isControlText(p);
    for(const m of movers){
      m.lines=joinTextLines(m.parts);
      m.letters=m.parts.filter(shootable);
      m.parts=new Set([...m.lines,...m.letters]);
      for(const p of m.parts){
        p.localLeft=p.a-m.left;
        p.localRight=p.b-m.left;
      }
    }
    glyphs=staticGlyphs=stationary.filter(shootable);
    platforms=staticPlatforms=joinTextLines(stationary);
    updateMotion(true);
    if(ground && !loads.includes(ground)){
      // A rescan can happen mid-stride, while neither side is under our centre.
      const crossing=!overlaps(ground);
      const scroll=!ground.motion && ground.scroller;
      const feet=scroll ? y+scroll.offset-scroll.el.scrollTop : y;
      // A banner collapsing above a title moves the whole row. Match its
      // original text fragment first, even if another row took its place.
      const moved=ground.node?.nodeType===3 && platforms.find(p=>p.node===ground.node &&
        p.start===ground.start && p.fragment===ground.fragment && p.h>=33 && overlaps(p));
      ground=moved || platforms.find(p=>(p.node===ground.node || (!p.icon&&!ground.icon&&p.flow===ground.flow)) &&
        p.h>=33 && Math.abs(p.h-feet)<3 && (overlaps(p) || (crossing && p.node===ground.node && p.a===ground.a && p.b===ground.b))) || null;
    }
    if(ground)y=ground.h;
    // Bugs need stable feeding sites while they chew.
    syncBug(stationary);
  }
  const gravity=1600;
  const strideWidth=20, edgeGrace=.09;
  const jumpHeight=72;
  let knockback=0;
  let jumpStart=null,dragHintDone=false;
  const misses=[];
  function resetJumps(){
    jumpStart=null;
    misses.length=0;
  }
  function checkLanding(){
    // Count a double jump only once, when the player returns to the same area.
    const start=jumpStart;
    jumpStart=null;
    const nearby=p=>Math.abs(p.y-y)<8 && Math.abs(p.x-x)<=96;
    if(!start || !nearby(start)){misses.length=0;return}
    misses.push(start);
    if(misses.length>4)misses.shift();
    if(misses.length<4 || age-misses[0].at>8 || !misses.every(nearby) || quip)return;
    if(!platforms.some(p=>p.h>=33 && p.h<=y-8 && p.b>15 && p.a<=W-15))return;
    quip={text:dragHintText,at:age};
    dragHintDone=true;
    resetJumps();
  }
  const overlaps=p=>x>=p.a && x<p.b;
  // Keep walking over a short break in the same row. The gap stays open
  // for jumps, deliberate drops and landings from above.
  function walkAcross(from){
    if(from.icon || loads.includes(from) || !vx)return null;
    const right=x>=from.b;
    const next=platforms.find(p=>!p.icon && p.h>=33 && Math.abs(p.h-from.h)<3 &&
      (right ? p.b>x && p.a<=from.b+strideWidth : p.a<=x && p.b>=from.a-strideWidth));
    if(!next)return null;
    return overlaps(next) ? next : from;
  }
  function spawn(avoid=[]){
    resetJumps();
    const score=p=>Math.abs(p.h-H*.56)+Math.abs((p.a+p.b)/2-W*.42)*.35+Math.max(0,22-(p.b-p.a));
    // If a bug occupies the middle, try the far end of the same line.
    function startX(p){
      const mid=Math.max(15,Math.min(W-15,(p.a+p.b)/2));
      if(!avoid.length)return mid;
      const safe=cx=>avoid.every(b=>Math.hypot(cx-b.x,p.h-16-b.y)>45 &&
        !(b.kind==='bombardier' && Math.abs(p.h-b.y-foot)<18 &&
          (cx-b.x)*b.facing>0 && Math.abs(cx-b.x)<=sight));
      if(safe(mid))return mid;
      const left=Math.max(15,p.a+8),right=Math.min(W-15,p.b-8);
      if(left>right)return null;
      const far=mid>avoid[0].x?right:left;
      if(safe(far))return far;
      const other=far===right?left:right;
      if(safe(other))return other;
      for(let cx=left+24;cx<right;cx+=24)if(safe(cx))return cx;
      return null;
    }
    const candidates=platforms.filter(p=>p.h>=33 && p.b>15 && p.a<=W-15 && startX(p)!==null);
    const marked=candidates.filter(p=>p.node?.parentElement?.hasAttribute("data-pagehop-start"));
    ground=marked.sort((a,b)=>(b.b-b.a)-(a.b-a.a))[0] || candidates.sort((a,b)=>score(a)-score(b))[0] || null;
    x=ground?startX(ground):W/2;
    y=ground?ground.h:Math.max(33,H*.25);
    if(!ground && avoid.some(b=>Math.abs(x-b.x)<45)){
      x=[W*.25,W*.75,15,W-15].find(cx=>avoid.every(b=>Math.abs(cx-b.x)>=45))??x;
    }
    airJumpReady=true;vx=vy=drop=buffer=knockback=0;flash=ground ? .25 : 0;
  }
  const quotesByLanguage={en:[
    'Just one more jump, right?',
    'Another bug caught!',
    'Nice catch!',
    'That bug took a tumble.',
    'This one’s for taking the leap.',
    'Be a bird until you land.',
    'Some paths only show up midair.',
    'Hesitating? Just charging my jump.',
    'For a split second, you beat gravity.',
    'Stairs are slow. I’ll fly.',
    'Feet up, heart light.',
    'Who says you have to look down for luck?',
    'I’ll brag about that jump all day.',
    'No breeze? We’ll make our own.',
    'No more snacking on my words.',
    'Ding! Five stars from life.',
    'Mid-flip, you know which side you want.',
    'Look at those tiny feet!',
    'Did that bug just wink?',
    'So that’s what joy sounds like.',
    'A few more and we can buy a sunset.',
    'Just enough to buy a little “wow!”',
    'You reached out. Luck found you.',
    'A pocket of light. A song in the dark.',
    'There’s no perfect place to land.',
    'Some detours lead straight to a view.',
    'Wrong stop. Best noodles ever.',
    'Flowers bloom off the map, too.',
    'Change course. The views still count.',
    'Took a detour and found you.',
    'Life lets you skip a question.',
    'Go slowly. Get to know the trees.',
    'Lost? Follow the smell of fresh bread.',
    'We’ll name the next stop on arrival.',
    'Yesterday’s pit? Today you cleared it.',
    'You fell a lot learning to walk, too.',
    'One more try. It’ll come back to you.',
    'Quiet seeds are busy growing roots.',
    'Once out of reach. Now in your pocket.',
    'Keep that clumsy first try.',
    'Can’t see the peak? Take one step.',
    'Sometimes courage is one tap of Space.',
    'One more trick than yesterday.',
    'Like finding cash in an old coat.',
    'One adventure before the kettle boils.',
    'An evening breeze ends the story.',
    'Good days show up in old slippers.',
    'Enjoy soup and joy while they’re hot.',
    'Does that cloud look like a fried egg?',
    'Peel an orange. Winter smells sweeter.',
    'Even a puddle holds the sky.',
    'Streetlights on. City in dark mode.',
    'There’s a second worth a screenshot.',
    'Take the window seat through life.',
    'Fun is worth the trouble.',
    'Keep one gloriously useless hobby.',
    'I wanted to grow up. Now I want a swing.',
    'Grown-ups can pick easy mode.',
    'A side quest can become the main story.',
    'Tiny wishes deserve candles, too.',
    'You get to pick today’s highlight.',
    'You can head out without a destination.',
    'There’s that playful spark.',
    'There’s gold between the lines.',
    'You’re my favorite part of this page.',
    'Sometimes life needs a line break.',
    'Press a flower before turning the page.',
    'This line deserves bold type.',
    'Some joys won’t show up in search.',
    'A period on tiptoe is an exclamation!',
    'This little side story stays.',
    'Finish writing that dream tomorrow.',
    'Tiny me. Huge font for your praise!',
    'You steer. I’ll cheer.',
    'Bet you smiled. Just a hunch.',
    'I saw it do a half flip!',
    'If I had a tail, it’d be wagging.',
    'Applause from my side of the screen!',
    'You press space. I get wings.',
    'One step for you, a long hike for me.',
    'Count me in on your next wish.',
    'There. This second is ours.'
  ],zh:[
    '这只小虫，没跑掉。',
    '落地之前，先当一回鸟。',
    '有些路，跳起来才看得见。',
    '犹豫了半天，也算蓄力。',
    '刚才那一下，赢了地心引力。',
    '楼梯太慢，我走空中。',
    '脚一离地，心就轻了。',
    '捉虫也能靠弹跳！',
    '这一跳，够我吹一整天。',
    '风没来，咱自己带风。',
    '别偷吃我的字啦！',
    '叮！生活给了个好评。',
    '快看，它翻了个跟头。',
    '四脚朝天，落地再见。',
    '刚才那只虫，是不是眨眼了？',
    '今天的快乐有了音效。',
    '攒够一把，去买场日落。',
    '这点小钱，够买一声哇！',
    '你一伸手，运气就有了地址。',
    '兜里有光，走夜路也敢哼歌。',
    '人生没有标准落点。',
    '有些弯路，直通好风景。',
    '下错站，吃到了最好吃的面。',
    '地图没画的地方，也开花。',
    '方向可以改，风景照样算。',
    '绕了点路，刚好遇见你。',
    '人生这张卷子，允许跳题。',
    '走得慢，才认得路边的树。',
    '迷路时，跟着面包香走。',
    '下一站，到了再取名。',
    '昨天栽的坑，今天跳过去了。',
    '学走路时，你也摔过好多回。',
    '再试一次，手感就回来了。',
    '种子没动静时，正在长根。',
    '从前够不着的，刚刚够到了。',
    '第一次的笨拙，值得收藏。',
    '看不见山顶，就先上一级。',
    '有时，勇气只够按一下空格。',
    '今天比昨天，多会了一招。',
    '这感觉，像在旧大衣里摸到钱。',
    '等水烧开，也够冒一次险。',
    '晚风一吹，今天就有了结尾。',
    '好日子也会穿着旧拖鞋来。',
    '饭要趁热，开心也是。',
    '窗外那朵云，像不像煎蛋？',
    '橘子剥开，冬天就香了。',
    '下雨天，水坑里也有天空。',
    '路灯亮了，城市切到夜间模式。',
    '今天也有值得截屏的一秒。',
    '这趟人间，记得靠窗坐。',
    '有趣的事，值得白忙一场。',
    '愿你有个毫无用处的爱好。',
    '小时候想快点长大，现在想荡秋千。',
    '做大人，偶尔也能选简单模式。',
    '人生支线，也能玩成主线。',
    '心愿再小，也配吹蜡烛。',
    '今天由你决定哪一刻算精彩。',
    '没想好去哪儿，也能先出门。',
    '你看，玩心还在。',
    '字里行间，真有黄金。',
    '这一页，我最喜欢你这段。',
    '人生偶尔需要另起一行。',
    '翻篇之前，先夹朵花。',
    '今天这行，值得加粗。',
    '有些快乐，搜索不到。',
    '句号踮起脚，就成了感叹号！',
    '这段小插曲，舍不得删。',
    '没写完的梦，明天接着写。',
    '别看我小，夸你得用大字号。',
    '你管方向，我管欢呼。',
    '你刚才笑了吧？我猜的。',
    '小虫归你，影子借我追。',
    '要是有尾巴，我早摇起来了。',
    '我在屏幕这头给你鼓掌。',
    '你一按空格，我就有了翅膀。',
    '你的一小步，够我走三天。',
    '下次许愿，记得带上我。',
    '好啦，这一秒是咱俩的。'
  ]};
  let quotes,dragHintText,restoreHintText;
  const recent=[];
  let quip=null;
  function celebrate(){
    resetJumps();
    const pool=quotes.filter(line=>!recent.includes(line));
    const text=pool[Math.floor(Math.random()*pool.length)];
    recent.push(text);
    if(recent.length>16)recent.shift();
    quip={text,at:age};
  }
  const quipHeight=26, quipDuration=3;
  function quipTop(){
    const above=y-32-7-quipHeight;
    return above>=4 ? above : y+7;
  }
  function paintQuip(){
    if(restoreHint){
      if(card.hidden)paintBubble(restoreHintText);
      return;
    }
    if(!quip)return;
    // Keep the speech bubble clear of the tumble, especially after an upward hit.
    if(knockouts.length){quip.at=age;return}
    const t=age-quip.at;
    if(t>=quipDuration){quip=null;return}
    paintBubble(quip.text,Math.min(1,t/0.16,(quipDuration-t)/0.48));
  }
  function paintBubble(text,opacity=1){
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.font='400 12px system-ui,sans-serif';
    const w=Math.min(Math.max(32,W-12),Math.ceil(ctx.measureText(text).width)+18);
    const left=Math.max(6,Math.min(W-w-6,x-w/2));
    const top=quipTop();
    ctx.fillStyle='rgba(251,250,246,.97)';
    ctx.strokeStyle='rgba(50,60,72,.12)';
    ctx.lineWidth=1;
    ctx.beginPath();ctx.roundRect(Math.round(left)+.5,Math.round(top)+.5,w,quipHeight,8);ctx.fill();ctx.stroke();
    ctx.fillStyle='#344150';ctx.textAlign='left';ctx.textBaseline='middle';ctx.direction='ltr';
    ctx.fillText(text,left+9,top+quipHeight/2,w-18);
    ctx.restore();
  }
  const actions={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',ArrowDown:'down',KeyS:'down',AltLeft:'shoot',AltRight:'shoot',KeyP:'platform',KeyR:'reset',Escape:'exit'};
  const idleDelayMs=5*60*1000;
  let lastInputAt=performance.now(),restoreHint=false;
  function shooting(){
    return keys.has('AltLeft')||keys.has('AltRight');
  }
  function editing(target){
    return target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
  }
  function input(e){
    const action=actions[e.code];
    const down=e.type==='keydown';
    const revive=dead&&down&&(e.code==='Enter'||e.code==='NumpadEnter');
    if(!action&&!revive)return;
    const target=e.composedPath()[0];
    if(down&&(e.metaKey||e.ctrlKey||e.isComposing||e.key==='AltGraph'))return;
    if(down&&action!=='exit'&&editing(target))return;
    if(revive){
      // Preserve native Enter behavior on focused links, buttons and other controls.
      if(e.shiftKey||e.altKey||e.repeat)return;
      if(target!==canvas&&target!==document.body&&target!==document.documentElement)return;
      e.preventDefault();e.stopImmediatePropagation();
      restart();
      return;
    }
    if(!card.hidden){
      if(down&&action==='exit'){
        e.preventDefault();e.stopImmediatePropagation();closeButton.onclick();
        return;
      }
      if(down&&e.code.startsWith('Arrow')&&!e.altKey&&!e.shiftKey){
        // Resume first, then process this same keydown as a game action.
        closeButton.onclick();
      }else{
        const cap=keycaps.get(e.code);
        if(cap)cap.classList.toggle('down',down);
        return;
      }
    }
    if(dead && action!=='reset' && action!=='exit')return;
    if(!down){
      if(!keys.delete(e.code))return;
    }else{
      // Option sets altKey on its own keydown and on movement keys during rapid fire.
      if(e.altKey && action!=='shoot' && !(shooting() && ['left','right','jump','down'].includes(action)))return;
      keys.add(e.code);
      if(action==='left'||action==='right')restoreHint=false;
      if(!e.repeat){
        if(action==='exit')stop();
        if(action==='jump')buffer=.13;
        if(action==='down'&&ground){ground=null;grace=0;drop=.07;vy=105}
        if(action==='platform'){show=!show}
        if(action==='shoot')fire();
        if(action==='reset')restart();
      }
    }
    lastInputAt=performance.now();
    e.preventDefault();e.stopImmediatePropagation();
  }
  function step(dt){
    age+=dt;drop-=dt;flash-=dt;buffer-=dt;
    const move=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    if(move)dir=move;
    // Preserve the first part of a blast even if the player holds forward.
    if(knockback>0)knockback=Math.max(0,knockback-dt);
    else vx+=Math.max(-2100*dt,Math.min(2100*dt,move*255-vx));
    x=Math.max(15,Math.min(W-15,x+vx*dt));
    if(ground&&!overlaps(ground)){
      const support=walkAcross(ground);
      if(support)y=support.h;
      else grace=edgeGrace;
      ground=support;
    }
    grace=ground ? edgeGrace : grace-dt;
    if(buffer>0 && (grace>0 || airJumpReady)){
      // A subpixel allowance covers the time step straddling the apex.
      vy=-Math.sqrt(2*gravity*(jumpHeight+.08));
      if(grace<=0){
        airJumpReady=false;
        flash=.14;
      }else if(!dragHintDone)jumpStart={x,y,at:age};
      ground=null;
      buffer=grace=drop=0;
    }
    if(ground)return;
    const old=y,initial=vy;
    // Ease into gravity only after walking off an edge. Jumping and
    // pressing Down clear grace, so their trajectories stay unchanged.
    const acceleration=gravity*(1-Math.max(0,grace)/edgeGrace);
    vy=Math.min(950,vy+acceleration*dt);
    y+=(initial+vy)*.5*dt;
    if(y<33){y=33;vy=Math.max(0,vy)}
    if(vy>=0 && drop<=0){
      const crossed=p=>p.h>=old-.01 && p.h<=y && p.h>=33 && overlaps(p);
      let hit=platforms.find(crossed);
      for(const p of loads)if(crossed(p) && (!hit || p.h<=hit.h))hit=p;
      if(hit)land(hit);
    }
    if(y>=H)drown();
  }
  function land(p){
    ground=p;airJumpReady=true;y=p.h;vy=0;flash=.14;
    if(!dragHintDone)checkLanding();
  }
  let dead=false,reviveAt=0;
  const reviveDelayMs=10000;
  function drown(){
    quip=null;
    impacts.length=0;
    for(const bug of bugs)if(bug.alert){
      if(bug.target)bug.facing=bug.alert.side;
      bug.alert=null;
    }
    dead=true;ground=null;
    keys.clear();shots.length=needles.length=0;
    splash(x,vx);
    reviveAt=performance.now()+reviveDelayMs;
    recoveryBorder.style.strokeDashoffset=0;
    recovery.hidden=false;
    positionRecovery();
  }
  const splashes=[],splashDuration=.9,waterGravity=1100;
  function splash(cx,drift=0){
    const drops=[];
    for(let i=0;i<46;i++){
      const side=i%2?1:-1;
      const speed=Math.random();
      drops.push({x:cx+side*Math.random()*10,
        dx:side*(22+speed*170)+drift*.2,dy:-145-Math.random()*295+speed*75,
        size:3+Math.floor(Math.random()*4),color:['#1076cd','#00b9ef','#58e6ff','#c0faff'][i%4]});
    }
    splashes.push({x:cx,at:age,drops});
  }
  function paintWater({x,at,drops}){
    const t=age-at;
    ctx.globalAlpha=Math.min(1,(splashDuration-t)*3);
    // Two spreading wave crests with a bright pixel foam edge.
    const scale=Math.sin(Math.min(1,t*7)*Math.PI/2)*(1-t);
    for(let i=0;i<160*t+40;i+=4){
      const crest=Math.exp(-Math.pow((i-160*t)/20,2));
      const jet=Math.exp(-Math.pow((i-58*t)/15,2));
      const h=Math.round((16*crest+58*jet+3)*scale/3)*3;
      if(!h)continue;
      for(const side of [-1,1]){
        const a=Math.round(x)+(side<0?-i-4:i);
        ctx.fillStyle='#127acb';ctx.fillRect(a,H-h,4,h);
        ctx.fillStyle='#15cafa';ctx.fillRect(a,H-h,4,Math.ceil(h*.55));
        ctx.fillStyle='#a1faff';ctx.fillRect(a,H-h,4,3);
      }
    }
    for(const d of drops){
      const dy=(d.dy+.5*waterGravity*t)*t;
      if(dy>0)continue;
      ctx.fillStyle=d.color;
      ctx.fillRect(Math.round(d.x+d.dx*t),Math.round(H+dy),d.size,d.size+Math.round(Math.abs(d.dy+waterGravity*t)*.008));
    }
    ctx.globalAlpha=1;
  }
  function makeHandle(width,height){
    const el=document.createElement('div');
    el.style.cssText='position:absolute;top:0;left:0;pointer-events:auto;touch-action:none;user-select:none;cursor:grab';
    el.style.width=width+'px';el.style.height=height+'px';
    el.hidden=true;
    root.append(el);
    return el;
  }
  const handle=makeHandle(40,36);
  const locale=window.__pageHopLocale;
  const translations=[];
  function translate(el,[en,zh],attr){
    translations.push(lang=>{
      const text=lang==='en'?en:zh;
      if(attr)el.setAttribute(attr,text);
      else el.textContent=text;
    });
  }
  function tooltip(el,labels){
    translate(el,labels,'title');
    translate(el,labels,'aria-label');
  }
  function externalLink(id,url,label){
    const link=document.createElement('a');
    link.id=id;
    link.href=url;
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.draggable=false;
    if(label)tooltip(link,label);
    return link;
  }
  const homepage='https://ritajie.github.io/PageHop/';
  const home=externalLink('home',homepage);
  const waterHome=externalLink('water-home',homepage);
  waterHome.hidden=true;
  function renderHome(lang){
    const hint=lang==='en'?'Update available':'有新版本';
    const title=lang==='en'?'Home':'首页';
    home.title=waterHome.hidden?title:'';
    home.setAttribute('aria-label',waterHome.hidden?title:title+' · '+hint);
    waterHome.setAttribute('aria-label',title+' · '+hint);
    for(const link of [home,waterHome])link.setAttribute('data-tip',hint);
  }
  translations.push(renderHome);
  function setUpdate(available,fragment=''){
    home.href=waterHome.href=homepage+fragment;
    home.classList.toggle('new',available);
    waterHome.hidden=!available;
    renderHome(card.lang==='en'?'en':'zh');
    if(dead)positionRecovery();
  }
  const repo=externalLink('repo','https://github.com/ritajie/PageHop',['View PageHop on GitHub','在 GitHub 查看路小跳']);
  const svgNS='http://www.w3.org/2000/svg';
  function symbol(d,size=16){
    const svg=document.createElementNS(svgNS,'svg');
    svg.setAttribute('viewBox','0 0 '+size+' '+size);
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svgNS,'path');
    path.setAttribute('d',d);
    svg.append(path);
    return svg;
  }
  repo.append(symbol('M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.385-1.335-1.754-1.335-1.754-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',24));
  for(const link of [home,waterHome])link.append(symbol('M2.5 10.5l8-7a2.3 2.3 0 0 1 3 0l8 7M5 9v11a1 1 0 0 0 1 1h4v-7h4v7h4a1 1 0 0 0 1-1V9',24));
  const globe=document.createElement('button');
  globe.type='button';
  globe.id='globe';
  globe.setAttribute('aria-controls','languages');
  tooltip(globe,['Language','切换语言']);
  globe.append(symbol('M2.4 12a9.6 9.6 0 1 0 19.2 0 9.6 9.6 0 1 0-19.2 0H21.6M7.9 12a4.1 9.6 0 1 0 8.2 0 4.1 9.6 0 1 0-8.2 0',24));
  const languageMenu=document.createElement('div');
  languageMenu.id='languages';
  function showLanguages(open){
    languageMenu.hidden=!open;
    globe.setAttribute('aria-expanded',String(open));
  }
  showLanguages(false);
  globe.onclick=()=>showLanguages(languageMenu.hidden);
  const closeButton=document.createElement('button');
  closeButton.id='dismiss';
  closeButton.type='button';
  tooltip(closeButton,['Resume game','继续游戏']);
  closeButton.append(symbol('M6 6l12 12M18 6 6 18',24));

  const cardHeader=document.createElement('header');
  const title=document.createElement('strong');
  // Render the toolbar icon locally, including on pages that block image URLs.
  const logo=document.createElement('canvas');
  logo.width=logo.height=16;
  logo.setAttribute('aria-hidden','true');
  const pixels=logo.getContext('2d');
  [
    '.....kkkk.......','....klllok......','...kkkkkkkkkk...','..kloooooooook..',
    '.kloooooooooook.','kloookkkkkkkkkkk','klookwwwwwwwwwwk','koookwwwkkwwkkwk',
    'koookwwwkkwwkkwk','ksookbbbkkbbkkbk','.ksookkkkkkkkkk.','..kkkkkbbbbkk...',
    '..kookkkkkkok...','..ksoklllookwk..','...kkksssokkk...','.....kkkkkk.....'
  ].forEach((row,j)=>[...row].forEach((c,i)=>{
    if(colors[c]){pixels.fillStyle=colors[c];pixels.fillRect(i,j,1,1)}
  }));
  const brand=document.createElement('span');
  translate(brand,['PageHop','路小跳']);
  title.append(logo,brand);
  cardHeader.append(title,home);
  if(locale){
    cardHeader.append(globe,languageMenu);
    for(const [lang,name] of [['zh','简体中文'],['en','English']]){
      const button=document.createElement('button');
      button.type='button';
      button.lang=lang;
      button.append(name,symbol('M4 12l5 5L20 6',24));
      translations.push(current=>button.setAttribute('aria-pressed',String(current===lang)));
      button.onclick=e=>{
        locale.choose(lang,e);
        showLanguages(false);
        globe.focus({preventScroll:true});
      };
      languageMenu.append(button);
    }
  }
  cardHeader.append(repo,closeButton);

  const pad=document.createElement('div');
  pad.id='pad';
  const keycaps=new Map();
  function clearKeycaps(){
    for(const cap of keycaps.values())cap.classList.remove('down');
  }
  function arrow(code,label,action,angle,tip){
    const cap=document.createElement('kbd');
    translate(cap,label,'aria-label');
    if(tip)translate(cap,tip,'title');
    const icon=symbol('M12 20V4m-7 7 7-7 7 7',24);
    icon.style.transform='rotate('+angle+'deg)';
    const text=document.createElement('span');
    translate(text,action);
    cap.append(icon,text);
    keycaps.set(code,cap);
    pad.append(cap);
  }
  arrow('ArrowUp',['Up arrow','上方向键'],['Jump','跳跃'],0,['Press again in midair to double jump','空中再按一次可二段跳']);
  arrow('ArrowLeft',['Left arrow','左方向键'],['Left','左移'],270);
  arrow('ArrowDown',['Down arrow','下方向键'],['Drop','跳下'],180,['Drop through the platform','跳到下方的平台']);
  arrow('ArrowRight',['Right arrow','右方向键'],['Right','右移'],90);

  const guide=document.createElement('dl');
  translate(guide,['Controls','操作指南'],'aria-label');
  function addControl(label,hint,code,key,icon){
    const row=document.createElement('div');
    const text=document.createElement('dt'),note=document.createElement('small');
    const action=document.createElement('span');
    translate(action,label);
    translate(note,hint);
    text.append(action,note);
    const buttons=document.createElement('dd'),cap=document.createElement('kbd');
    if(icon)cap.append(icon);
    cap.append(key);
    keycaps.set(code,cap);
    buttons.append(cap);
    row.append(text,buttons);
    guide.append(row);
    return cap;
  }
  const option=addControl(['Shoot','发射'],['Hold for rapid fire','按住连发'],'AltLeft','Option',symbol('M2 5h5l10 14h5M15 5h7',24));
  translate(option,['Option or Alt','Option 或 Alt'],'title');
  keycaps.set('AltRight',option);
  addControl(['Restart','重开'],['Revive if you fall in water','落水后复活'],'KeyR','R');
  addControl(['Close menu','收起弹窗'],['Press again to quit','再按退出'],'Escape','Esc');

  const card=document.createElement('section');
  card.id='hop';
  card.hidden=true;
  translate(card,['PageHop game controls','路小跳游戏控制'],'aria-label');
  const cardSheet=new CSSStyleSheet();
  cardSheet.replaceSync(`
    #hop,#hop *,#recovery,#recovery *{box-sizing:border-box}
    #hop,#recovery{position:absolute;pointer-events:auto;direction:ltr}
    #hop{width:268px;padding:12px 16px 16px;z-index:2;
      max-width:calc(100% - 16px);max-height:calc(100% - 16px);
      background:#fffefa;color:#19283b;border-radius:20px;
      box-shadow:0 16px 36px -12px #283f5b33,0 3px 7px #19364f0a;
      border:1px solid #19283b26;text-align:left;
      font:550 13px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}
    #hop::after{content:"";position:absolute;left:var(--tip-x);top:var(--tip-y);width:14px;height:14px;
      background:inherit;border:inherit;border-top:0;border-left:0;transform:translate(-50%,-50%) rotate(var(--tip-angle))}
    @media(max-height:380px),(max-width:284px){
      #hop{overflow:auto}
      #hop::after{display:none}
    }
    #recovery:not([hidden]){display:flex;gap:2px;width:max-content;height:36px;padding:4px;
      bottom:14px;z-index:1;animation:surface .6s ease-out;background:white;border-radius:999px;
      box-shadow:0 2px 5px #1724380c,0 6px 16px #1724380e}
    @keyframes surface{0%,65%{visibility:hidden;opacity:0}100%{visibility:visible;opacity:1}}
    #recovery>svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;
      fill:none;stroke:#19bda5;stroke-width:2;stroke-linecap:round;stroke-dasharray:100 100}
    #recovery button{display:flex;align-items:center;justify-content:center;gap:5px;height:28px;
      border-radius:999px;font:600 12px/1 system-ui,"PingFang SC","Microsoft YaHei",sans-serif}
    #recovery button:active{transform:scale(.96)}
    #continue{width:62px;background:#3ddbc1;color:#172438}
    #continue svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2.4;
      stroke-linecap:round;stroke-linejoin:round}
    #continue:hover{filter:brightness(.94)}
    #quit{width:56px;background:transparent;color:#485567}
    #quit:hover{background:#f1f3f6;color:#172438}
    #quit::before{content:"";width:7px;height:7px;border-radius:1.5px;background:currentColor}
    button,header a{padding:0;border:0;cursor:pointer;font:inherit;color:inherit;background:none}
    button:focus-visible,header a:focus-visible{outline:2px solid #1486e5;outline-offset:2px}
    header,strong,#stop,dl div,dt,kbd,#languages button{display:flex;align-items:center}
    header{position:relative;margin-right:-6px;height:30px;color:#596674}
    strong{gap:6px;font-size:16px;font-weight:750;margin-right:auto;color:#19283b;letter-spacing:-.02em}
    strong canvas{width:24px;height:24px;image-rendering:pixelated}
    header>a,header>button{display:grid;place-items:center;width:29px;height:29px;border-radius:7px}
    #hop svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
    #home,#water-home{position:relative}
    #water-home:not([hidden]){display:grid;place-items:center;width:30px;height:28px;margin-left:6px;
      color:#485567;border-radius:99px;background:linear-gradient(#d9dfe3,#d9dfe3) left center/1px 13px no-repeat}
    #water-home:hover{background-color:#f1f3f6}
    #water-home:focus-visible{outline:2px solid #1486e5}
    #water-home svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    #home.new::after,#water-home::after{content:"";position:absolute;right:2px;top:2px;width:7px;height:7px;
      background:#ee3748;border-radius:50%;box-shadow:0 0 0 1.5px white}
    :is(#home.new,#water-home):is(:hover,:focus-visible)::before{content:attr(data-tip);position:absolute;
      z-index:2;white-space:nowrap;bottom:calc(100% + 12px);padding:7px 10px;border-radius:8px;
      font:550 12px/1.3 system-ui,sans-serif;background:#19283b;color:white;pointer-events:none}
    #water-home::before{right:0}
    #home.new.below:is(:hover,:focus-visible)::before{top:calc(100% + 6px);bottom:auto}
    #repo svg{fill:currentColor;stroke:none}
    #dismiss{margin-left:6px;position:relative}
    #dismiss::before{content:"";width:1px;height:14px;background:#e1e3e5;position:absolute;left:-4px}
    #dismiss svg{width:19px;height:19px;stroke-width:2.1}
    header :is(a,button):hover,#globe[aria-expanded=true]{background:#19283b0b}
    #languages{position:absolute;top:calc(100% + 5px);right:30px;z-index:1;min-width:126px;padding:4px;
      border-radius:11px;background:#fffefa;color:#19283b;border:1px solid #e1e3e5;box-shadow:0 8px 22px #0d182938,0 2px 4px #0d18290a}
    #languages button{width:100%;justify-content:space-between;padding:6px 9px;border-radius:7px}
    #languages button[aria-pressed=false] svg{visibility:hidden}
    #languages svg{width:15px;stroke-width:2.5}
    #pad{display:grid;grid-template-columns:repeat(3,38px);gap:7px 6px;place-content:center;
      height:137px;margin-top:8px;border-block:1px solid #e1e3e5}
    kbd{position:relative;justify-content:center;gap:4px;min-width:29px;height:23px;padding:0 7px;
      border-radius:6px;font:650 12px/1 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;
      background:white;border:1px solid #cdd2d6;box-shadow:0 2px 0 #d7dce0;user-select:none}
    #hop kbd svg{width:14px;height:14px;stroke-width:2.1}
    #pad kbd{height:31px;padding:0;border-radius:8px;box-shadow:0 3px 0 #d7dce0}
    #pad kbd svg{width:19px;height:19px;stroke-width:2.5}
    #pad span{position:absolute;white-space:nowrap;font-weight:550;color:#596674;line-height:16px}
    #pad kbd:first-child{grid-column:2}
    #pad kbd:nth-child(2){grid-column:1}
    #pad kbd:first-child span{bottom:calc(100% + 6px)}
    #pad kbd:nth-child(2) span{right:calc(100% + 9px)}
    #pad kbd:nth-child(3) span{top:calc(100% + 8px)}
    #pad kbd:last-child span{left:calc(100% + 9px)}
    #hop kbd:is(.down,:active){transform:translateY(2px);box-shadow:none;background:#ffdea8;border-color:currentColor}
    dl{display:grid;margin:12px 0 16px;gap:9px}
    dl div{justify-content:space-between;gap:4px}
    dt{align-items:baseline;gap:8px}
    small{font-size:11px;color:#596674;font-weight:450}
    dd{margin:0}
    #stop{justify-content:center;gap:8px;width:100%;height:37px;background:#19283b;color:white;
      font-size:14px;font-weight:650;border-radius:10px}
    #stop::before{content:"";width:10px;height:10px;border-radius:2px;background:currentColor}
    #stop:hover{filter:brightness(1.18)}
    #stop:active{transform:translateY(2px)}
  `);
  root.adoptedStyleSheets=[cardSheet];
  root.append(card);
  const stopButton=document.createElement('button');
  stopButton.id='stop';
  stopButton.type='button';
  translate(stopButton,['Stop game','停止游戏']);
  stopButton.onclick=stop;
  const recovery=document.createElement('div');
  recovery.id='recovery';
  recovery.hidden=true;
  const outline=document.createElementNS(svgNS,'svg');
  outline.setAttribute('aria-hidden','true');
  const recoveryBorder=document.createElementNS(svgNS,'path');
  recoveryBorder.setAttribute('pathLength','100');
  outline.append(recoveryBorder);
  const resumeButton=document.createElement('button'),quitButton=document.createElement('button');
  resumeButton.type=quitButton.type='button';
  resumeButton.id='continue';
  resumeButton.setAttribute('aria-keyshortcuts','Enter R');
  quitButton.id='quit';
  const resumeLabel=document.createElement('span');
  translate(resumeLabel,['Revive','复活']);
  translate(quitButton,['Stop','停止']);
  resumeButton.append(symbol('M17 2.8V8h-5.2M16.7 7.8A7 7 0 1 0 16.6 13',20),resumeLabel);
  resumeButton.onclick=()=>restart();
  quitButton.onclick=stop;
  recovery.append(outline,resumeButton,quitButton,waterHome);
  root.append(recovery);
  function positionRecovery(){
    const w=recovery.offsetWidth;
    outline.setAttribute('viewBox','0 0 '+w+' 36');
    recoveryBorder.setAttribute('d','M'+w/2+' 1H'+(w-18)+'a17 17 0 0 1 0 34H18a17 17 0 0 1 0-34Z');
    recovery.style.left=Math.max(8,Math.min(W-w-8,x-w/2))+'px';
  }
  closeButton.onclick=()=>{
    showLanguages(false);
    card.hidden=true;
    canvas.focus({preventScroll:true});
  };
  card.append(cardHeader,pad,guide,stopButton);
  let cardAnchor=handle;
  function renderLanguage(lang){
    if(quotes!==quotesByLanguage[lang]){
      quotes=quotesByLanguage[lang];
      dragHintText=lang==='en'?'Try dragging me up with your mouse':'试试用鼠标把我拽上去';
      restoreHintText=lang==='en'?'Those hungry bugs! Want the words back? You can restart with R.':'虫子们偷吃了好多字呀！想把字变回来，可以按 R 重开哦';
      recent.length=0;
      quip=null;
    }
    recovery.lang=card.lang=lang==='en'?'en':'zh-CN';
    for(const render of translations)render(lang);
    if(dead)positionRecovery();
    if(!card.hidden)positionCard();
  }
  if(locale){
    locale.subscribe(renderLanguage,controller.signal);
  }else{
    // An older worker may still inject only game.js and start.js until reload.
    const tag=(globalThis.browser ?? window.chrome)?.i18n?.getUILanguage?.() || window.navigator?.language;
    renderLanguage(/^en(?:[-_]|$)/i.test(tag)?'en':'zh');
  }
  function positionCard(){
    const bug=cardAnchor===handle?null:cardAnchor;
    const cx=bug?bug.x:x,cy=bug?bug.y:y-16;
    const w=card.offsetWidth,h=card.offsetHeight;
    const side=cx+30+w<=W-8?cx+30:cx-30-w>=8?cx-30-w:null;
    const above=cy-26-h>=8;
    const left=clamp(side??cx-w/2,8,W-w-8);
    const top=clamp(side!==null?cy-h/2:above?cy-26-h:cy+26,8,H-h-8);
    card.style.left=left+'px';
    card.style.top=top+'px';
    home.classList.toggle('below',top<36||W<=284||H<=380);
    // Keep the pointer aimed at the character even when the card hits a viewport edge.
    if(side!==null){
      card.style.setProperty('--tip-x',side>cx?'0':'100%');
      card.style.setProperty('--tip-y',clamp(cy-top,22,h-22)+'px');
      card.style.setProperty('--tip-angle',side>cx?'135deg':'-45deg');
    }else{
      card.style.setProperty('--tip-x',clamp(cx-left,22,w-22)+'px');
      card.style.setProperty('--tip-y',above?'100%':'0');
      card.style.setProperty('--tip-angle',above?'45deg':'225deg');
    }
  }
  function toggleCard(anchor){
    showLanguages(false);
    card.hidden=!card.hidden && cardAnchor===anchor;
    cardAnchor=anchor;
    if(card.hidden)return;
    canvas.focus({preventScroll:true});
    keys.clear();buffer=0;clearKeycaps();
    positionCard();
    if(restoreHint)draw();
  }
  on('pointerdown',e=>{
    if(card.hidden)return;
    const path=e.composedPath();
    if(!path.includes(globe)&&!path.includes(languageMenu))showLanguages(false);
    if(!path.some(el=>el===card||el===handle||bugs.some(b=>b.handle===el)))card.hidden=true;
  });
  on('focusin',e=>{
    if(languageMenu.hidden)return;
    const path=e.composedPath();
    if(!path.includes(globe)&&!path.includes(languageMenu))showLanguages(false);
  });
  let drag=null,press=null,heldBug=null;
  function moveDrag(e){
    if(press?.id===e.pointerId){
      if(Math.hypot(e.clientX-press.x,e.clientY-press.y)<5)return;
      // A click must never disturb a partially eaten character.
      const pointer=press;
      press=null;card.hidden=true;
      pointer.el.style.cursor='grabbing';
      if(pointer.bug){
        const bug=heldBug=pointer.bug;
        releaseBite(bug);
        dropLoad(bug);
        bug.held=pointer;
        if(bug.kind==='snail')bug.slide=0;
        bug.departure=null;
        bug.alert=bug.flight=bug.ledge=null;
        bug.falling=false;
      }else{
        drag=pointer;
        dragHintDone=true;
        resetJumps();
        if(quip?.text===dragHintText)quip=null;
        ground=null;keys.clear();airJumpReady=true;
        vx=vy=grace=drop=buffer=flash=knockback=0;
      }
    }
    if(heldBug?.held?.id===e.pointerId){
      const bug=heldBug;
      e.stopPropagation();
      const hold=bug.held;
      const next=clamp(e.clientX+hold.ox,15,W-15);
      hold.tilt=clamp((next-bug.x)*.025,-.32,.32);
      hold.movedAt=age;
      bug.x=next;
      bug.y=clamp(e.clientY+hold.oy,16,H-foot);
      hold.landing=bugLanding(bug);
      return;
    }
    if(!drag||e.pointerId!==drag.id)return;
    e.stopPropagation();
    const next=Math.max(15,Math.min(W-15,e.clientX+drag.ox));
    if(Math.abs(next-x)>1)dir=Math.sign(next-x);
    const oldX=x,oldY=y;
    x=next;
    y=Math.max(33,Math.min(H-1,e.clientY+drag.oy));
    for(let i=bugs.length-1;i>=0;i--)touchBug(bugs[i],oldX,oldY);
  }
  function release(e){
    const pointer=press||drag||heldBug?.held;
    if(!pointer || (e && e.pointerId!==pointer.id))return;
    lastInputAt=performance.now();
    const {el,id}=pointer,click=!!press;
    press=drag=null;
    if(el.hasPointerCapture(id))el.releasePointerCapture(id);
    el.style.cursor='grab';
    if(click)return;
    buffer=0;
    // A drop just inside a line should land on its top edge.
    if(dirty){sx=scrollX;sy=scrollY;scan()}
    else updateMotion();
    if(pointer.bug){
      const bug=pointer.bug;
      heldBug=bug.held=null;
      bug.scrollX=sx;bug.scrollY=sy;
      wander(bug);
      if(!isFlier(bug.kind)){
        bug.ledge=bugLanding(bug);
        if(bug.ledge)bug.y=bug.ledge.h-foot;
        else{fall(bug);bug.waitUntil=age}
      }
      return;
    }
    const ledge=loads.concat(platforms).filter(p=>p.h>=33&&overlaps(p)&&p.h<=y+4&&p.h>=y-18).sort((a,b)=>Math.abs(a.h-y)-Math.abs(b.h-y))[0];
    if(ledge)land(ledge);
  }
  bindHandle(handle);
  function bindHandle(el,bug=null){
    el.onpointerdown=e=>{
      if((!bug&&dead)||drag||press||heldBug||e.button!==0||!e.isPrimary)return;
      e.preventDefault();e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      press={el,bug,id:e.pointerId,x:e.clientX,y:e.clientY,
        ox:(bug?bug.x:x)-e.clientX,oy:(bug?bug.y:y)-e.clientY};
    };
    el.onpointermove=moveDrag;
    el.onpointerup=e=>{
      moveDrag(e);
      const click=press?.id===e.pointerId;
      release(e);
      if(click)toggleCard(bug||handle);
    };
    el.onpointercancel=el.onlostpointercapture=release;
    el.onclick=e=>{e.preventDefault();e.stopPropagation()};
  }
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
  const types=['worm','ant','snail','beetle','fly','bombardier','aphid','hornet','roach'];
  const isFlier=kind=>kind==='fly'||kind==='hornet';
  const needles=[], hornetRange=350, aimTime=.8, shotInterval=.4, burstSize=5, hornetCooldown=3;
  const needleGravity=180, stingerReach=30;
  const eatenIcons=new Map();
  const bugs=[], knockouts=[], impacts=[], blasts=[];
  const impactDuration=.19, blastDuration=.46;
  let score=0, eaten=0, nextBug=0, lastAttack='';
  let food=[], ledges=[];
  const choose=list=>list[Math.floor(Math.random()*list.length)];
  const pace={snail:8,worm:14,beetle:36,ant:24,fly:84,bombardier:17,aphid:10,hornet:56,roach:140};
  const roachDownTime=2, roachRunTime=4;
  const roachDown=bug=>bug.kind==='roach' && bug.downUntil>age;
  const roachRunning=bug=>bug.kind==='roach' && bug.runUntil>age;
  const avoidRadius=300, snailRange=82, sight=120, turnTime=.12, sprayTime=.30;
  const contactRadius=23, urgentRange=36;
  const startledTime=.7, lookTime=.18;
  const biteTime=15, respawn=.72, dropChance=.1, foot=9;
  const carryChance=.5, liftTime=3, carryTime=5, lowerTime=.9;
  const colonyLimit=20, spawnInterval=60, birthPose=.95, stride=14;
  const nextBirth=()=>age+5+Math.random()*5;
  const isAdultAphid=bug=>bug.kind==='aphid' && !bug.young;
  const canTakeOff=bug=>isAdultAphid(bug) || bug.kind==='roach';
  const canBreed=bug=>isAdultAphid(bug) && bug.ledge && !bug.departure;
  const preparingBirth=bug=>canBreed(bug) && bugs.length<colonyLimit && age>=bug.birthAt-birthPose;
  const knockoutGravity=1120;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const covers=(p,cx)=>p.a<=cx && cx<p.b;
  const sameLine=(a,b)=>a.icon||b.icon ? a.node===b.node :
    a.flow===b.flow && Math.abs(a.h-b.h)<3;

  function seesRobot(bug,radius=avoidRadius){
    if(dead || bug.target || (x-bug.x)*bug.facing<=0)return false;
    const dx=x-bug.x,dy=y-16-bug.y;
    return isFlier(bug.kind)||bug.flight ? Math.hypot(dx,dy)<radius :
      Math.abs(dx)<radius && Math.abs(dy)<33;
  }
  function avoidRobot(bug){
    if(age<bug.waitUntil || bug.falling || roachDown(bug) ||
       (bug.load && (!bug.load.lifted || bug.load.placing)) || !seesRobot(bug))return;
    bug.alert=null;
    bug.facing*=-1;
    bug.fleeUntil=age+startledTime;
    if(isFlier(bug.kind)||bug.flight){
      dodgeFlight(bug,bug.x-x,bug.y-y+16);
    }else{
      // Hold the new heading briefly, including when trapped at a text edge.
      bug.waitUntil=age+lookTime;
    }
  }

  function bugLanding(bug){
    if(isFlier(bug.kind))return null;
    const feet=bug.y+foot;
    let best=null;
    for(const p of ledges){
      if(!covers(p,bug.x) || p.h>feet+10 || bug.y>p.bottom)continue;
      if(!best || Math.abs(p.h-feet)<Math.abs(best.h-feet))best=p;
    }
    return best;
  }
  function wander(bug){
    bug.hungryAt=age+4+Math.random()*4;
    bug.waitUntil=age+.25;
    bug.flight=null;
    bug.falling=false;
    bug.corner=0;
    if(bug.kind==='roach' && bug.flyAfter==null)restRoachWings(bug);
  }
  function restRoachWings(bug){
    bug.walked=0;
    bug.flyAfter=8+Math.random()*4;
  }
  function takeRoachFlight(bug,fromEdge=false){
    restRoachWings(bug);
    const spots=[];
    for(const p of ledges){
      const inset=Math.min(16,(p.b-p.a)/2);
      const ex=clamp(bug.x+bug.facing*100,p.a+inset,p.b-inset),ey=p.h-foot;
      const distance=Math.hypot(ex-bug.x,ey-bug.y);
      if(distance<48 || distance>180 || (seesRobot(bug) && Math.hypot(ex-x,ey-y+16)<avoidRadius))continue;
      spots.push({ex,ey});
    }
    const spot=choose(spots);
    if(spot)setFlight(bug,spot.ex,spot.ey,null);
    else if(fromEdge)patrol(bug);
    else return false;
    bug.ledge=null;
    bug.waitUntil=age;
    return true;
  }
  function fall(bug,vy=0){
    dropLoad(bug);
    bug.ledge=null;
    bug.alert=null;
    bug.falling=true;
    bug.vy=vy;
    checkDescent(bug);
  }
  function checkDescent(bug){
    // A stunned roach can land back on its own row after the upward bounce.
    if(bug.vy<0 || !canTakeOff(bug))return;
    if(ledges.some(p=>p.h>bug.y+foot && covers(p,bug.x)))return;
    bug.falling=false;
    bug.vy=0;
    bug.waitUntil=age;
    // Head for the nearest foothold, even outside normal short-flight range.
    // With no ledges, patrol and try again at the end of the curve.
    if(!ledges.length)return planFlight(bug);
    let nearest=Infinity,ex,ey;
    for(const p of ledges){
      const inset=Math.min(16,(p.b-p.a)/2);
      const cx=clamp(bug.x,p.a+inset,p.b-inset),cy=p.h-foot;
      const distance=Math.hypot(cx-bug.x,cy-bug.y);
      if(distance<nearest){nearest=distance;ex=cx;ey=cy}
    }
    setFlight(bug,ex,ey,null);
  }
  function disappear(bug){
    if(press?.bug===bug)release();
    releaseBite(bug);
    if(bug.load)returnLetter(bug.load);
    bug.handle?.remove();
    if(cardAnchor===bug)cardAnchor=handle;
    bugs.splice(bugs.indexOf(bug),1);
    if(!bugs.length)nextBug=age+respawn;
  }

  // Keep the partial bite separate from permanent (per round) platform cuts.
  // A paused Web Animation masks an icon without overwriting its inline style.
  function releaseBite(bug){
    const t=bug?.target;
    if(!t)return;
    if(t.range)holes.delete(t.range);
    t.mask?.cancel();
    bug.target=null;
  }
  function targetRect(t){
    const r=t.range?t.range.getBoundingClientRect():t.node.getBoundingClientRect();
    if(r.width<1||r.height<1||r.left<0||r.right>W||r.top<32||r.bottom>H)return false;
    t.left=r.left;t.top=r.top;t.width=r.width;t.height=r.height;
    t.x=r.left+r.width/2;t.y=r.top+(t.range?r.height*.1:0)-foot;
    if(t.range){
      const css=getComputedStyle(t.node.parentElement);
      t.font=css.fontStyle+' '+css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
      t.ink=css.color;
    }
    return true;
  }
  function foodAt(p,at){
    const t={node:p.node,stage:0};
    if(!p.icon){
      t.range=findLetter(p,at,.25);
      if(!t.range)return null;
      t.letter=t.range.toString();
    }
    return availableFood(t) && targetRect(t)?t:null;
  }
  // Different DOM Ranges can refer to the same grapheme. Icons have no offset.
  function availableFood(t){
    const offset=t.range?.startOffset;
    if(t.range?cuts.get(t.node)?.some(r=>r.startOffset===offset):eatenIcons.has(t.node))return false;
    return !bugs.some(b=>b.target?.node===t.node && b.target.range?.startOffset===offset);
  }
  function refreshTarget(t){
    return t.node.isConnected && (!t.range || (t.range.startContainer===t.node &&
      t.range.toString()===t.letter && !t.node.parentElement?.isContentEditable)) &&
      targetRect(t) && food.some(p=>p.node===t.node && covers(p,t.x) && Math.abs(p.h-t.y-foot)<3);
  }
  function syncBug(rects){
    // Preserve real inter-word spaces, but never bridge holes or gutters.
    const paths=rects.filter(p=>{
      const el=p.icon?p.node:p.node.parentElement;
      return p.h>34 && p.bottom<=H && p.b>12 && p.a<W-12 && el && !isControlText(p) && !el.isContentEditable &&
        !el.closest('button,textarea,input,select,[contenteditable]');
    });
    food=paths.filter(p=>!p.space);
    ledges=joinTextLines(paths);
    for(let i=bugs.length-1;i>=0;i--)syncPosition(bugs[i]);
    for(const p of loads)syncLoad(p);
  }
  function syncPosition(bug){
    if(bug.held){
      bug.held.landing=bugLanding(bug);
      return;
    }
    if(bug.target){
      const t=bug.target,oldX=t.x,oldY=t.y;
      if(refreshTarget(t)){
        bug.x+=t.x-oldX;bug.y+=t.y-oldY;
      }else{
        releaseBite(bug);
        wander(bug);
      }
    }else if(bug.ledge && !bug.ledge.fixed){
      bug.x+=bug.scrollX-sx;bug.y+=bug.scrollY-sy;
    }
    bug.scrollX=sx;bug.scrollY=sy;
    if(bug.x<0||bug.x>W||bug.y<0||bug.y>H){disappear(bug);return}
    if(isFlier(bug.kind)||bug.flight)return;
    if(bug.falling)return checkDescent(bug);
    const old=bug.ledge;
    bug.ledge=ledges.find(p=>covers(p,bug.x) && Math.abs(p.h-bug.y-foot)<3 &&
      (old.icon?p.node===old.node:!p.icon&&p.flow===old.flow));
    if(bug.ledge)bug.y=bug.ledge.h-foot;
    else if(bug.departure)relocate(bug);
    else if(!bug.target)fall(bug);
    else bug.ledge=old; // Finish the current bite even when a neighbouring character disappears.
  }
  function spawnBug(){
    // A full colony skips this arrival. Never accumulate a backlog of spawns.
    nextBug=age+spawnInterval;
    if(bugs.length>=colonyLimit)return;
    const options=[],crowded=[];
    for(const p of ledges){
      const mid=(p.a+p.b)/2;
      const safe=px=>dead || Math.hypot(px-x,p.h-foot-y+16)>45;
      const free=px=>safe(px) && bugs.every(b=>Math.hypot(px-b.x,p.h-foot-b.y)>=30);
      let cx=mid;
      if(!free(mid)){
        // On a single long row the middle may already be occupied.
        cx=p.a+14;
        while(cx<=p.b-14 && !free(cx))cx+=30;
        if(cx>p.b-14){
          if(safe(mid))crowded.push({ledge:p,cx:mid});
          continue;
        }
      }
      options.push({ledge:p,cx});
    }
    const near=dead?[]:options.filter(({ledge,cx})=>Math.abs(ledge.h-y)<jumpHeight*2.2 && Math.abs(cx-x)<300);
    const spot=choose(near.length&&Math.random()<.75?near:options.length?options:crowded);
    if(!spot){nextBug=age+.4;return}
    const {ledge,cx}=spot;
    const kind=choose(types);
    const bug={kind,x:cx,y:ledge.h-foot,facing:Math.random()<.5?-1:1,
      ledge:isFlier(kind)?null:ledge,scrollX:sx,scrollY:sy,target:null};
    bugs.push(bug);
    if(kind==='aphid')bug.birthAt=nextBirth();
    // Avoid an unavoidable shot from a newly spawned neighbour.
    if(!dead && kind==='bombardier' && Math.abs(bug.x-x)<=sight && Math.abs(bug.y-y+16)<33)
      bug.facing=Math.sign(bug.x-x)||bug.facing;
    wander(bug);
  }
  function breed(mother){
    if(!canBreed(mother) || age<mother.birthAt)return;
    mother.birthAt=nextBirth();
    if(bugs.length>=colonyLimit)return;
    const p=mother.ledge;
    // One full stride is two alternating steps. Turn if only the other side fits.
    const room=dir=>covers(p,mother.x+dir*stride);
    if(!room(mother.facing) && room(-mother.facing))mother.facing*=-1;
    mother.departure={at:age,walking:room(mother.facing),distance:0};
    mother.waitUntil=age;
    const rear=clamp(mother.x-mother.facing*12,p.a,p.b-.01);
    const child={kind:'aphid',young:true,ledge:p,scrollX:sx,scrollY:sy,
      x:rear,y:mother.y,facing:mother.facing,target:null};
    wander(child);
    bugs.push(child);
  }
  function beforeTakeoff(bug){
    const d=bug.departure,elapsed=age-d.at;
    if(!d.walking){
      if(elapsed>=1)relocate(bug);
      return;
    }
    // Ease in and out of each footfall. Relative movement survives page scrolling.
    const steps=Math.min(2,elapsed*pace.aphid*2/stride);
    const u=steps%1;
    const distance=(Math.floor(steps)+u*u*(3-2*u))*stride/2;
    const next=bug.x+bug.facing*(distance-d.distance);
    if(!covers(bug.ledge,next)){
      // A neighbouring glyph disappeared during the walk.
      d.walking=false;
      d.at=age;
      return;
    }
    bug.x=next;
    d.distance=distance;
    if(steps>=2)relocate(bug);
  }
  function relocate(bug){
    bug.departure=null;
    // Prefer another row with room to feed. On a single long line try its far end.
    let best=-Infinity,ex,ey;
    for(const p of ledges){
      const inset=Math.min(16,(p.b-p.a)/2);
      for(const cx of [p.a+inset,(p.a+p.b)/2,p.b-inset]){
        const cy=p.h-foot,dist=Math.hypot(cx-bug.x,cy-bug.y);
        if(dist<42)continue;
        const occupied=bugs.some(b=>b!==bug && Math.hypot((b.flight?.ex??b.x)-cx,(b.flight?.ey??b.y)-cy)<45);
        const unsafe=seesRobot(bug) && Math.hypot(cx-x,cy-y+16)<avoidRadius;
        const rank=(Math.abs(cy-bug.y)>12?4:0)-(occupied?5:0)-(unsafe?7:0)
          +Math.min(1,dist/150)-dist/1000+Math.random()*.6;
        if(rank>best){best=rank;ex=cx;ey=cy}
      }
    }
    bug.ledge=null;
    bug.waitUntil=age;
    if(ex===undefined){
      // No other landing site in view. Fly off the page.
      ex=bug.x<W/2?-20:W+20;
      ey=Math.max(20,bug.y-100);
    }
    setFlight(bug,ex,ey,null);
    const f=bug.flight;
    // Leave time to settle and prepare for the next birth, even on a long flight.
    f.duration=clamp(f.duration*.34,1,Math.min(3.6,bug.birthAt-age-birthPose));
    f.cx=clamp(f.ax+(ex-f.ax)*.24+(f.cx-(f.ax+ex)/2)*.65,14,W-14);
    f.cy=Math.max(12,Math.min(f.ay,ey)-Math.min(100,45+Math.abs(ex-f.ax)*.15));
    bug.facing=Math.sign(ex-bug.x)||bug.facing;
  }
  function landFlight(bug){
    if(!followCurve(bug))return;
    if(bug.x<0||bug.x>W){disappear(bug);return true}
    bug.ledge=bugLanding(bug);
    wander(bug);
    if(bug.kind==='roach')restRoachWings(bug);
    if(bug.ledge){
      bug.y=bug.ledge.h-foot;
      bug.scrollX=sx;bug.scrollY=sy;
      bug.facing=bug.x<(bug.ledge.a+bug.ledge.b)/2?1:-1;
    }else fall(bug);
  }
  function startMeal(bug,t){
    t.arrival=age;
    t.duration=bug.kind==='worm'?5:biteTime;
    bug.target=t;
    bug.alert=null;
    bug.fleeUntil=0;
    bug.flight=null;
  }
  function hideLetter(range){
    // The document's ::highlight rule doesn't style text inside a shadow root.
    const tree=range.startContainer.getRootNode();
    if(tree.nodeType===11 && !styledRoots.has(tree)){
      tree.adoptedStyleSheets.push(sheet);
      styledRoots.add(tree);
    }
    holes.add(range);
  }
  function cutLetter(node,range){
    hideLetter(range);
    if(!cuts.has(node))cuts.set(node,[]);
    cuts.get(node).push(range);
    dirty=true;
  }
  function startLift(bug,t){
    cutLetter(t.node,t.range);
    // Align the visible ink with the ant and the passenger, ignoring font padding.
    ctx.save();
    ctx.font=t.font;ctx.textBaseline='alphabetic';
    const metrics=ctx.measureText(t.letter);
    ctx.restore();
    const height=metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent || t.height;
    const top=t.top+(t.height-height)/2;
    const half=Math.max(10,t.width/2);
    const p=bug.load={...t,carrier:bug,phase:0,at:age,offset:t.x-bug.x,startY:top-bug.y,
      height,descent:metrics.actualBoundingBoxDescent??0,tilt:0,bob:0,
      a:t.x-half,b:t.x+half,h:top,fixed:bug.ledge.fixed,scrollX:sx,scrollY:sy};
    loads.push(p);
    bug.facing=Math.sign(p.offset)||bug.facing;
  }
  function moveLoad(p,cx,h){
    const dx=cx-p.x;
    p.a+=dx;p.b+=dx;p.x=cx;p.h=h;
    if(ground===p){
      x=clamp(x+dx,15,W-15);
      y=h;
    }
  }
  function dropLoad(bug){
    const p=bug.load;
    if(!p)return;
    bug.load=p.carrier=null;
    p.vy=0;p.tilt=0;
  }
  function returnLetter(p){
    if(ground===p)ground=null;
    if(p.carrier)p.carrier.load=null;
    loads.splice(loads.indexOf(p),1);
    holes.delete(p.range);
    const list=cuts.get(p.node);
    if(list?.includes(p.range)){
      list.splice(list.indexOf(p.range),1);
      if(!list.length)cuts.delete(p.node);
      dirty=true;
    }
  }
  function syncLoad(p){
    if(!p.fixed)moveLoad(p,p.x+p.scrollX-sx,p.h+p.scrollY-sy);
    p.scrollX=sx;p.scrollY=sy;
    // Offscreen supports are absent from the scan. Check again when they return.
    const bottom=p.h+p.height;
    if(p.resting && bottom>=0 && bottom<H && p.x>=0 && p.x<W &&
       !platforms.some(s=>covers(s,p.x) && Math.abs(s.h-bottom)<1))
      p.resting=false;
  }
  function ease(t){
    t=clamp(t,0,1);
    return t*t*(3-2*t);
  }
  const carrySpeed=walk=>ease(walk/.35)*ease((carryTime-walk)/.45);
  function carryLetter(bug,p){
    const elapsed=age-p.at,walk=elapsed-liftTime;
    const back=bug.y-5-p.height;
    if(!p.lifted){
      // Crouch, roll the letter up the front, then settle its weight on the back.
      const u=Math.min(1,elapsed/liftTime);
      const rise=ease((u-.08)/.66),swing=ease((u-.46)/.50);
      const arc=Math.sin(Math.PI*swing);
      p.bob=2*Math.sin(Math.PI*ease(u/.38))+1.3*Math.sin(Math.PI*ease((u-.8)/.2));
      p.tilt=bug.facing*.22*Math.sin(Math.PI*rise);
      const start=bug.y+p.startY;
      moveLoad(p,bug.x+p.offset*(1-swing)+bug.facing*4*arc,
        start+(back-start)*rise-4*arc+p.bob);
      if(u===1){
        p.lifted=true;
        bug.facing=-bug.facing;
        bug.corner=0;
      }
    }else if(walk<carryTime){
      // Feet, body and load share one stride. Ease into and out of the walk.
      const weight=carrySpeed(walk);
      p.bob=-1.6*Math.sin(p.phase)*weight;
      p.tilt=.035*Math.sin(p.phase*2)*weight;
      moveLoad(p,bug.x,back+p.bob);
    }else{
      const row=bug.ledge;
      if(!p.placing){
        const reach=16+(p.b-p.a)/2;
        const left=bug.x-row.a,right=row.b-bug.x;
        if((bug.facing>0?right:left)<reach && left!==right)bug.facing=right>left?1:-1;
        p.placing=bug.facing*reach;
      }
      // Slide it clear of the ant before lowering it onto the same text line.
      const u=Math.min(1,(walk-carryTime)/lowerTime),down=ease((u-.38)/.62);
      const end=clamp(bug.x+p.placing,row.a,row.b-.01);
      const arc=Math.sin(Math.PI*ease(u));
      p.bob=1.5*Math.sin(Math.PI*down);
      p.tilt=-bug.facing*.15*arc;
      moveLoad(p,bug.x+(end-bug.x)*ease(u/.70),back+(row.h-p.height-back)*down-3*arc);
      if(u===1){
        dropLoad(bug);
        bug.facing=-bug.facing;
        wander(bug);
      }
    }
  }
  function advanceLoad(p,dt){
    if(!holes.has(p.range) || (!p.resting && (p.h>H || p.b<0 || p.a>W))){
      returnLetter(p);
      return;
    }
    const bug=p.carrier;
    if(bug){
      const old=p.h;
      carryLetter(bug,p);
      // A rising step can catch a descending robot between physics ticks.
      if(!dead && !drag && !ground && vy>=0 && drop<=0 && overlaps(p) && p.h>=33 && p.h<=y && old>=y)
        land(p);
    }else if(!p.resting){
      const bottom=p.h+p.height;
      p.vy=Math.min(700,p.vy+gravity*dt);
      const floor=platforms.find(s=>s.h>=bottom-.01 && s.h<=bottom+p.vy*dt && covers(s,p.x));
      if(floor){
        moveLoad(p,p.x,floor.h-p.height);
        p.vy=0;p.fixed=floor.fixed;p.resting=true;
      }else moveLoad(p,p.x,p.h+p.vy*dt);
    }
  }
  function spray(bug,side,hit){
    bug.facing=-side;
    bug.alert={at:age,side,fired:true};
    blasts.push({x:bug.x+14*side,y:bug.y-5,side,at:age});
    if(hit)repel(side);
  }
  function repel(side){
    if(drag)release();
    resetJumps();
    ground=null;grace=drop=buffer=0;
    vx=side*370;vy=-290;knockback=.21;
    airJumpReady=true;
  }
  function hornetCharge(alert,tick){
    const progress=alert.lastShot==null ? (tick-alert.at)/aimTime : (tick-alert.lastShot)/shotInterval;
    return Math.min(1,progress);
  }
  function aimHornet(bug){
    if(age<(bug.readyAt??0))return;
    bug.readyAt=null;
    if(!seesRobot(bug,hornetRange)){
      bug.alert=null;
      return;
    }
    if(!bug.alert){
      bug.alert={at:age,count:0};
      bug.flight=null;
    }
    const a=bug.alert;
    // Aim the abdomen along the initial tangent of a shallow ballistic arc.
    const dx=x-bug.x,dy=y-16-bug.y,side=bug.facing;
    const time=clamp(Math.hypot(dx,dy)/420+.1,.34,.95);
    const g=Math.min(needleGravity,8*Math.max(0,Math.min(bug.y,y-16)-8)/(time*time));
    const rise=dy-g*time*time/2;
    a.tilt=-Math.atan2(rise,Math.abs(dx));
    if(hornetCharge(a,age)<1)return;
    a.lastShot=age;
    // Launch from the extended tip. Never shoot through a close target.
    const offset=Math.min(.95,stingerReach/(Math.hypot(dx,rise)||1));
    needles.push({x:bug.x+dx*offset,y:bug.y+rise*offset,
      dx:dx*(1-offset)/time,dy:rise*(1-offset)/time,g,side});
    if(++a.count===burstSize){
      bug.alert=null;
      bug.readyAt=age+hornetCooldown;
      bug.hungryAt=Math.max(bug.hungryAt??0,bug.readyAt);
    }
  }
  function advanceNeedles(oldX,oldY,dt){
    for(let i=needles.length-1;i>=0;i--){
      const v=needles[i],px=v.x,py=v.y;
      v.x+=v.dx*dt;
      v.y+=(v.dy+v.g*dt/2)*dt;
      v.dy+=v.g*dt;
      if(firstTouch(px-oldX,py-oldY+16,v.x-x,v.y-y+16,15)){
        repel(v.side);
        for(let j=0;j<9;j++){
          const a=j*Math.PI*2/9;
          bits.push({x:v.x,y:v.y,dx:Math.cos(a)*95,dy:Math.sin(a)*95-65,
            life:.18,color:j%2?'#ff432c':'#ffb13f'});
        }
      }else if(v.x>=-20 && v.x<=W+20 && v.y<=H+20)continue;
      needles.splice(i,1);
    }
  }
  function defend(bug){
    if(bug.alert?.fired){
      if(age-bug.alert.at<.2)return;
      bug.facing=bug.alert.side;
      bug.alert=null;
    }
    if(bug.target || (!bug.alert && age<bug.waitUntil))return;
    const dx=x-bug.x,dy=y-16-bug.y;
    const level=ground?Math.abs(y-bug.y-foot)<18:Math.abs(dy)<23;
    if(!bug.alert){
      if(!level || dx*bug.facing<=0 || Math.abs(dx)>sight)return;
      // Remember the side we saw the robot on. Turning our back must not
      // retarget the burst if the player jumps over us during the warning.
      bug.alert={at:age,side:bug.facing,fired:false};
    }
    const a=bug.alert,elapsed=age-a.at,ahead=dx*a.side;
    if(elapsed>=turnTime)bug.facing=-a.side;
    // Keep the full jump warning at range, but never wait out a point-blank rush.
    const urgent=level && ahead>contactRadius && ahead<=urgentRange;
    if(urgent || elapsed>=sprayTime)
      spray(bug,a.side,level && ahead>0 && ahead<=sight+6 && Math.hypot(dx,dy)>contactRadius);
  }
  function snailHidden(bug){
    return bug.shellUntil>age && !(bug.peekUntil>age);
  }
  function hideSnail(bug){
    if(bug.shellUntil>age)return;
    releaseBite(bug);
    bug.shellUntil=age+3;
  }
  function snailStep(bug,dt){
    if(!bug.shellUntil || age>=bug.shellUntil){
      const emerged=!!bug.shellUntil;
      bug.shellUntil=0;
      if(!bug.falling && age>=bug.waitUntil && seesRobot(bug,snailRange)){
        hideSnail(bug);
        // Leave the head exposed briefly between consecutive retreats.
        if(emerged)bug.peekUntil=age+.1;
      }
    }
    if(!bug.slide)return;
    if(!bug.ledge){bug.slide=0;return}
    // Ease a 36px shove to a stop, keeping the shell on its current line.
    const before=bug.slide;
    bug.slide=Math.max(0,before-dt/.18);
    const distance=36*(before*before-bug.slide*bug.slide);
    bug.x=clamp(bug.x+bug.slideDir*distance,bug.ledge.a,bug.ledge.b-.01);
  }
  function edgeAction(bug){
    if(bug.load)return 'turn';
    const roll=Math.random();
    if(!canTakeOff(bug))return roll<dropChance?'drop':'turn';
    return roll<1/3?'fly':roll<2/3?'turn':'drop';
  }
  function crawl(bug,dt){
    const p=bug.ledge,width=p.b-p.a;
    const running=roachRunning(bug);
    const flee=running || bug.fleeUntil>age;
    const edge=bug.facing>0?p.b-.01:p.a;
    // A blocked edge turns normally. Remember it until we actually walk away,
    // so looking back at the robot cannot reroll the decision every frame.
    if(bug.corner===bug.facing && Math.abs(edge-bug.x)<.1){
      bug.facing*=-1;
      bug.waitUntil=age+.25+Math.random()*.35;
      return;
    }
    // Inspect only the glyph at the mouth, never one across an empty gap.
    if(!bug.load && !flee && age>=bug.hungryAt){
      const at=clamp(bug.x+bug.facing*(bug.young?7:11),p.a, p.b-.01);
      const part=food.find(g=>sameLine(g,p)&&covers(g,at));
      const t=part&&foodAt(part,at);
      // Keep the feet on an adjacent letter where possible. A lone letter
      // or icon eventually disappears from under the bug and it drops.
      if(t&&(!t.range||t.left>bug.x||t.left+t.width<bug.x||t.width>=width-1)){
        // Leave the ant a foothold and room for a passenger.
        if(bug.kind==='ant' && t.range && t.width<width-1 && bug.y-t.height>=46 && Math.random()<carryChance)
          startLift(bug,t);
        else startMeal(bug,t);
        return;
      }
      bug.hungryAt=age+.18;
    }
    let dx=pace[bug.kind]*(running?2:flee && bug.kind!=='roach'?1.65:1)*dt;
    if(bug.load)dx*=carrySpeed(age-bug.load.at-liftTime);
    if(Math.abs(edge-bug.x)>dx){
      bug.corner=0;
      bug.x+=bug.facing*dx;
      return;
    }
    bug.x=edge;
    // Exactly one roll per edge encounter, regardless of frame rate.
    const action=edgeAction(bug);
    if(action==='fly'){
      if(isAdultAphid(bug))return relocate(bug);
      return takeRoachFlight(bug,true);
    }
    if(action==='drop'){
      bug.x+=bug.facing*.5;
      fall(bug);
    }else{
      bug.corner=bug.facing;
      bug.facing*=-1;
      bug.waitUntil=age+.25+Math.random()*.35;
    }
  }
  function fallStep(bug,dt){
    const from=bug.y+foot;
    const rising=bug.vy<0;
    bug.vy=Math.min(380,bug.vy+810*dt);
    if(rising && bug.vy>=0){
      checkDescent(bug);
      if(!bug.falling)return;
    }
    bug.y+=bug.vy*dt;
    const landing=ledges.find(p=>p.h>from && p.h<=bug.y+foot && covers(p,bug.x));
    if(landing){
      bug.ledge=landing;bug.y=landing.h-foot;
      if(!roachDown(bug))bug.facing=bug.x<(landing.a+landing.b)/2?1:-1;
      wander(bug);
    }else if(bug.y>=H){
      splash(bug.x);
      disappear(bug);
      return true;
    }
  }
  // An eased quadratic Bézier bows away from the direct line even when
  // travelling almost vertically. Duration scales with length, not a fixed cap.
  function setFlight(bug,ex,ey,meal,evading=false){
    const ax=bug.x,ay=bug.y,dx=ex-ax,dy=ey-ay,len=Math.hypot(dx,dy)||1;
    const bend=clamp(len*.58,30,120)*(Math.random()<.5?-1:1);
    const mx=ax+dx/2,my=ay+dy/2;
    let cx=mx-bend*dy/len,cy=my+bend*dx/len;
    if(cx<16||cx>W-16||cy<20||cy>H-16){cx=2*mx-cx;cy=2*my-cy}
    cx=clamp(cx,14,W-14);cy=clamp(cy,16,H-12);
    if(evading && (cx-ax)*(ax-x)+(cy-ay)*(ay-y+16)<0){
      // When pinned against an edge, bow outwards instead of diving
      // back towards the player on the first half of the curve.
      cx=clamp(2*mx-cx,12,W-12);
      cy=clamp(2*my-cy,12,H-12);
    }
    if(evading && (cx-ax)*(ax-x)<0)cx=ax;
    let length=(Math.hypot(cx-ax,cy-ay)+Math.hypot(ex-cx,ey-cy)+len)/2;
    let lengths=null;
    if(bug.kind==='roach'){
      // Sample the short curve once so fast flight maintains a steady speed.
      lengths=[0];let px=ax,py=ay;
      for(let i=1;i<=16;i++){
        const u=i/16,w=1-u,qx=w*w*ax+2*u*w*cx+u*u*ex,qy=w*w*ay+2*u*w*cy+u*u*ey;
        lengths.push(lengths[i-1]+Math.hypot(qx-px,qy-py));
        px=qx;py=qy;
      }
      length=lengths[16];
    }
    const speed=bug.kind==='roach'?pace.roach*(roachRunning(bug)?2:1):
      (bug.kind==='aphid'?42:pace[bug.kind])*(evading?1.65:1);
    const duration=Math.max(bug.kind==='roach' ? .01 : bug.kind==='fly' ? .5 : 1,length/speed);
    bug.flight={ax,ay,cx,cy,ex,ey,meal,evading,begin:age,duration,lengths};
  }
  function dodgeFlight(bug,dx,dy){
    // Try the direction away from the player first, then either side.
    // At a screen edge, fly along it instead of getting stuck against it.
    const heading=Math.atan2(dy,dx);
    let best=-Infinity,ex=bug.x,ey=bug.y;
    for(const offset of [0,1,-1,2,-2]){
      const angle=heading+offset*Math.PI/4;
      const px=clamp(bug.x+Math.cos(angle)*112,18,W-18);
      const py=clamp(bug.y+Math.sin(angle)*112,30,H-20);
      if(dx*(px-bug.x)+dy*(py-bug.y)<-.01)continue;
      const clearance=Math.hypot(px-x,py-y+16);
      if(clearance>best){best=clearance;ex=px;ey=py}
    }
    if(best>0){
      setFlight(bug,ex,ey,null,true);
      bug.facing=Math.sign(dx)||bug.facing;
    }else if(isFlier(bug.kind))bug.flight=null; // Short-flight bugs still need their landing route.
  }
  function planFlight(bug){
    if(!roachRunning(bug) && age>=bug.hungryAt && food.length){
      const avoid=bug.kind!=='hornet' && seesRobot(bug);
      const safe=!avoid?food:food.filter(p=>Math.hypot((p.a+p.b)/2-x,p.h-foot-y+16)>avoidRadius+8);
      const near=safe.filter(p=>Math.abs(p.h-bug.y)<155&&p.a<bug.x+220&&p.b>bug.x-220);
      const p=choose(near.length?near:safe);
      const t=p&&foodAt(p,clamp(bug.x+(Math.random()-.5)*220,p.a+.25,p.b-.25));
      if(t && (!avoid || Math.hypot(t.x-x,t.y-y+16)>avoidRadius+8)){
        const aim=t.x>W-24?-1:t.x<24?1:t.x>=bug.x?1:-1;
        setFlight(bug,t.x-aim*8,t.y,t);
        return;
      }
    }
    patrol(bug);
  }
  function patrol(bug){
    const dirX=bug.x>W-120?-1:bug.x<120?1:bug.facing;
    setFlight(bug,clamp(bug.x+dirX*(60+Math.random()*64),18,W-18),
      clamp(bug.y+Math.random()*114-76,42,H-32),null);
  }
  function flyStep(bug){
    if(!bug.flight)planFlight(bug);
    const f=bug.flight;
    if(!followCurve(bug))return;
    // A crawler or another fly may have reached the food during this flight.
    if(f.meal&&availableFood(f.meal)&&refreshTarget(f.meal)&&Math.abs(f.meal.y-bug.y)<1&&Math.abs(f.meal.x-bug.x)<12){
      bug.facing=f.meal.x>=bug.x?1:-1;
      startMeal(bug,f.meal);
    }
  }
  function followCurve(bug){
    const f=bug.flight;
    const u=clamp((age-f.begin)/f.duration,0,1);
    // Aphids lift off briskly and ease into the new landing.
    let v=bug.kind==='aphid'?u*(2-u):u*u*(3-2*u);
    if(f.lengths){
      const distance=u*f.lengths[16];
      let i=1;
      while(i<16 && f.lengths[i]<distance)i++;
      v=(i-1+(distance-f.lengths[i-1])/(f.lengths[i]-f.lengths[i-1]||1))/16;
    }
    const w=1-v;
    const slope=w*(f.cx-f.ax)+v*(f.ex-f.cx);
    if(Math.abs(slope)>1)bug.facing=Math.sign(slope);
    bug.x=w*w*f.ax+2*v*w*f.cx+v*v*f.ex;
    bug.y=w*w*f.ay+2*v*w*f.cy+v*v*f.ey;
    if(u<1)return false;
    bug.flight=null;
    return true;
  }
  function bite(bug,t){
    if(!t.node.isConnected || (t.range && (t.range.toString()!==t.letter || t.node.parentElement?.isContentEditable))){
      releaseBite(bug);wander(bug);return;
    }
    const stage=Math.min(t.duration,Math.floor(age-t.arrival));
    if(stage<=t.stage)return;
    t.stage=stage;
    if(t.range)hideLetter(t.range);
    else{
      if(!t.mask){
        t.mask=t.node.animate([{clipPath:'inset(0% 0% 0% 0%)'},{clipPath:'inset(100% 0% 0% 0%)'}],{duration:1000,fill:'both'});
        t.mask.pause();
      }
      t.mask.currentTime=stage*1000/t.duration;
    }
    for(let i=0;i<2;i++)bits.push({
      x:t.x+Math.random()*6-3,y:t.top+t.height*stage/t.duration,
      dx:Math.random()*54-27,dy:-48-Math.random()*28,life:.13+Math.random()*.06,
      color:i%2?colors.l:colors.k
    });
    if(stage<t.duration)return;
    if(t.range)cutLetter(t.node,t.range);
    else eatenIcons.set(t.node,t.mask);
    eaten++;bug.target=null;dirty=true;wander(bug);
  }
  function advanceBug(oldX,oldY,dt){
    if(needles.length)advanceNeedles(oldX,oldY,dt);
    while(impacts.length && age-impacts[0].at>=impactDuration)impacts.shift();
    while(blasts.length && age-blasts[0].at>=blastDuration)blasts.shift();
    for(let i=knockouts.length-1;i>=0;i--){
      const fallen=knockouts[i];
      // A defeated bug passes through platforms and can no longer be hit.
      fallen.x+=fallen.vx*dt;
      fallen.vx*=Math.exp(-1.3*dt);
      fallen.y+=(fallen.vy+.5*knockoutGravity*dt)*dt;
      fallen.vy+=knockoutGravity*dt;
      if(fallen.y>=H){
        splash(fallen.x,fallen.vx);
        knockouts.splice(i,1);
      }
    }
    if(!dirty && age>=nextBug && (bugs.length || !knockouts.length))spawnBug();
    // A step can remove this insect or append one newborn. Update each only once.
    for(let i=bugs.length-1;i>=0;i--)advanceOne(bugs[i],oldX,oldY,dt);
    for(let i=loads.length-1;i>=0;i--)advanceLoad(loads[i],dt);
  }
  function wakeRoach(bug){
    if(bug.kind!=='roach')return;
    if(bug.downUntil && age>=bug.downUntil){
      bug.downUntil=0;
      bug.bumpAt=null;
      bug.runUntil=age+roachRunTime;
      bug.awakened=true;
      if(!dead)bug.facing=Math.sign(bug.x-x)||bug.facing;
      bug.corner=0;
      bug.waitUntil=age;
    }
    if(bug.runUntil && age>=bug.runUntil){
      bug.runUntil=0;
      if(bug.flight){
        const {ex,ey,meal}=bug.flight;
        setFlight(bug,ex,ey,meal);
      }
      bug.hungryAt=age+4+Math.random()*4;
    }
  }
  function advanceOne(bug,oldX,oldY,dt){
    if(bug.held){
      if(bug.kind==='roach'){
        if(bug.downUntil)bug.downUntil+=dt;
        if(bug.bumpAt!=null)bug.bumpAt+=dt;
        if(bug.runUntil)bug.runUntil+=dt;
      }
      return;
    }
    const prevX=bug.x,prevY=bug.y;
    wakeRoach(bug);
    // Each defensive species reacts at its own range instead of fleeing.
    if(bug.kind==='bombardier'){
      if(!dead && !bug.falling)defend(bug);
    }else if(bug.kind==='hornet'){
      if(!dead && !bug.target && age>=bug.waitUntil)aimHornet(bug);
    }else if(bug.kind==='snail'){
      snailStep(bug,dt);
    }else avoidRobot(bug);
    const preparing=preparingBirth(bug);
    if(preparing && bug.target)releaseBite(bug);
    const t=bug.target;
    if(!t&&!dirty&&!bug.alert&&age>=bug.waitUntil){
      if(bug.falling){
        if(fallStep(bug,dt))return;
      }else if(isFlier(bug.kind))flyStep(bug);
      else if(bug.flight){
        if(landFlight(bug))return;
      }else if(bug.departure)beforeTakeoff(bug);
      else if(!roachDown(bug) && !bug.shellUntil && !bug.slide && !preparing && (!bug.load || (bug.load.lifted && !bug.load.placing))){
        if(bug.kind==='roach')bug.walked=(bug.walked||0)+dt;
        if(!(bug.kind==='roach' && bug.walked>=bug.flyAfter && takeRoachFlight(bug)))crawl(bug,dt);
        if(bug.load)bug.load.phase+=Math.abs(bug.x-prevX)*2*Math.PI/stride;
      }
    }
    if(touchBug(bug,oldX,oldY,prevX,prevY))return;
    if(dirty)return;
    if(t)bite(bug,t);
    if(bug.kind==='aphid')breed(bug);
  }
  // Relative motion of the two centres. Use the first point of contact, not
  // the nearest point, so crossing a bug never flips the direction of attack.
  function firstTouch(ax,ay,bx,by,radius=contactRadius){
    const dx=bx-ax,dy=by-ay;
    const a=dx*dx+dy*dy,b=ax*dx+ay*dy,c=ax*ax+ay*ay-radius*radius;
    let time=0;
    if(c>0){
      if(!a||b>=0||b*b<a*c)return null;
      time=(-b-Math.sqrt(Math.max(0,b*b-a*c)))/a;
      if(time>1)return null;
    }
    let hx=ax+time*dx,hy=ay+time*dy;
    if(Math.hypot(hx,hy)<.001){hx=-dx;hy=-dy}
    const side=Math.abs(hx)>1.8*Math.abs(hy);
    const vertical=Math.abs(hy)>1.8*Math.abs(hx);
    const angle=vertical?Math.sign(hy)*Math.PI/2:side?(hx<0?Math.PI:0):Math.atan2(hy,hx);
    const move=vertical?(hy<0?'up':'down'):side?'side':'diagonal';
    return {time,angle,move,hand:Math.sign(hx)||dir};
  }
  function touchBug(bug,fromX,fromY,bx=bug?.x,by=bug?.y){
    if(!bug||bug.held||dead||(bug.load && ground===bug.load))return;
    // Standing inside the stunned sprite must not count as a second attack.
    if(bug.kind==='roach' && bug.needsSeparation){
      if(!roachDown(bug) && Math.hypot(bug.x-x,bug.y-y+16)>contactRadius)
        bug.needsSeparation=false;
      return;
    }
    const touch=firstTouch(bx-fromX,by-fromY+16,bug.x-x,bug.y-y+16,bug.young?18:contactRadius);
    if(!touch)return;
    if(bug.kind==='snail' || (bug.kind==='bombardier' && !bug.falling)){
      // A pointer move can cross the entire bug in one event. Use the side at
      // first contact and the original facing, even halfway through the turn.
      const front=bug.alert?.side??bug.facing;
      // At a viewport edge the launch can take several steps to clear the bug.
      if(bug.alert?.fired && knockback>0 && (fromX-bx)*front>0)return;
      const horizontal=touch.move==='side' ||
        (touch.move==='diagonal' && Math.abs(x-fromX)>Math.abs(y-fromY));
      const frontal=horizontal && touch.hand===-front;
      if(bug.kind==='snail' && frontal)hideSnail(bug);
      if(bug.kind==='snail'?snailHidden(bug):frontal){
        if(horizontal){
          x=clamp(bug.x-touch.hand*(contactRadius+1),15,W-15);
          y=fromY+(y-fromY)*touch.time;
        }
        if(bug.kind==='snail'){
          if(!bug.slide){
            bug.slideDir=touch.hand;
            bug.slide=1;
          }
        }else spray(bug,front,true);
        return;
      }
    }
    hitBug(bug,touch);
    return true;
  }
  function hitBug(bug,touch,shotDir=0){
    if(dead||!bugs.includes(bug))return;
    const {x:cx,y:cy,kind,facing}=bug;
    if(kind==='roach'){
      wakeRoach(bug);
      if(roachDown(bug))return;
      const timesDown=bug.timesDown||0;
      if(!roachRunning(bug) && timesDown<2){
        bug.timesDown=timesDown+1;
        releaseBite(bug);
        bug.downUntil=age+roachDownTime;
        bug.bumpAt=age;
        bug.bumpSpin=(touch?Math.sign(Math.cos(touch.angle)):shotDir)||facing;
        bug.flight=null;
        // Pop up about 27px, with less lift near the top of the viewport.
        fall(bug,-Math.min(210,Math.sqrt(2*810*Math.max(0,cy-30))));
        bug.waitUntil=age;
        bug.needsSeparation=true;
        impacts.push({x:cx,y:cy,at:age,touch});
        return;
      }
    }
    if(kind==='snail'){
      if(shotDir===-facing)hideSnail(bug);
      if(snailHidden(bug))return;
    }
    lastAttack=touch?.move||'shot';
    impacts.push({x:cx,y:cy,at:age,touch});
    // Use the contact normal even when a fast drag crosses the entire bug.
    // A side hit pops it up a little, a headbutt higher, a stomp sends it down.
    const push=touch?Math.round(80*Math.cos(touch.angle)):80*(shotDir||dir);
    const down=touch?Math.sin(touch.angle):0;
    const launch=-165+down*(down>0?255:150);
    const room=push>0?W-cx:cx;
    knockouts.push({kind,facing,young:bug.young,awakened:bug.awakened,x:cx,y:cy,at:age,spin:Math.sign(push)||facing,
      vx:push*clamp((room-10)/64,0,1),
      vy:Math.max(launch,-Math.sqrt(2*knockoutGravity*Math.max(0,cy-16)))});
    dropLoad(bug);
    disappear(bug);score++;
    celebrate();
  }
  function drawLoad(p){
    ctx.save();
    ctx.translate(p.x,p.h+p.height);
    ctx.rotate(p.tilt);
    ctx.font=p.font;ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.fillStyle=p.ink;
    ctx.fillText(p.letter,0,-p.descent,p.width);
    ctx.restore();
  }
  function drawBug(bug){
    if(!bug)return;
    if(bug.held){
      const {tilt,movedAt,landing}=bug.held;
      const cx=Math.round(bug.x),cy=Math.round(bug.y);
      if(landing){
        const left=Math.round(Math.max(landing.a,cx-15));
        const width=Math.round(Math.min(landing.b,cx+15))-left;
        ctx.fillStyle=colors.k;
        ctx.fillRect(left-1,Math.round(landing.h)-2,width+2,4);
        ctx.fillStyle=colors.b;
        ctx.fillRect(left,Math.round(landing.h)-1,width,2);
      }
      // A tiny grabber grips the shell. Let it swing back under the pointer.
      ctx.save();
      ctx.translate(cx,cy-10);
      ctx.rotate(tilt*Math.exp(-10*(age-movedAt))+.09*Math.sin(age*10));
      paintBug(bug.kind,0,9+Math.round(Math.sin(age*8)),bug.facing,bug.kind==='roach'?age:age*2,false,false,bug);
      ctx.restore();
      ctx.fillStyle=colors.k;
      ctx.fillRect(cx-5,cy-20,10,8);
      ctx.fillStyle=colors.o;
      ctx.fillRect(cx-3,cy-18,6,4);
      for(const side of [-1,1]){
        const a=cx+side*7;
        ctx.fillStyle=colors.k;
        ctx.fillRect(a-3,cy-16,6,10);
        ctx.fillRect(a-3-side*2,cy-9,6,5);
        ctx.fillStyle=colors.l;
        ctx.fillRect(a-1,cy-14,2,7);
        ctx.fillRect(a-1-side*2,cy-8,2,2);
      }
      return;
    }
    const t=bug.target;
    if(t?.range&&t.stage){
      const {left,top,width,height,stage,duration}=t;
      // Redraw only the remaining part of the highlighted grapheme. Its
      // original text, accessibility and line wrapping stay untouched.
      ctx.save();ctx.beginPath();
      for(let k=0;k<6;k++){
        const notch=(k*7)%5-2,cut=Math.max(0,height*stage/duration+notch);
        ctx.rect(left+k*width/6,top+cut,width/6+.2,Math.max(0,height-cut));
      }
      ctx.clip();ctx.font=t.font;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=t.ink;ctx.fillText(t.letter,t.x,top+height*.53,width);
      ctx.restore();
    }
    paintBug(bug.kind,bug.x,bug.y,bug.facing,age,!!t&&!bug.alert,false,bug);
  }
  function paintGas(gas){
    const t=(age-gas.at)/blastDuration;
    ctx.save();
    ctx.translate(Math.round(gas.x),Math.round(gas.y));
    ctx.scale(gas.side,1);
    // The jet spreads in a fan, then separates into little drifting puffs.
    const spread=1-(1-t)**6;
    const puffs=[[104,1,8],[88,-6,12],[77,5,10],[64,-1,9],[52,4,6],[36,-2,5],[24,2,3]];
    ctx.globalAlpha=.91*(1-t*t);
    for(const [extra,color] of [[2,'#527837'],[0,'#b2dc5a']]){
      ctx.fillStyle=color;
      ctx.beginPath();
      for(const [length,rise,size] of puffs){
        const cx=Math.round(length*spread),cy=Math.round(rise*(spread+t)-15*t*t);
        const r=Math.round(size*(.4+spread*.7))+extra;
        // Two-pixel steps keep the cloud's scalloped outline crisp.
        for(let j=-r;j<r;j+=2){
          const half=Math.round(Math.sqrt(r*r-(j+1)**2));
          ctx.rect(cx-half,cy+j,2*half,2);
        }
      }
      ctx.fill();
    }
    ctx.fillStyle='#f4ffb9';
    for(const [length,rise,size] of puffs){
      const cx=Math.round(length*spread),cy=Math.round(rise*(spread+t)-15*t*t);
      const top=cy-Math.round(size*(.4+spread*.7))+2;
      ctx.fillRect(cx-2,top,4,2);
      if(size>6)ctx.fillRect(cx+2,top+2,2,2);
    }
    ctx.globalAlpha=Math.max(0,1-t*3);
    ctx.fillStyle='#719635';
    for(const i of [-1,0,1])ctx.fillRect(2,5*i,8+Math.round(38*spread),2);
    ctx.restore();
  }
  // A brief flick of the existing hand, independent of avatar facing.
  function handFlick(side,impact=impacts.at(-1)){
    const touch=impact?.touch;
    if(!touch||side!==touch.hand)return {x:0,y:0};
    const f=Math.sin(Math.PI*Math.min(1,(age-impact.at)/.14));
    return {x:4*f,y:(Math.sin(touch.angle)*6-2)*f};
  }
  function paintAttack(impact){
    const t=(age-impact.at)/impactDuration;
    const {touch}=impact;
    if(!avatar&&touch&&t<.74){
      const flick=handFlick(touch.hand,impact);
      const hx=Math.round(x+touch.hand*(12+flick.x));
      const hy=Math.round(y-15+flick.y);
      ctx.fillStyle=colors.k;ctx.fillRect(hx-3,hy-3,6,6);
      ctx.fillStyle=colors.w;ctx.fillRect(hx-1,hy-1,3,3);
    }
    ctx.save();
    ctx.translate(Math.round(impact.x),Math.round(impact.y));
    ctx.rotate(touch?.angle||0);
    ctx.globalAlpha=1-t*t;
    if(touch){
      ctx.strokeStyle=colors.b;ctx.lineWidth=2;ctx.lineCap='round';
      ctx.beginPath();ctx.arc(-7,0,9,-1+t, .25+t);ctx.stroke();
    }
    for(const side of [-1,0,1]){
      ctx.fillStyle=side?colors.l:colors.o;
      ctx.fillRect(4+t*(side?4:8),side*(2+t*6)-1,2,2);
    }
    ctx.restore();
  }
  function paintBug(kind, cx, cy, facing, tick, feeding, knockedOut=false, state={}) {
    const alert=state.alert;
    const ink = '#172438', white = '#fffdf0';
    // One relaxed stride per 14px. The head dips and rises in single pixel steps.
    const phase = state.load?.phase ?? (kind==='roach' && state.runUntil>tick?2:1) * (tick-(state.departure?.at??0)) * 2 * Math.PI * pace[kind] / stride;
    const still = feeding || knockedOut || alert || state.departure?.walking===false;
    const step = still ? 0 : Math.round(Math.sin(phase));
    const dip = feeding ? Math.round(1 - Math.cos(tick * 6.5)) : 0;
    const bite = dip === 2 ? 1 : 0;
    const box = (x, y, w, h, color = ink) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    // Stepped silhouettes with a shadow along the lower edge.
    function lobe(x, y, w, h, color, shade, shine) {
      box(x + 2, y, w - 4, h);
      box(x, y + 2, w, h - 4);
      box(x + 1, y + 1, w - 2, h - 2);
      box(x + 3, y + 2, w - 6, h - 4, shade);
      box(x + 2, y + 3, w - 4, h - 6, shade);
      box(x + 3, y + 2, w - 6, h - 6, color);
      box(x + 2, y + 3, w - 4, h - 8, color);
      box(x + 3, y + 2, 3, 2, shine);
    }
    function legs(first, spacing) {
      for (let i = 0; i < 3; i++) {
        const x = first + i * spacing, swing = i === 1 ? -step : step;
        box(x, 3, 2, 5);
        box(x - 1 + swing, 8, 4, 2);
      }
    }
    function crossedEye(x, y) {
      box(x - 4, y - 3, 9, 7);
      box(x - 3, y - 4, 7, 9);
      box(x - 3, y - 3, 7, 7, white);
      for (const i of [-2, -1, 0, 1, 2]) {
        box(x + i, y + i, 1, 1);
        box(x - i, y + i, 1, 1);
      }
    }
    function head(y, color, shade, shine) {
      const x = 1 + bite;
      y += dip;
      lobe(x, y, 12, 12, color, shade, shine);
      if (knockedOut) {
        crossedEye(x + 7, y + 5);
        return;
      }
      box(x + 5, y + 3, 5, 5, white);
      box(x + 7, y + 4, 3, 4);
      box(x + 7, y + 4, 1, 1, white);
      box(x + 2, y + 7, 3, 2, '#ff9887');
      if (feeding) {
        box(x + 8, y + 9, 5, 2);
        box(x + 9, y + 10, 3, 1, bite ? white : '#ff775a');
        if (!bite) box(x + 8, y + 12, 4, 1);
      }
    }
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    // Turn the tail toward the robot without flipping the hornet's field of view.
    if(kind==='hornet' && alert)facing=-facing;
    ctx.scale(facing < 0 ? -1 : 1, 1);
    if (kind === 'aphid') {
      if(state.young){
        // Draw the paler nymph at native pixel size, with its feet on the same ledge.
        const bob=feeding?bite:step;
        for(const leg of [-5,-1,3])box(leg+step,7,2,3);
        box(-7,2,9,6);
        box(-6,1,7,8);
        box(-6,3,7,4,'#98d754');
        box(-5,2,5,4,'#d5f583');
        box(-5,3,2,1,white);
        box(-6,0,1,3);
        box(4,-1+bob,1,5);
        box(5,-2+bob,2,2);
        box(0,2+bob,7,6);
        box(1,1+bob,5,8);
        box(1,3+bob,5,4,'#c5ee73');
        box(2,3+bob,4,4,white);
        if(knockedOut){
          for(const i of [-1,0,1]){
            box(4+i,5+i,1,1);
            box(4-i,5+i,1,1);
          }
        }else box(4,4+bob,2,2);
      }else{
        const flying=!knockedOut && state.flight;
        const swell=!knockedOut && preparingBirth(state)
          ? Math.round(3*Math.sin(Math.PI*.65*(1-(state.birthAt-age)/birthPose))) : 0;
        const top=-7-swell+(flying?0:step);
        legs(-9,6);
        // Paired cornicles, pear-shaped abdomen, long antennae and translucent wings.
        box(-12,top-2,2,6);
        box(-14,top-3,3,3);
        box(-7,top-3,2,5);
        lobe(-13-swell,top,17+swell,15+swell,'#93d936','#339751','#e5ff84');
        box(-11,top+6,3,2,'#61b72b');
        box(-6,top+8,2,2,'#61b72b');
        if(flying){
          const up=Math.sin(tick*44)>0;
          lobe(-6,up?-14:-9,10,10,'#c7f9ee','#5fb9b8',white);
          lobe(-15,up?-12:-6,15,9,'#b2f4ed','#66c4ca',white);
        }
        box(4,-9+dip,2,6);
        box(2,-11+dip,3,3);
        box(9,-8+dip,2,5);
        box(11,-10+dip,3,3);
        head(-5,'#addf40','#419540','#e3ff99');
      }
    } else if (kind === 'worm') {
      for (let i = 0; i < 3; i++) {
        const x = -13 + i * 6, arch = still ? 0 : Math.round(1.5 * Math.sin(phase - i * 1.5));
        box(x + 2, 5, 4, 5);
        box(x + 3, 7, 2, 2, '#ffd457');
        lobe(x, -2 + arch, 10, 10, i === 1 ? '#aade46' : '#50dc83', '#12976b', '#e7ff87');
      }
      box(4 + bite, -8 + dip, 2, 5);
      box(2 + bite, -9 + dip, 4, 3);
      head(-5, '#83e55d', '#1aa26d', '#e9ff98');
    } else if (kind === 'ant') {
      legs(-8, 6);
      if(state.load)ctx.translate(0,cy-Math.round(cy)+state.load.bob);
      lobe(-13, -5 + (state.load?0:step), 11, 11, '#bb563e', '#733042', '#ffad65');
      lobe(-5, -2, 9, 9, '#dc6741', '#803446', '#ffc579');
      if(!state.load)for (const side of [-1, 1]) {
        const x = 6 + side * 3 + bite, y = -9 + dip + step * side;
        box(x, y, 2, 6);
        box(x + 2 * side - 1, y, 4, 2);
      }
      head(-5, '#d06a40', '#94353d', '#ffbb67');
    } else if (kind === 'snail') {
      function shell(left,top){
        lobe(left,top,17,16,'#ffb736','#e35430','#fff293');
        const spiral='#ad4326';
        box(left+5,top+5,7,2,spiral);
        box(left+4,top+6,2,5,spiral);
        box(left+5,top+10,6,2,spiral);
        box(left+9,top+8,2,3,spiral);
        box(left+7,top+8,2,1,spiral);
      }
      if(snailHidden(state)){
        shell(-9,-7);
        box(-7,8,15,2);
        box(5,4,4,5);
        box(6,5,2,2,'#65e8bc');
        ctx.restore();
        return;
      }
      box(-12 - step, 4, 24 + step, 5);
      box(-10, 8, 20, 2);
      box(-10 - step, 6, 20 + step, 2, '#65e8bc');
      shell(-13,-8+step);
      for (const x of knockedOut ? [3, 11] : [4, 10]) {
        const ey = -7 + dip + (x === 4 ? step : 0);
        box(x - 1, ey + 2, 2, 10);
        if (knockedOut) {
          crossedEye(x, ey + 2);
          continue;
        }
        box(x - 3, ey, 6, 6);
        box(x - 2, ey + 1, 4, 4, white);
        box(x, ey + 2, 2, 3);
      }
      box(2 + bite, 1 + bite, 11, 8);
      box(3 + bite, 3 + bite, 8, 4, '#65e8bc');
      box(5 + bite, 4 + bite, 3, 2, '#ff9977');
      box(10 + bite, 5 + bite, 3, 1 + bite);
    } else if (kind === 'bombardier') {
      const elapsed=alert?tick-alert.at:0;
      const braced=alert && (alert.fired || elapsed>=turnTime);
      if(alert && !alert.fired){
        // A small, outlined exclamation mark and a quick foreshortened turn.
        box(-3,-26,6,9);
        box(-3,-16,6,5);
        box(-1,-25,2,7,'#ffcc38');
        box(-1,-15,2,3,'#ffcc38');
        ctx.scale(.35+.65*Math.min(1,Math.abs(elapsed-turnTime)/.06),1);
      }
      legs(-9,6);
      const shell=braced?-10:-7+Math.abs(step);
      box(-15,shell+4,5,5);
      box(-14,shell+5,3,3,braced?'#f6ff9a':'#92d477');
      lobe(-13,shell,18,14,'#28726c','#154356','#83e9b4');
      for(const stripe of [-10,-5]){
        box(stripe,shell+3,2,4,'#ffe765');
        box(stripe+1,shell+7,2,4,'#ffa63a');
      }
      box(5+bite,-9+dip,2,6);
      box(6+bite,-10+dip,4,2);
      box(9+bite,-10+dip,2,2,'#ff8c36');
      head(-5, '#ff963b','#b6412c','#ffde88');
    } else if (kind === 'roach') {
      const down=state.downUntil>tick && !state.flight && !knockedOut;
      const chewing=feeding && !down && !knockedOut;
      const chew=chewing?Math.floor(tick*10)%2:0;
      const rust='#a34425',deep='#562637',gold='#ffad4a',red='#e86a2c',chest='#793127',cream=white;
      const run=(rows,color)=>{for(const [x,y,w=1,h=1] of rows)box(x,y,w,h,color)};
      // Rise first, then roll onto the back and rest the shell on the glyph.
      if(down){
        const turn=state.bumpAt==null?1:Math.max(0,Math.min(1,(tick-state.bumpAt-.04)/.12));
        const eased=turn*turn*(3-2*turn);
        ctx.translate(0,3*eased);
        if(turn<1)ctx.rotate((state.bumpSpin||1)*Math.PI*eased);
        else ctx.scale(-1,-1);
      }
      // Six legs alternate while walking and twitch while playing dead.
      const twitch=down?Math.round(Math.sin(tick*24)):chewing?chew:step;
      ctx.save();
      ctx.translate(twitch,0);
      run([[-9,4,2,4],[-10,8,3,1],[0,4,2,4],[1,7,2],[10,4,2,4],[11,7,3],[13,8,3]]);
      ctx.translate(-2*twitch,0);
      run([[-8,3,3,3],[-12,4,5,1],[-14,5,2,2],[-15,7,2,3],[-18,9,5,2],[-3,4,3,4],[-5,7,3,3],[-7,9,5,2],[4,4,2,4],[5,7,3,3],[6,9,5,2]]);
      ctx.restore();
      // Tail and folded wings
      run([[-19,-1,2,2],[-17,0,4,3],[-18,4,4,1],[-16,3,4,2],[-16,1,21,3],[-15,-1,20,6],[-13,-2,19,8],[-11,-3,17,9],[-9,-4,15,11],[-6,-5,12,11],[-3,-6,8,10]]);
      run([[-14,1,17,3],[-12,0,16,5],[-10,-1,14,6],[-8,-2,14,7],[-5,-3,10,8],[-2,-4,7,8]],deep);
      run([[-14,1,11,2],[-12,0,11,3],[-10,-1,10,3],[-8,-2,10,3],[-5,-3,7,3],[-2,-4,5,3]],rust);
      run([[-12,0,4],[-10,-1,4],[-8,-2,5],[-5,-3,5],[-2,-4,4]],red);
      run([[-8,-2,2],[-6,-3,4]],gold);
      run([[-10,4,2],[-7,3,2],[-4,2,2],[-6,4,1],[-1,3,2]],rust);
      if(state.flight && !down && !knockedOut && !feeding && !state.held){
        const up=Math.sin(tick*55)>0;
        lobe(-17,up?-15:-9,18,up?8:7,'#efd49c','#9e7048',cream);
        lobe(-6,up?-14:-8,11,up?9:7,'#ffe4ad','#b98550',cream);
      }
      // Collar
      run([[-3,-4,10,7],[-2,-5,10,8],[0,-6,7,8],[-4,-2,4,7],[-5,1,4,4]]);
      run([[-2,-2,5,6],[-1,-3,7,6],[1,-4,5,5],[-3,1,3,3]],chest);
      run([[-3,1,1,3],[-2,-2,1,3],[-1,-3,2],[1,-4,4]],gold);
      run([[-1,-2,3,2],[1,-3,3]],red);
      // The feelers sweep back only after the chase ends.
      const sweptBack=state.awakened && !(state.runUntil>tick);
      const feelers=[[6,-8,2,6],[7,-10,2,3],[8,-11,2,2],[9,-12,2,2],[11,-13,3,2],[14,-14,5,2],[19,-13,2],[21,-12,1],[10,-6,2,4],[11,-7,2,2],[13,-8,3,2],[16,-9,6,2],[22,-8,3],[25,-7,2],[27,-6,1,2]];
      for(const [i,[fx,fy,fw=1,fh=1]] of feelers.entries()){
        const wave=chewing?dip+Math.round(Math.sin(tick*12+i*.35)):0;
        box(sweptBack?16-fx-fw:fx,fy+wave,fw,fh);
      }
      // Face
      ctx.save();
      if(chewing)ctx.translate(chew,dip);
      run([[3,-5,9,12],[2,-4,11,10],[1,-3,13,8],[4,6,8,2]]);
      run([[4,-3,7,9],[3,-2,9,7]],chest);
      run([[4,-3,7,7],[3,-2,9,5]],rust);
      run([[4,-3,4],[3,-2,3],[4,-2,1,2]],red);
      run([[4,-3,2]],gold);
      if(knockedOut)crossedEye(9,0);
      else if(down){box(7,1,5,1,cream);box(8,0,4,1)}
      else{box(7,-2,5,5,cream);box(9,-2,3,5);box(9,-1,1,1,cream)}
      if(!knockedOut)box(4,2,3,2,'#ff9276');
      if(chewing){
        box(9,4,6,3+chew*2);
        box(10,5,4,1+chew*2,chew?cream:'#ff9276');
        box(13,7+chew,4,2);
        box(15,5+chew,3,1,red);
      }else run([[10,5,4],[9,4]]);
      ctx.restore();
    } else if (kind === 'beetle') {
      legs(-10, 6);
      const y = -8 + Math.abs(step);
      lobe(-13, y, 19, 16, '#ff493f', '#b52242', '#ffa961');
      box(-10, y + 7, 3, 3);
      box(-5, y + 4, 3, 3);
      box(-4, y + 10, 3, 3);
      box(7 + bite, -7 + dip, 2, 5);
      box(8 + bite, -8 + dip, 3, 3);
      head(-4, '#586083', '#36314e', '#929ac9');
    } else if (kind === 'hornet') {
      const black='#181a26',red='#f73623',shade='#ac1624',shine='#ff9464';
      const charge=alert?hornetCharge(alert,tick):0;
      if(alert){
        // Keep the warning upright even when aiming straight up or down.
        const top=cy<36?17:-35;
        const offset=Math.abs(alert.tilt)>1?15:0;
        box(offset-4,top-1,9,20,white);
        box(offset-3,top,7,11);box(offset-3,top+12,7,6);
        box(offset-2,top+1,5,9,red);box(offset-2,top+13,5,4,red);
        box(offset-1,top+1,2,4,shine);
        ctx.rotate(alert.tilt*ease((tick-alert.at)/.2));
      }
      // The needle slides out through a tapered, red-and-black abdomen.
      paintStinger(-stingerReach+Math.round(7*(1-charge)));
      box(-18,-2,15,5,black);
      box(-16,-4,12,9,black);
      box(-14,-5,10,11,black);
      box(-12,-6,7,13,black);
      for(const [left,height] of [[-16,2],[-12,4],[-7,4]]){
        box(left,-height,3,height*2+1,shade);
        box(left,-height,3,height*2-1,red);
        box(left,-height,2,1,shine);
      }
      // Pinched waist, jointed legs and two silvery wings above the stripes.
      box(-4,-1,7,3,black);
      box(-1,3,2,5,black);box(-3,7,4,2,black);
      box(4,4,2,5,black);box(5,8,4,2,black);
      lobe(-2,-6,10,12,'#3c3843',black,red);
      const high=!feeding && !knockedOut && Math.sin(tick*55)>0;
      lobe(-5,high?-15:-11,10,10,'#d5efff','#879dbb',white);
      lobe(-14,high?-14:-10,15,high?9:8,'#aed6e7','#6e8ca9',white);
      box(6,-10+dip,2,6,black);box(5,-11+dip,3,2,black);
      box(10,-9+dip,2,5,black);box(11,-10+dip,3,2,black);
      ctx.translate(2,0);
      head(-5,red,shade,shine);
      if(!knockedOut)box(4+bite,-3+dip,2,5,black);
    } else if (kind === 'fly') {
      const high = !still && Math.sin(phase * 2) > 0;
      const wingY = feeding ? -6 - bite : high ? -9 : -6;
      ctx.translate(0, still ? 0 : Math.round(Math.sin(tick * 5)));
      box(-6, 5, 2, 4);
      box(-8, 8, 3, 1);
      box(1, 5, 2, 4);
      box(3, 8, 2, 1);
      lobe(-4, -9, high ? 9 : 13, 10, '#82cffc', '#6285db', white);
      lobe(-12, -2, 17, 10, '#9365f4', '#5543b5', '#c7a5ff');
      box(-7, 0, 2, 6, '#4b3998');
      box(-3, 0, 2, 6, '#4b3998');
      lobe(-13, wingY, high ? 11 : 14, 9, '#99f2ff', '#55a0f3', white);
      head(-5, '#8f7aff', '#493798', '#cdc0ff');
    }
    ctx.restore();
  }
  function paintFallen(){
    for(const fallen of knockouts)paintKnockout(fallen);
  }
  function paintKnockout(fallen){
    const {kind,x,y,facing,spin,at}=fallen;
    const t=Math.min(1,(age-at)/.18);
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    // Finish the half-turn early so the inverted pose stays readable.
    if(t<1)ctx.rotate(spin*Math.PI*t*(2-t));
    else ctx.scale(-1,-1);
    paintBug(kind,0,0,facing,at,false,true,fallen);
    ctx.restore();
  }
  function reset(){
    restart(true);
  }
  function restart(fresh=!dead,focus=true){
    card.hidden=recovery.hidden=true;release();
    if(focus){
      canvas.focus({preventScroll:true});
      lastInputAt=performance.now();
      restoreHint=false;
    }
    quip=null;
    if(fresh){
      restore();
      impacts.length=blasts.length=0;score=eaten=nextBug=0;lastAttack='';
    }
    dead=false;keys.clear();grace=0;dir=1;
    if(dirty){sx=scrollX;sy=scrollY;scan()}
    spawn(bugs);
    cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(frame);
    instance.onRound?.(fresh?'restart':'revive',age);
  }
  function draw(){
    ctx.clearRect(0,0,W,H);
    handle.hidden=dead;
    for(const bug of bugs){
      if(!bug.handle){
        bug.handle=makeHandle(36,26);
        bindHandle(bug.handle,bug);
        bug.handle.hidden=false;
      }
      bug.handle.style.transform='translate('+Math.round(bug.x-18)+'px,'+Math.round(bug.y-13)+'px)'+(bug.young?' scale(.68)':'');
    }
    while(splashes.length && age-splashes[0].at>=splashDuration)splashes.shift();
    for(const wave of splashes)paintWater(wave);
    paintEffects();
    for(const blast of blasts)paintGas(blast);
    for(const p of loads)drawLoad(p);
    for(const bug of bugs)drawBug(bug);
    if(dead){paintFallen();return}
    handle.style.transform='translate('+Math.round(x-20)+'px,'+Math.round(y-34)+'px)';
    if(show){
      ctx.fillStyle='#0ac7b785';
      for(const p of platforms)if(p!==ground)ctx.fillRect(p.a,p.h-2,p.b-p.a,2);
    }
    ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(dir,1);
    if(drag)paintJets();
    const run=ground&&Math.abs(vx)>10, stride=run?Math.round(Math.sin(age*24)*3):0;
    const bob=ground?(run?Math.abs(stride)>1?1:0:Math.sin(age*4)>0?1:0):0;
    if(avatar)drawAvatar(stride,bob);
    else{
      ctx.shadowColor='#ffffff';ctx.shadowBlur=0;
      for(const side of [-1,1]){
        const foot=side*(5+stride), lift=drag?0:ground?(stride*side>1?2:0):(side===1?4:0);
        ctx.fillStyle=colors.k;ctx.fillRect(foot-4,-6-lift,9,6);
        ctx.fillStyle=colors.b;ctx.fillRect(foot-2,-4-lift,5,2);
      }
      sprite.forEach((row,j)=>[...row].forEach((c,i)=>{
        if(colors[c]){ctx.fillStyle=colors[c];ctx.fillRect(i*2-15,j*2-32+bob,2,2)}
      }));
    }
    if(flash>0){
      ctx.fillStyle=colors.l;
      for(const s of [-1,1])ctx.fillRect(s*(20-flash*42),-10+flash*48,4,3);
    }
    ctx.restore();
    for(const hit of impacts)paintAttack(hit);
    paintFallen();
    paintQuip();
  }
  let last=performance.now();
  function frame(now){
    if(!host.isConnected)return stop();
    // Use elapsed time even when physics is paused or the tab was inactive.
    if(dead){
      if(now>=reviveAt)return restart(false,false);
      recoveryBorder.style.strokeDashoffset=100*((reviveAt-now)/reviveDelayMs-1);
    }
    // Held controls count as activity. Automatic movement and revival do not.
    if(!card.hidden||press||keys.size||drag||heldBug)lastInputAt=now;
    else if(!dead&&now-lastInputAt>=idleDelayMs)restoreHint=true;
    if(!card.hidden||press){
      last=now;raf=requestAnimationFrame(frame);return;
    }
    // Scripted value changes can toggle the hint without an input event.
    if(!dirty&&fields.size&&now-lastFieldCheck>150){
      lastFieldCheck=now;
      for(const [el,shown] of fields){
        if(el.matches(':placeholder-shown')!==shown){dirty=true;break}
      }
    }
    if(dirty&&now-lastScan>65){
      if(ground&&!ground.fixed&&!ground.motion&&!loads.includes(ground)){x+=sx-scrollX;y+=sy-scrollY}
      sx=scrollX;sy=scrollY;
      scan();lastScan=now;
      if(!dead){
        if(drag){x=Math.min(x,W-15);y=Math.min(y,H-1)}
        else if(y>=H)drown();else if(y<32)spawn(bugs);
      }
    }else updateMotion();
    let dt=Math.min(.05,(now-last)/1000);last=now;
    while(dt>0){
      const t=Math.min(dt,1/120);
      const oldX=x,oldY=y;
      if(dead||drag)age+=t;else step(t);
      advanceBug(oldX,oldY,t);
      effects(t);
      dt-=t;
    }
    draw();raf=requestAnimationFrame(frame);
  }
  const changes=new MutationObserver(()=>dirty=true);
  // Injected stylesheet rules can move text without mutating the DOM or
  // resizing the document. Observe the resulting shifts where supported.
  let shifts;
  if(window.PerformanceObserver?.supportedEntryTypes?.includes('layout-shift')){
    shifts=new window.PerformanceObserver(()=>dirty=true);
    shifts.observe({type:'layout-shift'});
  }
  const size=new ResizeObserver(()=>{
    if(host.clientWidth!==W||host.clientHeight!==H)resize();
    dirty=true;
  });
  function stop(){
    instance.onRound?.('stop',age);
    iconChanges.disconnect();
    shifts?.disconnect();
    release();restore();
    CSS.highlights.delete(name);
    document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==sheet);
    controller.abort();changes.disconnect();size.disconnect();cancelAnimationFrame(raf);host.remove();delete window[slot];
  }
  const instance=window[slot]={reset,restart,stop,setUpdate,
    get elapsed(){return age},get score(){return score},get eaten(){return eaten},get state(){return dead?'dead':'playing'}};
  resize();scan();spawn();
  on('keydown',input);on('keyup',input);const suspend=()=>{keys.clear();clearKeycaps();release();resetJumps()};
  on('blur',e=>{if(e.target===window)suspend()});
  on('visibilitychange',()=>{if(document.hidden)suspend()});
  on('pagehide',event=>{if(event.isTrusted&&!event.persisted)instance.onRound?.('stop',age)});
  on('scroll',()=>{dirty=true;resetJumps()});on('resize',resize);on('load',()=>dirty=true);
  for(const type of ['transitionrun','transitionend','transitioncancel','animationstart','animationend','animationcancel']){
    on(type,e=>{
      if(!e.propertyName || /^(transform|translate|opacity|width|height|max-width|max-height|flex-basis)$/.test(e.propertyName))dirty=true;
    });
  }
  for(const type of ['focusin','focusout','input','transitionend']){
    on(type,({target})=>{
      if(type==='focusin'&&editing(target))keys.clear();
      if(fields.has(target) && (type!=='input'||target.matches(':placeholder-shown')!==fields.get(target)))dirty=true;
    });
  }
  size.observe(document.documentElement);size.observe(host);
  raf=requestAnimationFrame(frame);
};
void 0;
