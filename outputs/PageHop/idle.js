(() => {
  // The hosted playground already starts its own copy in the page world.
  const storage=window.chrome?.runtime?.id && chrome.storage.local;
  if(storage && location.origin==='https://pagehop.orange-flute-6729.chatgpt.site' &&
      /^\/(index\.html)?$/.test(location.pathname))return;
  if(storage && location.origin==='https://ritajie.github.io' &&
      /^\/PageHop\/(index\.html)?$/.test(location.pathname))return;
  let enabled=false;
  const delay=60_000;
  let timer,deadline;
  const foreground=()=>!document.hidden && document.hasFocus();
  function cancel(){
    clearTimeout(timer);
    timer=undefined;
  }
  function check(){
    timer=undefined;
    if(!enabled || !foreground() || window.__pageHop_v1)return;
    const remaining=deadline-performance.now();
    if(remaining>0)timer=setTimeout(check,remaining);
    else window.__pageHopStart({idle:true});
  }
  function arm(){
    cancel();
    if(!enabled || !foreground() || window.__pageHop_v1)return;
    deadline=performance.now()+delay;
    timer=setTimeout(check,delay);
  }
  function activity(event){
    // Only the event time matters. Never read key values or pointer coordinates.
    if(!enabled || !event.isTrusted || window.__pageHop_v1)return;
    if(timer===undefined)arm();
    else deadline=performance.now()+delay;
  }
  const options={capture:true,passive:true};
  const inputs=['keydown','keyup','mousemove','mousedown','mouseup','click','auxclick',
      'contextmenu','wheel','pointermove','pointerdown','pointerup','dragover'];
  function configure(value){
    if(enabled===value)return;
    enabled=value;
    const listen=enabled?'addEventListener':'removeEventListener';
    for(const type of inputs)window[listen](type,activity,options);
    for(const type of ['focus','pageshow'])window[listen](type,arm);
    for(const type of ['blur','pagehide'])window[listen](type,cancel);
    document[listen]('visibilitychange',arm);
    arm();
  }
  window.__pageHopArm=arm;
  if(!storage){
    configure(true); // Standalone playground
    return;
  }
  let changed=false;
  storage.onChanged.addListener(({autoStart})=>{
    if(!autoStart)return;
    changed=true;
    configure(autoStart.newValue!==false);
  });
  storage.get({autoStart:true}).then(({autoStart})=>{
    if(!changed)configure(autoStart);
  }).catch(()=>cancel());
})();
