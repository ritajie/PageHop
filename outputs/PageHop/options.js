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
    statusLine.textContent = '读取失败，请重新打开选项。';
  }
}

toggle.onchange = async () => {
  toggle.disabled = true;
  try {
    await storage.set({autoStart: toggle.checked});
    statusLine.textContent = '已保存';
    toggle.disabled = false;
  } catch {
    statusLine.textContent = '保存失败，请重试。';
    await load();
  }
};
load();
