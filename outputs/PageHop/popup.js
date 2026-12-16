(() => {
  const card=document.querySelector('#hop'),status=card.querySelector('small'),run=card.querySelector('button');
  const demo=card.hasAttribute('popover');
  const note=card.querySelector("p"),intro=note.textContent;
  let tabId,timer,busy=false;
  function unavailable(){
    clearInterval(timer);
    status.textContent='不可用';
    run.textContent='请在普通网页打开';
    run.disabled=true;
  }
  async function refresh(){
    try{
      const {state,score,seconds}=demo ? (window.__pageHop_v1||{}) :
        (await chrome.scripting.executeScript({target:{tabId},func:()=>{const g=window.__pageHop_v1;return {state:g?.state||'idle',score:g?.score||0,seconds:g?.seconds}}}))[0].result;
      if(busy)return;
      status.dataset.state=state||'idle';
      status.textContent=state==='dead'?'已落水':state==='playing'?'游戏中':'未开始';
      if(state==='playing'||state==='dead')status.textContent+=' · '+score+' 分';
      note.textContent=state==='playing'||state==='dead'?'累计划水 '+seconds+' 秒，停手 5 秒暂停计时。':intro;
      run.textContent=state==='dead'?'复活':state==='playing'?'重置游戏':'开始游戏';
      run.disabled=false;
    }catch{unavailable()}
  }
  run.onclick=async()=>{
    busy=true;run.disabled=true;
    try{
      if(demo){
        window.__pageHopStart();
        card.hidePopover();document.activeElement.blur();busy=false;
      }else{
        await chrome.scripting.executeScript({target:{tabId},files:['game.js','start.js']});
        window.close();
      }
    }catch{unavailable()}
  };
  function watch(){refresh();timer=setInterval(refresh,500)}
  if(demo)card.addEventListener('toggle',e=>e.newState==='open'?watch():clearInterval(timer));
  else chrome.tabs.query({active:true,currentWindow:true}).then(([tab])=>{tabId=tab.id;watch()}).catch(unavailable);
})();
