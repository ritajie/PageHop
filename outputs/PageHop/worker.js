const api = globalThis.browser ?? globalThis.chrome;
const key = 'pagehop.language';

// getMessage follows the browser UI. For a manual override read the same
// translations directly from the installed extension package.
async function message(name){
  try{
    const lang=(await api.storage.local.get(key))[key];
    if(lang==='en'||lang==='zh'){
      const locale=lang==='en'?'en':'zh_CN';
      const file=api.runtime.getURL('_locales/'+locale+'/messages.json');
      return (await (await fetch(file)).json())[name].message;
    }
  }catch{}
  return api.i18n.getMessage(name);
}
async function updateTitle(){
  await api.action.setTitle({title:await message('actionTitle')});
}
api.runtime.onStartup.addListener(updateTitle);
api.runtime.onInstalled.addListener(updateTitle);
api.storage?.onChanged.addListener((changes,area)=>{
  if(area==='local'&&changes[key])return updateTitle();
});

// Use the same start/reset path for a new game, a live player and a revival.
api.action.onClicked.addListener(async ({id:tabId})=>{
  try{
    await api.scripting.executeScript({target:{tabId},files:['language.js','game.js','start.js']});
    await api.action.setBadgeText({tabId,text:''});
  }catch{
    await api.action.setBadgeText({tabId,text:'!'});
    await api.action.setTitle({tabId,title:await message('restricted')});
  }
});
