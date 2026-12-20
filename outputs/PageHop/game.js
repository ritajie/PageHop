// Standalone demos and the injected game use the same browser preferences.
window.__pageHopLanguage=()=>{
  const nav=window.navigator;
  const supported=tag=>/^(en|zh)(?:[-_]|$)/i.exec(tag)?.[1].toLowerCase();
  const preferred=[window.chrome?.i18n?.getUILanguage?.(),nav?.language,...(nav?.languages||[])];
  return preferred.map(supported).find(Boolean) || supported(nav?.systemLanguage) ||
    supported(Intl.DateTimeFormat().resolvedOptions().locale) || 'zh';
};
window.__pageHopStart = ({idle=false}={}) => {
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
    const urls=links.filter(l=>!l.media||matchMedia(l.media).matches)
      .sort((a,b)=>iconRank(a)-iconRank(b))
      .map(l=>l.href).filter(url=>/^(https?:|data:image\/|blob:)/i.test(url));
    if(/^https?:$/.test(location.protocol))urls.push(location.origin+'/favicon.ico');
    const key=JSON.stringify(urls);
    if(key===iconKey)return;
    iconKey=key;
    const request=++iconRequest;
    const candidates=[...new Set(urls)].slice(0,8);
    let best=null;
    function load(){
      if(request!==iconRequest||controller.signal.aborted)return;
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
  CSS.highlights.set(name,holes);
  const segments=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  const shots=[], bits=[];
  let cooldown=0;
  function restore(){
    while(bugs.length)disappear(bugs[bugs.length-1]);
    knockouts.length=0;
    for(const anim of eatenIcons.values())anim.cancel();
    eatenIcons.clear();
    holes.clear();cuts.clear();shots.length=bits.length=0;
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
    if(!hit)return false;
    for(const bug of bugs){
      const range=bug.target?.range;
      if(range?.startContainer===n && range.startOffset===hit.startOffset)releaseBite(bug);
    }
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
    W=host.clientWidth||innerWidth;H=host.clientHeight||innerHeight;
    canvas.width=Math.round(W*devicePixelRatio);
    canvas.height=Math.round(H*devicePixelRatio);
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    updateIcon();
    dirty=true;
  }
  const probeLine=document.createElement('div');
  probeLine.style.cssText='all:initial;position:absolute;visibility:hidden;white-space:pre;line-height:normal';
  root.append(probeLine);
  // A placeholder has no text node. Measure its visible run in the overlay,
  // leaving the input and its value untouched.
  const placeholderProbe=document.createElement('div');
  placeholderProbe.style.cssText='all:initial;position:absolute;left:0;top:0;visibility:hidden;white-space:pre';
  root.append(placeholderProbe);
  function* placeholderRects(el,css,r,range){
    const multiline=el.tagName==='TEXTAREA';
    const text=multiline?el.placeholder:el.placeholder.replace(/[\r\n]/g,'');
    if(!text.trim())return;
    const hint=getComputedStyle(el,'::placeholder');
    if(hint.opacity==='0'||hint.visibility==='hidden'||/^rgba\(.*, 0\)$/.test(hint.color))return;
    const inset=side=>parseFloat(css['padding'+side])+parseFloat(css['border'+side+'Width'])+
      (parseFloat(hint['padding'+side])||0);
    const left=r.left+inset('Left'),right=r.right-inset('Right');
    const top=r.top+inset('Top'),bottom=r.bottom-inset('Bottom');
    if(right<=left||bottom<=top)return;
    const style=placeholderProbe.style;
    style.width=(right-left)+'px';
    style.whiteSpace=multiline?css.whiteSpace:'pre';
    style.overflowWrap=multiline?css.overflowWrap:'normal';
    style.lineHeight=multiline?css.lineHeight:'normal';
    for(const key of ['direction','textAlign','textIndent'])style[key]=css[key];
    for(const key of ['fontFamily','fontSize','fontStyle','fontWeight','fontStretch','letterSpacing','wordSpacing','textTransform'])style[key]=hint[key];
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
  const fields=new Map();
  let lastFieldCheck=-Infinity;
  function scan(){
    dirty=false;
    fields.clear();
    for(const [node,list] of cuts){
      if(!node.isConnected||list.some(r=>r.collapsed||r.startContainer!==node||r.endContainer!==node)){
        for(const r of list)holes.delete(r);
        cuts.delete(node);
      }
    }
    const next=[];
    const range=document.createRange();
    const html=document.documentElement,body=document.body;
    let bodyOverflowOnViewport=false;
    // Walk visible subtrees, preserving wrapped lines as separate ledges.
    function visit(el, left, top, right, bottom, fixed, flow){
      if(el===host || eatenIcons.has(el) || next.length>3500 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD)$/.test(el.tagName)) return;
      const r=el.getBoundingClientRect();
      const css=getComputedStyle(el);
      if(css.display==='none'||css.opacity==='0'||css.contentVisibility==='hidden') return;
      fixed ||= css.position==='fixed'||css.position==='sticky';
      if(!flow || !['inline','contents'].includes(css.display) || el.matches('button,[role="button"]'))flow=el;
      const visible=css.visibility==='visible';
      const nearby=r.right>left && r.left<right && r.bottom>top && r.top<bottom;
      function add(rect,node,icon=false,space=false){
        let a=Math.max(left,rect.left),b=Math.min(right,rect.right);
        const h=rect.top+(icon?0:rect.height*.1);
        if(b-a<=0 || rect.height<1 || h<top || h>=bottom)return;
        if(icon && b-a<minIconWidth){
          const center=(a+b)/2;
          a=Math.max(0,Math.min(W-minIconWidth,center-minIconWidth/2));
          b=Math.min(W,a+minIconWidth);
        }
        next.push({a,b,h,node,icon,fixed,flow,space,paragraph:el.closest("p"),top:rect.top,bottom:rect.bottom,start:range.startOffset,end:range.endOffset});
      }
      if(el.tagName==='INPUT'||el.tagName==='TEXTAREA'){
        if(visible && nearby && el.placeholder){
          const shown=el.matches(':placeholder-shown');
          fields.set(el,shown);
          if(shown)for(const line of placeholderRects(el,css,r,range))add(line,el);
        }
        return;
      }
      if(visible && nearby && !el.matches('button,a,select')){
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
      // Root overflow applies to the viewport. With visible overflow on html,
      // the viewport takes body's overflow instead, unless containment intervenes.
      // Both boxes can have zero height above an absolutely positioned app.
      if(el===html){
        bodyOverflowOnViewport=css.overflowX==='visible' && css.overflowY==='visible' && css.contain==='none';
      }else if(css.display!=='contents' && !(el===body && bodyOverflowOnViewport && css.contain==='none')){
        if(css.overflowX!=='visible'){left=Math.max(left,r.left);right=Math.min(right,r.right)}
        if(css.overflowY!=='visible'){top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom)}
        if(right<=left||bottom<=top) return;
        if(!nearby && r.height>0 && r.width>0 && el!==body) return;
      }
      for(let n=el.firstChild;n;n=n.nextSibling){
        if(n.nodeType===1) visit(n,left,top,right,bottom,fixed,flow);
        else if(visible && n.nodeType===3 && n.length){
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
              for(const line of range.getClientRects())add(line,n,false,space);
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
    // Placeholder ledges support walking but have no page text to shoot.
    glyphs=next.filter(p=>!p.space && !fields.has(p.node));
    platforms=joinTextLines(next);
    if(ground){
      // A rescan can happen mid-stride, while neither side is under our centre.
      const crossing=!overlaps(ground);
      ground=platforms.find(p=>(p.node===ground.node || (!p.icon&&!ground.icon&&p.flow===ground.flow)) &&
        Math.abs(p.h-y)<3 && (overlaps(p) || (crossing && p.node===ground.node && p.a===ground.a && p.b===ground.b))) || null;
    }
    if(ground)y=ground.h;
    syncBug(next);
  }
  const gravity=1600;
  const strideWidth=20, edgeGrace=.09;
  let jumpHeight=48,knockback=0;
  const overlaps=p=>x>=p.a && x<p.b;
  // Keep walking over a short break in the same row. The gap stays open
  // for jumps, deliberate drops and landings from above.
  function walkAcross(from){
    if(from.icon || !vx)return null;
    const right=x>=from.b;
    const next=platforms.find(p=>!p.icon && p.h>=33 && Math.abs(p.h-from.h)<3 &&
      (right ? p.b>x && p.a<=from.b+strideWidth : p.a<=x && p.b>=from.a-strideWidth));
    if(!next)return null;
    return overlaps(next) ? next : from;
  }
  function spawn(avoid=[]){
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
  const english=window.__pageHopLanguage()==='en';
  let elapsed=0,startedAt=idle?null:performance.now();
  function activeMs(){
    return elapsed+(dead||startedAt===null?0:performance.now()-startedAt);
  }
  let greeting=null;
  function positionGreeting(){
    const w=greeting.offsetWidth,h=greeting.offsetHeight;
    greeting.style.left=Math.max(6,Math.min(W-w-6,x-w/2))+'px';
    greeting.style.top=(y-40-h>=6?y-40-h:y+7)+'px';
  }
  function waitForActivity(){
    greeting=document.createElement('div');
    greeting.lang=english?'en':'zh-CN';
    greeting.setAttribute('role','status');
    greeting.style.cssText='position:absolute;width:max-content;max-width:calc(100% - 12px);box-sizing:border-box;padding:6px 10px;border:1px solid #1724381f;border-radius:9px;background:#fff9eaf5;color:#465365;font:500 12px/1.5 system-ui,sans-serif;text-align:center;direction:ltr';
    greeting.textContent=english?'You’ve been idle for a minute, so I hopped in!':'你有一分钟没动了，路小跳来啦！';
    root.append(greeting);
    positionGreeting();
    const firstInput=new AbortController();
    const wake=event=>{
      if(event.isTrusted)startClock();
    };
    for(const type of ['keydown','keyup','pointermove','pointerdown','pointerup','mousemove','mousedown','mouseup','click','wheel']){
      window.addEventListener(type,wake,{capture:true,passive:true,signal:firstInput.signal});
    }
    controller.signal.addEventListener('abort',()=>firstInput.abort(),{once:true});
    function startClock(){
      firstInput.abort();
      greeting.remove();
      greeting=null;
      startedAt=performance.now();
    }
    return startClock;
  }
  function seconds(ms=activeMs()){
    return ms>0&&ms<1000?(english?'<1':'不到 1'):String(Math.floor(ms/1000));
  }
  const quips=english?{
    any:[
      'That went faster than you thought.', 'Does this count as a coffee break?',
      'Should we put that on the timesheet?', 'Just one more jump, right?',
      'Want another ten seconds?', 'The clock caught you.',
      'Let’s call it a loading screen.', 'Still waiting for that build?',
      'You earned this break.', 'Another bug caught!',
      'Time flies when you hop.', 'A little break never hurt.',
      'Are we calling this a test run?', 'Nobody saw that, right?',
      'Nice catch!', 'That bug took a tumble.', 'Your secret is safe with me.'
    ],
    start:['The clock just started!', 'That barely counts.', 'Still under ten seconds.', 'Already checking the time?'],
    short:['So much for just ten seconds.', 'Still under half a minute.', 'Only {half}s to the 30s mark.', 'Still warming up?'],
    half:['Half a minute gone already.', 'Just {next}s to a full minute.', 'That was the warm-up.', 'Still under a minute!'],
    minute:['Did your one-minute trial renew?', 'Where did that minute go?', 'Only {next}s to two minutes.', 'That first minute flew by.'],
    minutes:['Faster than a meeting, right?', 'Just {next}s to {more} minutes.', 'So “a moment” lasts {min} minutes.', 'That’s {min} minutes on the clock.'],
    long:['Your five-minute break is up.', 'Wasn’t it just five minutes?', 'Another {next}s makes {more} minutes.', 'My turn for a break?'],
    seven:['Your coffee should be cool now.', 'Five minutes plus a bonus round.', 'Only {ten}s to ten minutes.', 'Still warming up after {min} minutes?'],
    nine:['Just {ten}s to double digits.', 'Nine minutes rounds up to ten.', 'The bell rings in {ten}s.', 'Nine minutes already?'],
    ten:['Time for class again?', 'Who said “just a second”?', 'Two five-minute breaks in a row.', 'Did you drink that coffee yet?'],
    twelve:['That’s about three songs.', 'Only {quarter}s to a quarter hour.', 'Did you snooze the timer?', 'That break got an extension.'],
    fourteen:['Just {quarter}s to a quarter hour.', 'Still under fifteen minutes!', 'Fourteen minutes or fourteen seconds?', 'Almost three five-minute breaks.'],
    fifteen:['Stand-up should be over by now.', 'That was enough time for a nap.', 'Three five-minute breaks!', 'A quarter of an hour flew by.'],
    seventeen:['Is your tea still warm?', 'Only {twenty}s to twenty minutes.', 'That nap would be over by now.', 'A long fifteen minutes, huh?'],
    nineteen:['Just {twenty}s to twenty minutes.', 'Still under twenty!', 'Remember the first second?', 'Ready for minute twenty?'],
    twenty:['A third of an hour already.', 'That’s a whole sitcom episode.', 'Time to stretch your legs?', 'Four five-minute breaks!'],
    twentyTwo:['Just {tomato}s to a Pomodoro.', 'Impressive focus for {min} minutes.', 'Enough time for a walk around the block.', 'Only {remaining} to half an hour.'],
    twentyFive:['A whole Pomodoro spent hopping.', 'Time for a break from your break?', 'Just {remaining} to half an hour.', 'Give your eyes a rest.'],
    almost:['Only {left}s to half an hour.', 'Still under thirty minutes!', 'Almost six five-minute breaks.', 'Another ten seconds?']
  }:{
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
    if(ms>1800000)return english?'Over half an hour! Back to work?':'划水超过半小时了，给工作留点时间吧！';
    if(ms===1800000)return english?'Exactly half an hour. Right on time.':'整整半小时，一秒都不差。';
    const s=Math.floor(ms/1000), min=Math.floor(s/60);
    const stage=stages.find(([end])=>s<end)[1];
    const fresh=list=>list.filter(line=>!recent.includes(line));
    const specific=fresh(quips[stage]), general=fresh(quips.any);
    const pool=specific.length && (!general.length || Math.random()<.75)?specific:general;
    const line=pool[Math.floor(Math.random()*pool.length)];
    recent.push(line);
    if(recent.length>16)recent.shift();
    const left=1800-s;
    const remaining=english?Math.floor(left/60)+'m'+(left%60?' '+left%60+'s':''):
      Math.floor(left/60)+'分'+(left%60?left%60+'秒':'钟');
    const values={half:30-s,next:60-s%60,min,more:min+1,ten:600-s,quarter:900-s,
      twenty:1200-s,tomato:1500-s,left,remaining};
    return line.replace(/\{(\w+)\}/g,(_,key)=>values[key]);
  }
  function celebrate(){
    const ms=activeMs(),s=seconds(ms);
    const time=english?'Break time · '+s+'s':'划水 '+s+' 秒';
    quip={time,text:timeJoke(ms),at:performance.now()};
  }
  const quipHeight=42;
  function quipTop(){
    const above=y-32-7-quipHeight;
    return above>=4 ? above : y+7;
  }
  function paintQuip(){
    if(!quip)return;
    // Keep the speech bubble clear of the tumble, especially after an upward hit.
    if(knockouts.length){quip.at=performance.now();return}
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
    if(!card.hidden){
      if(e.type==='keydown'&&e.code==='Escape'){
        e.preventDefault();e.stopImmediatePropagation();card.hidden=true;
      }
      return;
    }
    const action=actions[e.code];
    if(!action || (dead && action!=='reset' && action!=='exit'))return;
    if(e.type==='keyup'){
      if(!keys.delete(e.code))return;
    }else{
      const target=e.composedPath()[0];
      if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing|| (action!=='exit' && (target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))))return;
      keys.add(e.code);
      if(!e.repeat){
        if(action==='exit')stop();
        if(action==='jump')buffer=.13;
        if(action==='down'&&ground){jumpHeight=2*paragraphHeight();ground=null;grace=0;drop=.07;vy=105}
        if(action==='platform'){show=!show}
        if(action==='shoot')fire();
        if(action==='reset')restart();
      }
    }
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
      else {jumpHeight=2*paragraphHeight();grace=edgeGrace}
      ground=support;
    }
    grace=ground ? edgeGrace : grace-dt;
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
    // Ease into gravity only after walking off an edge. Jumping and
    // pressing Down clear grace, so their trajectories stay unchanged.
    const acceleration=gravity*(1-Math.max(0,grace)/edgeGrace);
    vy=Math.min(950,vy+acceleration*dt);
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
    elapsed=activeMs();quip=null;
    impact=null;
    for(const bug of bugs)if(bug.alert){
      if(bug.target)bug.facing=bug.alert.side;
      bug.alert=null;
    }
    dead=true;waterTime=0;ground=null;
    keys.clear();shots.length=0;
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
  function makeHandle(width,height){
    const el=document.createElement('div');
    el.style.cssText='position:absolute;top:0;left:0;pointer-events:auto;touch-action:none;user-select:none;cursor:grab';
    el.style.width=width+'px';el.style.height=height+'px';
    el.hidden=true;
    root.append(el);
    return el;
  }
  const handle=makeHandle(40,36);
  const repo=document.createElement('a');
  repo.id='repo';
  repo.href='https://github.com/ritajie/PageHop';
  repo.target='_blank';
  repo.rel='noopener noreferrer';
  repo.title=english?'View PageHop on GitHub':'在 GitHub 查看路小跳';
  repo.setAttribute('aria-label',repo.title);
  repo.draggable=false;
  const svgNS='http://www.w3.org/2000/svg';
  const mark=document.createElementNS(svgNS,'svg');
  mark.setAttribute('viewBox','0 0 24 24');
  mark.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svgNS,'path');
  path.setAttribute('d','M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.385-1.335-1.754-1.335-1.754-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12');
  mark.append(path);
  repo.append(mark);
  const closeButton=document.createElement('button');
  closeButton.id='dismiss';
  closeButton.type='button';
  closeButton.setAttribute('aria-label',english?'Dismiss card':'收起卡片');
  const cross=document.createElementNS(svgNS,'svg');
  cross.setAttribute('viewBox','0 0 18 18');
  cross.setAttribute('aria-hidden','true');
  const strokes=document.createElementNS(svgNS,'path');
  strokes.setAttribute('d','M4 4L14 14M14 4L4 14');
  cross.append(strokes);
  closeButton.append(cross);
  const card=document.createElement('section');
  card.id='hop';
  card.hidden=true;
  card.lang=english?'en':'zh-CN';
  card.setAttribute('aria-label',english?'PageHop game info':'路小跳游戏信息');
  const cardSheet=new CSSStyleSheet();
  cardSheet.replaceSync(`
    #repo,#dismiss{position:absolute;top:8px;display:grid;place-items:center;width:30px;height:30px;
      padding:0;border:0;border-radius:50%;background:transparent;color:#616c77;cursor:pointer}
    #repo{left:7px}
    #repo svg{width:14px;height:14px;fill:currentColor}
    #dismiss{right:7px}
    #dismiss svg{width:18px;height:18px;stroke:currentColor;stroke-width:2;stroke-linecap:round}
    :is(#repo,#dismiss):is(:hover,:focus-visible){color:#172438;background:#17243810}
    #hop{position:absolute;box-sizing:border-box;width:164px;padding:14px;
      max-width:calc(100% - 16px);max-height:calc(100% - 16px);overflow:auto;
      background:#fff9ea;color:#172438;pointer-events:auto;border-radius:14px;
      box-shadow:0 6px 24px #17243825;border:1px solid #17243818;direction:ltr;
      text-align:center;font:500 12px/1.5 system-ui,sans-serif}
    #hop time{display:block;font:700 25px/1.3 system-ui,sans-serif;
      font-variant-numeric:tabular-nums;margin:1px 0 12px}
    #stop{width:100%;padding:8px;background:#172438;color:white;border:0;
      border-radius:9px;font:600 14px system-ui;cursor:pointer}
    #stop:hover{background:#29405e}
  `);
  root.adoptedStyleSheets=[cardSheet];
  root.append(card);
  const duration=document.createElement('time');
  const stopButton=document.createElement('button');
  stopButton.id='stop';
  stopButton.type='button';
  stopButton.textContent=english?'Stop game':'停止游戏';
  stopButton.onclick=stop;
  closeButton.onclick=()=>{
    card.hidden=true;
    canvas.focus({preventScroll:true});
  };
  card.append(english?'Break time':'划水时间',repo,closeButton,duration,stopButton);
  let cardAnchor=handle;
  function positionCard(){
    const bug=cardAnchor===handle?null:cardAnchor;
    const cx=bug?bug.x:x,cy=bug?bug.y:y-16;
    const w=card.offsetWidth,h=card.offsetHeight;
    const side=cx+30+w<=W-8?cx+30:cx-30-w>=8?cx-30-w:null;
    const top=side!==null?cy-h/2:cy-26-h>=8?cy-26-h:cy+26;
    card.style.left=Math.max(8,Math.min(W-w-8,side??cx-w/2))+'px';
    card.style.top=Math.max(8,Math.min(H-h-8,top))+'px';
  }
  function updateDuration(){
    const total=Math.floor(activeMs()/1000);
    if(duration.dateTime==='PT'+total+'S')return;
    const fields=[Math.floor(total/60)%60,total%60];
    if(total>=3600)fields.unshift(Math.floor(total/3600));
    duration.dateTime='PT'+total+'S';
    duration.textContent=fields.map(v=>String(v).padStart(2,'0')).join(':');
  }
  function toggleCard(anchor){
    card.hidden=!card.hidden && cardAnchor===anchor;
    cardAnchor=anchor;
    if(card.hidden)return;
    keys.clear();buffer=0;
    updateDuration();
    positionCard();
  }
  on('pointerdown',e=>{
    if(!card.hidden&&!e.composedPath().some(el=>el===card||el===handle||bugs.some(b=>b.handle===el)))card.hidden=true;
  });
  on('resize',()=>{if(!card.hidden)positionCard()});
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
        bug.held=pointer;
        bug.departure=null;
        bug.alert=bug.flight=bug.ledge=null;
        bug.falling=false;
      }else{
        drag=pointer;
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
    const {el,id}=pointer,click=!!press;
    press=drag=null;
    if(el.hasPointerCapture(id))el.releasePointerCapture(id);
    el.style.cursor='grab';
    if(click)return;
    buffer=0;
    // A drop just inside a line should land on its top edge.
    if(dirty){sx=scrollX;sy=scrollY;scan()}
    if(pointer.bug){
      const bug=pointer.bug;
      heldBug=bug.held=null;
      bug.scrollX=sx;bug.scrollY=sy;
      wander(bug);
      if(bug.kind!=='fly'){
        bug.ledge=bugLanding(bug);
        if(bug.ledge)bug.y=bug.ledge.h-foot;
        else{fall(bug);bug.waitUntil=age}
      }
      return;
    }
    jumpHeight=2*paragraphHeight();
    const ledge=platforms.filter(p=>p.h>=33&&overlaps(p)&&p.h<=y+4&&p.h>=y-18).sort((a,b)=>Math.abs(a.h-y)-Math.abs(b.h-y))[0];
    if(ledge){ground=ledge;y=ledge.h;flash=.14}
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
  const types=['worm','ant','snail','beetle','fly','bombardier','aphid'];
  const eatenIcons=new Map();
  const bugs=[], knockouts=[];
  let impact=null, gas=null, score=0, eaten=0, nextBug=0, lastAttack='';
  let food=[], ledges=[];
  const choose=list=>list[Math.floor(Math.random()*list.length)];
  const pace={snail:8,worm:14,beetle:18,ant:24,fly:42,bombardier:17,aphid:10};
  const avoidRadius=82, sight=120, turnTime=.12, sprayTime=.30;
  const contactRadius=23, urgentRange=36;
  const biteTime=30, respawn=.72, dropChance=.1, foot=9;
  const colonyLimit=12, birthPose=.95, stride=14;
  const nextBirth=()=>age+18+Math.random()*6;
  const canBreed=bug=>bug.kind==='aphid' && !bug.young && bug.ledge && !bug.target && !bug.departure;
  const preparingBirth=bug=>canBreed(bug) && bugs.length<colonyLimit && age>=bug.birthAt-birthPose;
  const knockoutGravity=1120;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const covers=(p,cx)=>p.a<=cx && cx<p.b;
  const sameLine=(a,b)=>a.icon||b.icon ? a.node===b.node :
    a.flow===b.flow && Math.abs(a.h-b.h)<3;

  function bugLanding(bug){
    if(bug.kind==='fly')return null;
    const feet=bug.y+foot;
    let best=null;
    for(const p of ledges){
      if(!covers(p,bug.x) || p.h>feet+10 || bug.y>p.bottom)continue;
      if(!best || Math.abs(p.h-feet)<Math.abs(best.h-feet))best=p;
    }
    return best;
  }
  function wander(bug){
    // Leave a short walk and the full birth animation after an overdue meal.
    if(bug.kind==='aphid' && !bug.young)bug.birthAt=Math.max(bug.birthAt,age+3+birthPose);
    bug.hungryAt=age+4+Math.random()*4;
    bug.waitUntil=age+.25;
    bug.flight=null;
    bug.falling=false;
    bug.corner=0;
  }
  function fall(bug){
    bug.ledge=null;
    bug.alert=null;
    bug.falling=true;
    bug.vy=0;
  }
  function disappear(bug){
    if(press?.bug===bug)release();
    releaseBite(bug);
    bug.handle?.remove();
    if(cardAnchor===bug)cardAnchor=handle;
    bugs.splice(bugs.indexOf(bug),1);
    nextBug=age+respawn;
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
    return targetRect(t)?t:null;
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
      return p.h>34 && p.bottom<=H && p.b>12 && p.a<W-12 && el && !fields.has(p.node) && !el.isContentEditable &&
        !el.closest('button,textarea,input,select,[contenteditable]');
    });
    food=paths.filter(p=>!p.space);
    ledges=joinTextLines(paths);
    for(let i=bugs.length-1;i>=0;i--)syncPosition(bugs[i]);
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
    if(bug.kind==='fly'||bug.flight||bug.falling)return;
    const old=bug.ledge;
    bug.ledge=ledges.find(p=>covers(p,bug.x) && Math.abs(p.h-bug.y-foot)<3 &&
      (old.icon?p.node===old.node:!p.icon&&p.flow===old.flow));
    if(bug.ledge)bug.y=bug.ledge.h-foot;
    else if(bug.departure)relocate(bug);
    else if(!bug.target)fall(bug);
    else bug.ledge=old; // Finish the current bite even when a neighbouring character disappears.
  }
  function spawnBug(){
    const options=dead?ledges:ledges.filter(p=>Math.hypot((p.a+p.b)/2-x,p.h-foot-y+16)>45);
    const near=dead?[]:options.filter(p=>Math.abs(p.h-y)<jumpHeight*2.2&&p.b>x-300&&p.a<x+300);
    const ledge=choose(near.length&&Math.random()<.75?near:options);
    if(!ledge){nextBug=age+.4;return}
    const kind=choose(types);
    const bug={kind,x:(ledge.a+ledge.b)/2,y:ledge.h-foot,facing:Math.random()<.5?-1:1,
      ledge:kind==='fly'?null:ledge,scrollX:sx,scrollY:sy,target:null};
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
        const unsafe=!dead && Math.hypot(cx-x,cy-y+16)<avoidRadius;
        const rank=(Math.abs(cy-bug.y)>12?4:0)-(occupied?5:0)-(unsafe?7:0)
          +Math.min(1,dist/150)-dist/1000+Math.random()*.6;
        if(rank>best){best=rank;ex=cx;ey=cy}
      }
    }
    bug.ledge=null;
    bug.waitUntil=age;
    if(ex===undefined){
      // No other landing site in view. Leave this patch to the newborn.
      ex=bug.x<W/2?-20:W+20;
      ey=Math.max(20,bug.y-100);
    }
    setFlight(bug,ex,ey,null);
    const f=bug.flight;
    f.duration=clamp(f.duration*.34,1,3.6);
    f.cx=clamp(f.ax+(ex-f.ax)*.24+(f.cx-(f.ax+ex)/2)*.65,14,W-14);
    f.cy=Math.max(12,Math.min(f.ay,ey)-Math.min(100,45+Math.abs(ex-f.ax)*.15));
    bug.facing=Math.sign(ex-bug.x)||bug.facing;
  }
  function moveAphid(bug){
    if(!followCurve(bug))return;
    if(bug.x<0||bug.x>W){disappear(bug);return true}
    bug.ledge=bugLanding(bug);
    wander(bug);
    if(bug.ledge){
      bug.y=bug.ledge.h-foot;
      bug.scrollX=sx;bug.scrollY=sy;
      bug.facing=bug.x<(bug.ledge.a+bug.ledge.b)/2?1:-1;
    }else fall(bug);
  }
  function startMeal(bug,t){
    t.arrival=age;
    bug.target=t;
    bug.flight=null;
  }
  function spray(bug,side,hit){
    bug.facing=-side;
    bug.alert={at:age,side,fired:true};
    gas={x:bug.x+14*side,y:bug.y-5,side,at:age};
    if(!hit)return;
    if(drag)release();
    ground=null;grace=drop=buffer=0;
    vx=side*370;vy=-290;knockback=.21;
    airJumpReady=true;
  }
  function defend(bug){
    if(bug.alert?.fired){
      if(age-bug.alert.at<.2)return;
      bug.facing=bug.alert.side;
      bug.alert=null;
    }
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
  function crawl(bug,dt){
    const p=bug.ledge,width=p.b-p.a;
    const dxToPlayer=bug.x-x;
    const distance=bug.kind==='bombardier'?sight:avoidRadius;
    const flee=!dead && Math.abs(dxToPlayer)<distance && Math.abs(bug.y-y+16)<33;
    // Keep facing the previous attacker while it is airborne from the blast.
    if(flee && bug.kind==='bombardier' && dxToPlayer*bug.facing<0)return;
    if(flee && dxToPlayer)bug.facing=Math.sign(dxToPlayer);
    const edge=bug.facing>0?p.b-.01:p.a;
    // At a dead end, wait instead of turning towards the player or
    // re-rolling the drop chance every frame.
    if(bug.corner===bug.facing && Math.abs(edge-bug.x)<.1){
      if(!flee)bug.facing*=-1;
      return;
    }
    // Inspect only the glyph at the mouth, never one across an empty gap.
    if(!flee && age>=bug.hungryAt){
      const at=clamp(bug.x+bug.facing*(bug.young?7:11),p.a, p.b-.01);
      const part=food.find(g=>sameLine(g,p)&&covers(g,at));
      const t=part&&foodAt(part,at);
      // Keep the feet on an adjacent letter where possible. A lone letter
      // or icon eventually disappears from under the bug and it drops.
      if(t&&(!t.range||t.left>bug.x||t.left+t.width<bug.x||t.width>=width-1) &&
        !bugs.some(b=>b.target?.node===t.node && b.target.range?.startOffset===t.range?.startOffset)){
        startMeal(bug,t);
        return;
      }
      bug.hungryAt=age+.18;
    }
    const dx=pace[bug.kind]*(flee?1.65:1)*dt;
    if(Math.abs(edge-bug.x)>dx){
      bug.corner=0;
      bug.x+=bug.facing*dx;
      return;
    }
    bug.x=edge;
    // Exactly one roll per edge encounter, regardless of frame rate.
    if(Math.random()<dropChance){
      bug.x+=bug.facing*.5;
      fall(bug);
    }else{
      bug.corner=bug.facing;
      if(!flee)bug.facing*=-1;
      bug.waitUntil=age+.25+Math.random()*.35;
    }
  }
  function fallStep(bug,dt){
    const from=bug.y+foot;
    bug.vy=Math.min(380,bug.vy+810*dt);
    bug.y+=bug.vy*dt;
    const landing=ledges.find(p=>p.h>from && p.h<=bug.y+foot && covers(p,bug.x));
    if(landing){
      bug.ledge=landing;bug.y=landing.h-foot;
      bug.facing=bug.x<(landing.a+landing.b)/2?1:-1;
      wander(bug);
    }else if(bug.y>H+12){disappear(bug);return true}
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
    const length=(Math.hypot(cx-ax,cy-ay)+Math.hypot(ex-cx,ey-cy)+len)/2;
    const speed=evading?pace.fly*1.65:pace.fly;
    bug.flight={ax,ay,cx,cy,ex,ey,meal,evading,begin:age,duration:Math.max(1,length/speed)};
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
    if(best>0)setFlight(bug,ex,ey,null,true);
    else bug.flight=null;
  }
  function planFlight(bug){
    if(age>=bug.hungryAt && food.length){
      const safe=dead?food:food.filter(p=>Math.hypot((p.a+p.b)/2-x,p.h-foot-y+16)>avoidRadius+8);
      const near=safe.filter(p=>Math.abs(p.h-bug.y)<155&&p.a<bug.x+220&&p.b>bug.x-220);
      const p=choose(near.length?near:safe);
      const t=p&&foodAt(p,clamp(bug.x+(Math.random()-.5)*220,p.a+.25,p.b-.25));
      if(t && (dead || Math.hypot(t.x-x,t.y-y+16)>avoidRadius+8)){
        const aim=t.x>W-24?-1:t.x<24?1:t.x>=bug.x?1:-1;
        setFlight(bug,t.x-aim*8,t.y,t);
        return;
      }
    }
    const dirX=bug.x>W-120?-1:bug.x<120?1:bug.facing;
    setFlight(bug,clamp(bug.x+dirX*(60+Math.random()*64),18,W-18),
      clamp(bug.y+Math.random()*114-76,42,H-32),null);
  }
  function flyStep(bug){
    const dx=bug.x-x,dy=bug.y-y+16;
    const route=bug.flight;
    if(!dead && Math.hypot(dx,dy)<avoidRadius && (!route?.evading ||
        dx*(route.ex-bug.x)+dy*(route.ey-bug.y)<-.01)){
      dodgeFlight(bug,dx,dy);
      if(!bug.flight)return;
    }
    if(!bug.flight)planFlight(bug);
    const f=bug.flight;
    if(!followCurve(bug))return;
    if(f.meal&&refreshTarget(f.meal)&&Math.abs(f.meal.y-bug.y)<1&&Math.abs(f.meal.x-bug.x)<12){
      bug.facing=f.meal.x>=bug.x?1:-1;
      startMeal(bug,f.meal);
    }
  }
  function followCurve(bug){
    const f=bug.flight;
    const u=clamp((age-f.begin)/f.duration,0,1);
    // Aphids lift off briskly and ease into the new landing.
    const v=bug.kind==='aphid'?u*(2-u):u*u*(3-2*u),w=1-v;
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
    const stage=Math.min(biteTime,Math.floor(age-t.arrival));
    if(stage<=t.stage)return;
    t.stage=stage;
    if(t.range)holes.add(t.range);
    else{
      if(!t.mask){
        t.mask=t.node.animate([{clipPath:'inset(0% 0% 0% 0%)'},{clipPath:'inset(100% 0% 0% 0%)'}],{duration:1000,fill:'both'});
        t.mask.pause();
      }
      t.mask.currentTime=stage*1000/biteTime;
    }
    for(let i=0;i<2;i++)bits.push({
      x:t.x+Math.random()*6-3,y:t.top+t.height*stage/biteTime,
      dx:Math.random()*54-27,dy:-48-Math.random()*28,life:.13+Math.random()*.06,
      color:i%2?colors.l:colors.k
    });
    if(stage<biteTime)return;
    if(t.range){
      if(!cuts.has(t.node))cuts.set(t.node,[]);
      cuts.get(t.node).push(t.range);
    }else eatenIcons.set(t.node,t.mask);
    eaten++;bug.target=null;dirty=true;wander(bug);
  }
  function advanceBug(oldX,oldY,dt){
    for(let i=knockouts.length-1;i>=0;i--){
      const fallen=knockouts[i];
      // A defeated bug passes through platforms and can no longer be hit.
      fallen.x+=fallen.vx*dt;
      fallen.vx*=Math.exp(-1.3*dt);
      fallen.y+=(fallen.vy+.5*knockoutGravity*dt)*dt;
      fallen.vy+=knockoutGravity*dt;
      if(fallen.y>=H+18)knockouts.splice(i,1);
    }
    if(!bugs.length&&!knockouts.length&&!dirty&&age>=nextBug)spawnBug();
    // A step can remove this insect or append one newborn. Update each only once.
    for(let i=bugs.length-1;i>=0;i--)advanceOne(bugs[i],oldX,oldY,dt);
  }
  function advanceOne(bug,oldX,oldY,dt){
    if(bug.held)return;
    const prevX=bug.x,prevY=bug.y,t=bug.target;
    // A pending page rescan pauses roaming, never the response to a rush.
    if(!dead && !bug.falling && bug.kind==='bombardier')defend(bug);
    if(!t&&!dirty&&!bug.alert&&age>=bug.waitUntil){
      if(bug.falling){
        if(fallStep(bug,dt))return;
      }else if(bug.kind==='fly')flyStep(bug);
      else if(bug.flight){
        if(moveAphid(bug))return;
      }else if(bug.departure)beforeTakeoff(bug);
      else if(!preparingBirth(bug))crawl(bug,dt);
    }
    if(touchBug(bug,oldX,oldY,prevX,prevY))return;
    if(dirty)return;
    if(t)bite(bug,t);
    else if(bug.kind==='aphid')breed(bug);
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
    if(!bug||bug.held||dead)return;
    const touch=firstTouch(bx-fromX,by-fromY+16,bug.x-x,bug.y-y+16,bug.young?18:contactRadius);
    if(!touch)return;
    if(bug.kind==='bombardier' && !bug.falling){
      // A pointer move can cross the entire bug in one event. Use the side at
      // first contact and the original facing, even halfway through the turn.
      const front=bug.alert?.side??bug.facing;
      // At a viewport edge the launch can take several steps to clear the bug.
      if(bug.alert?.fired && knockback>0 && (fromX-bx)*front>0)return;
      const horizontal=touch.move==='side' ||
        (touch.move==='diagonal' && Math.abs(x-fromX)>Math.abs(y-fromY));
      if(horizontal && touch.hand===-front){
        x=clamp(bug.x+front*(contactRadius+1),15,W-15);
        y=fromY+(y-fromY)*touch.time;
        spray(bug,front,true);
        return;
      }
    }
    hitBug(bug,touch);
    return true;
  }
  function hitBug(bug,touch,shotDir=0){
    if(!bug||dead)return;
    const {x:cx,y:cy,kind,facing}=bug;
    lastAttack=touch?.move||'shot';
    impact={x:cx,y:cy,at:age,touch};
    // Use the contact normal even when a fast drag crosses the entire bug.
    // A side hit pops it up a little, a headbutt higher, a stomp sends it down.
    const push=touch?Math.round(80*Math.cos(touch.angle)):80*(shotDir||dir);
    const down=touch?Math.sin(touch.angle):0;
    const launch=-165+down*(down>0?255:150);
    const room=push>0?W-cx:cx;
    knockouts.push({kind,facing,young:bug.young,x:cx,y:cy,at:age,spin:Math.sign(push)||facing,
      vx:push*clamp((room-10)/64,0,1),
      vy:Math.max(launch,-Math.sqrt(2*knockoutGravity*Math.max(0,cy-16)))});
    disappear(bug);score++;
    celebrate();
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
      paintBug(bug.kind,0,9+Math.round(Math.sin(age*8)),bug.facing,age*2,false,false,bug);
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
      const {left,top,width,height,stage}=t;
      // Redraw only the remaining part of the highlighted grapheme. Its
      // original text, accessibility and line wrapping stay untouched.
      ctx.save();ctx.beginPath();
      for(let k=0;k<6;k++){
        const notch=(k*7)%5-2,cut=Math.max(0,height*stage/biteTime+notch);
        ctx.rect(left+k*width/6,top+cut,width/6+.2,Math.max(0,height-cut));
      }
      ctx.clip();ctx.font=t.font;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=t.ink;ctx.fillText(t.letter,t.x,top+height*.53,width);
      ctx.restore();
    }
    paintBug(bug.kind,bug.x,bug.y,bug.facing,age,!!t&&!bug.alert,false,bug);
  }
  function paintGas(){
    if(!gas)return;
    const t=(age-gas.at)/.46;
    if(t>=1){gas=null;return}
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
  function handFlick(side){
    const touch=impact?.touch;
    if(!touch||side!==touch.hand)return {x:0,y:0};
    const f=Math.sin(Math.PI*Math.min(1,(age-impact.at)/.14));
    return {x:4*f,y:(Math.sin(touch.angle)*6-2)*f};
  }
  function paintAttack(){
    if(!impact)return;
    const t=(age-impact.at)/.19;
    if(t>=1){impact=null;return}
    const {touch}=impact;
    if(!avatar&&touch&&t<.74){
      const flick=handFlick(touch.hand);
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
    const phase = (tick-(state.departure?.at??0)) * 2 * Math.PI * pace[kind] / stride;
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
      lobe(-13, -5 + step, 11, 11, '#bb563e', '#733042', '#ffad65');
      lobe(-5, -2, 9, 9, '#dc6741', '#803446', '#ffc579');
      for (const side of [-1, 1]) {
        const x = 6 + side * 3 + bite, y = -9 + dip + step * side;
        box(x, y, 2, 6);
        box(x + 2 * side - 1, y, 4, 2);
      }
      head(-5, '#d06a40', '#94353d', '#ffbb67');
    } else if (kind === 'snail') {
      box(-12 - step, 4, 24 + step, 5);
      box(-10, 8, 20, 2);
      box(-10 - step, 6, 20 + step, 2, '#65e8bc');
      lobe(-13, -8 + step, 17, 16, '#ffb736', '#e35430', '#fff293');
      const y = -3 + step;
      box(-8, y, 7, 2, '#ad4326');
      box(-9, y + 1, 2, 5, '#ad4326');
      box(-8, y + 5, 6, 2, '#ad4326');
      box(-4, y + 3, 2, 3, '#ad4326');
      box(-6, y + 3, 2, 1, '#ad4326');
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
  function restart(fresh=!dead){
    card.hidden=true;release();
    canvas.focus({preventScroll:true});
    if(greeting)startAfterIdle();
    else if(dead)startedAt=performance.now();
    quip=null;
    if(fresh){
      restore();
      impact=gas=null;score=eaten=nextBug=0;lastAttack='';
    }
    dead=false;drops.length=0;keys.clear();grace=0;dir=1;
    if(dirty){sx=scrollX;sy=scrollY;scan()}
    spawn(bugs);
    cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(frame);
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
    if(dead && waterTime<1.1)paintWater();
    paintEffects();paintGas();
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
    paintAttack();
    paintFallen();
    paintQuip();
  }
  let last=performance.now();
  function frame(now){
    if(!host.isConnected)return stop();
    if(!card.hidden||press){
      if(!card.hidden)updateDuration();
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
      if(ground&&!ground.fixed){x+=sx-scrollX;y+=sy-scrollY}
      sx=scrollX;sy=scrollY;
      scan();lastScan=now;
      if(greeting){
        if(!ground||y>=H||y<33||x<15||x>W-15)spawn();
        positionGreeting();
      }else if(!dead){
        if(drag){x=Math.min(x,W-15);y=Math.min(y,H-1)}
        else if(y>=H)drown();else if(y<32)spawn(bugs);
      }
    }
    let dt=Math.min(.05,(now-last)/1000);last=now;
    // Keep the robot in view even on pages without a platform to stand on.
    if(greeting){age+=dt;flash=0;dt=0}
    while(dt>0){
      const t=Math.min(dt,1/120);
      const oldX=x,oldY=y;
      if(dead||drag)age+=t;else step(t);
      if(dead && waterTime<1.1)splash(t);
      advanceBug(oldX,oldY,t);
      effects(t);
      dt-=t;
    }
    draw();raf=requestAnimationFrame(frame);
  }
  const changes=new MutationObserver(()=>dirty=true);
  const size=new ResizeObserver(()=>{
    if(host.clientWidth!==W||host.clientHeight!==H)resize();
    dirty=true;
  });
  function stop(){
    iconChanges.disconnect();
    release();restore();
    CSS.highlights.delete(name);
    document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==sheet);
    controller.abort();changes.disconnect();size.disconnect();cancelAnimationFrame(raf);host.remove();delete window[slot];
    window.__pageHopArm?.();
  }
  window[slot]={reset,restart,stop,get seconds(){return seconds()},get score(){return score},get eaten(){return eaten},get state(){return dead?'dead':'playing'}};
  resize();scan();spawn();
  const startAfterIdle=idle?waitForActivity():null;
  on('keydown',input);on('keyup',input);const suspend=()=>{keys.clear();release()};
  on('blur',e=>{if(e.target===window)suspend()});
  on('visibilitychange',()=>{if(document.hidden)suspend()});
  on('scroll',()=>dirty=true);on('resize',resize);on('load',()=>dirty=true);
  for(const type of ['focusin','focusout','input','transitionend']){
    on(type,({target})=>{
      if(fields.has(target) && (type!=='input'||target.matches(':placeholder-shown')!==fields.get(target)))dirty=true;
    });
  }
  changes.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','open','placeholder','type']});
  size.observe(document.documentElement);size.observe(host);
  raf=requestAnimationFrame(frame);
};
void 0;
