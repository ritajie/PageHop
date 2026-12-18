// Use the same start/reset path for a new game, a live player and a revival.
chrome.action.onClicked.addListener(async ({id:tabId})=>{
  try{
    await chrome.scripting.executeScript({target:{tabId},files:['game.js','start.js']});
    await chrome.action.setBadgeText({tabId,text:''});
  }catch{
    await chrome.action.setBadgeText({tabId,text:'!'});
    await chrome.action.setTitle({tabId,title:chrome.i18n.getMessage('restricted')});
  }
});
