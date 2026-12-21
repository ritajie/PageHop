// Injected scripts run in the extension's isolated world. Only PageHop's own
// pages opt into translating the document and using the site's localStorage.
(()=>{
  if(window.__pageHop_v1)return;
  const page=document.currentScript?.hasAttribute('data-pagehop-page');
  const api=page?null:(globalThis.browser ?? window.chrome);
  const key='pagehop.language';
  const valid=value=>value==='zh'||value==='en'?value:'auto';
  function browserLanguage(){
    const nav=window.navigator;
    const preferred=[api?.i18n?.getUILanguage?.(),nav?.language,...(nav?.languages||[]),
      nav?.systemLanguage,Intl.DateTimeFormat().resolvedOptions().locale];
    for(const tag of preferred){
      const match=/^(en|zh)(?:[-_]|$)/i.exec(tag);
      if(match)return match[1].toLowerCase();
    }
    return 'zh';
  }

  let preference='auto';
  const listeners=new Set();
  const language=()=>preference==='auto'?browserLanguage():preference;
  function update(value){
    preference=valid(value);
    const lang=language();
    for(const render of listeners)render(lang);
  }
  function storageChanged(changes,area){
    if(area==='local'&&changes[key]&&valid(changes[key].newValue)!==preference){
      update(changes[key].newValue);
    }
  }
  function browserChanged(){
    if(preference==='auto')update('auto');
  }
  function subscribe(render,signal){
    if(!listeners.size){
      api?.storage?.onChanged.addListener(storageChanged);
      window.addEventListener('languagechange',browserChanged,{signal});
    }
    listeners.add(render);
    render(language());
    signal?.addEventListener('abort',()=>{
      listeners.delete(render);
      if(!listeners.size)api?.storage?.onChanged.removeListener(storageChanged);
    },{once:true});
  }
  async function choose(value){
    update(value);
    try{
      if(page){
        if(preference==='auto')window.localStorage.removeItem(key);
        else window.localStorage.setItem(key,preference);
      }else if(preference==='auto')await api.storage.local.remove(key);
      else await api.storage.local.set({[key]:preference});
    }catch{
      // Keep the current selection in memory when storage is unavailable.
    }
  }
  function picker(control,signal){
    const slider=control.type==='range';
    if(slider){
      control.oninput=event=>{
        if(page||event.isTrusted)choose(control.value==='1'?'en':'zh');
      };
    }else{
      for(const [code,name] of Object.entries({zh:'简体中文',en:'English'})){
        const option=document.createElement('option');
        option.value=code;
        option.lang=code;
        option.textContent=name;
        control.append(option);
      }
      control.onchange=event=>{
        if(page||event.isTrusted)choose(control.value);
      };
    }
    subscribe(lang=>{
      control.setAttribute('aria-label',lang==='en'?'Language':'语言');
      if(slider){
        control.value=lang==='en'?'1':'0';
        control.setAttribute('aria-valuetext',lang==='en'?'English':'中文');
      }else control.value=lang;
    },signal);
  }

  async function load(){
    try{
      update(page?window.localStorage.getItem(key):(await api.storage.local.get(key))[key]);
    }catch{
      update('auto');
    }
  }
  window.__pageHopLocale={ready:load(),subscribe,picker,language};
  if(!page)return;

  const translations=[];
  for(const attr of ['','title','aria-label','alt','content','srcset','src']){
    const data=attr?'data-en-'+attr:'data-en';
    for(const el of document.querySelectorAll('['+data+']')){
      const zh=attr?el.getAttribute(attr):el.textContent;
      const en=el.getAttribute(data);
      translations.push(lang=>{
        const text=lang==='en'?en:zh;
        if(attr)el.setAttribute(attr,text);
        else el.textContent=text;
      });
    }
  }
  subscribe(lang=>{
    const tag=lang==='en'?'en':'zh-CN';
    if(document.documentElement.lang===tag)return;
    document.documentElement.lang=tag;
    for(const translate of translations)translate(lang);
  });
  picker(document.getElementById('language'));
  window.addEventListener('storage',event=>{
    if(event.key===key||event.key===null)update(event.newValue);
  });
})();
void 0;
