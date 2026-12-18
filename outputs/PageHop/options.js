const message = key => chrome.i18n.getMessage(key);
document.documentElement.lang = chrome.i18n.getUILanguage();
document.title = message('optionsTitle');
document.getElementById('label').textContent = message('autoStartLabel');
document.getElementById('hint').textContent = message('autoStartHint');
const toggle = document.getElementById('autoStart');
const statusLine = document.getElementById('status');
const storage = chrome.storage.local;

storage.onChanged.addListener(({autoStart}) => {
  if (autoStart) toggle.checked = autoStart.newValue !== false;
});

async function load() {
  try {
    const {autoStart} = await storage.get({autoStart: true});
    toggle.checked = autoStart;
    toggle.disabled = false;
  } catch {
    statusLine.textContent = message('loadError');
  }
}

toggle.onchange = async () => {
  toggle.disabled = true;
  try {
    await storage.set({autoStart: toggle.checked});
    statusLine.textContent = message('saved');
    toggle.disabled = false;
  } catch {
    statusLine.textContent = message('saveError');
    await load();
  }
};
load();
