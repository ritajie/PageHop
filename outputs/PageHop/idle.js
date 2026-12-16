(() => {
  const delay=60_000;
  let timer,deadline;
  const foreground=()=>!document.hidden && document.hasFocus();
  function cancel(){
    clearTimeout(timer);
    timer=undefined;
  }
  function check(){
    timer=undefined;
    if(!foreground() || window.__pageHop_v1)return;
    const remaining=deadline-performance.now();
    if(remaining>0)timer=setTimeout(check,remaining);
    else window.__pageHopStart();
  }
  function arm(){
    cancel();
    if(!foreground() || window.__pageHop_v1)return;
    deadline=performance.now()+delay;
    timer=setTimeout(check,delay);
  }
  function activity(event){
    // Only the event time matters. Never read key values or pointer coordinates.
    if(!event.isTrusted || window.__pageHop_v1)return;
    if(timer===undefined)arm();
    else deadline=performance.now()+delay;
  }
  const options={capture:true,passive:true};
  for(const type of ['keydown','keyup','mousemove','mousedown','mouseup','click','auxclick',
      'contextmenu','wheel','pointermove','pointerdown','pointerup','dragover']){
    window.addEventListener(type,activity,options);
  }
  window.addEventListener('focus',arm);
  window.addEventListener('blur',cancel);
  window.addEventListener('pageshow',arm);
  window.addEventListener('pagehide',cancel);
  document.addEventListener('visibilitychange',arm);
  window.__pageHopArm=arm;
  arm();
})();
