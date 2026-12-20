const api = globalThis.browser ?? globalThis.chrome;
// Use the same start/reset path for a new game, a live player and a revival.
api.action.onClicked.addListener(async ({id:tabId})=>{
  try{
    await api.scripting.executeScript({target:{tabId},files:['game.js','start.js']});
    await api.action.setBadgeText({tabId,text:''});
  }catch{
    await api.action.setBadgeText({tabId,text:'!'});
    await api.action.setTitle({tabId,title:api.i18n.getMessage('restricted')});
  }
});
