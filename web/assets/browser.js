(() => {
  function detectBrowser({ userAgent: ua, userAgentData }) {
    const brands = userAgentData?.brands?.map(({ brand }) => brand) ?? [];
    // Several browsers also include Chrome and Safari tokens.
    if (/\b(?:360SE|360EE|QihooBrowser)\b/i.test(ua) || brands.some(b => /^360\b/.test(b))) return '360';
    if (brands.includes('Microsoft Edge') || /\b(?:Edge|Edg|EdgA|EdgiOS)\//.test(ua)) return 'edge';
    if (/\b(?:Firefox|FxiOS)\//.test(ua)) return 'firefox';
    if (/\b(?:OPR|Opera|Vivaldi|SamsungBrowser|YaBrowser|UCBrowser|QQBrowser|MicroMessenger|Electron|DuckDuckGo|wv)\b/i.test(ua)) return;
    if (brands.includes('Google Chrome') || /\bCriOS\//.test(ua)) return 'chrome';
    // Chromium on its own doesn't identify a specific browser.
    if (brands.length || /\bChromium\//.test(ua)) return;
    if (/\bChrome\//.test(ua)) return 'chrome';
    if (/\bVersion\/.*\bSafari\//.test(ua)) return 'safari';
  }

  const dragInstall = {
    file: 'PageHop.zip',
    download: ['下载 ZIP 安装包', 'Download the ZIP'],
    unpack: ['在「下载」文件夹里找到 PageHop.zip。', 'Find PageHop.zip in your Downloads folder.'],
    load: ['拖入 ZIP 安装', 'Drag in the ZIP'],
    select: ['把 PageHop.zip 拖到刚打开的扩展管理页，松开鼠标。', 'Drag PageHop.zip onto the extensions page you just opened and drop it there.'],
  };
  const guides = {
    chrome: {
      ...dragInstall,
      store: 'https://chromewebstore.google.com/search/PageHop',
      storeLabel: ['Chrome 应用商店', 'Chrome Web Store'],
      title: ['开启开发者模式', 'Enable developer mode'],
      settings: ['把复制的地址粘贴到 Chrome 地址栏，按回车。开启右上角的「开发者模式」。', 'Copy the URL, paste it into Chrome’s address bar and press Enter. Turn on Developer mode at the top right.'],
      address: 'chrome://extensions/',
      extensions: ['扩展程序', 'Extensions'],
      mode: ['开发者模式', 'Developer mode'],
      fallback: ['解压 PageHop.zip，点击「加载已解压的扩展程序」，选中直接包含 manifest.json 的文件夹。请保留该文件夹。', 'Unzip PageHop.zip. Click “Load unpacked” and select the folder containing manifest.json. Keep that folder in place.'],
      start: ['打开或刷新网页，在 Chrome 的扩展程序菜单里点击「路小跳」即可开玩！', 'Open or refresh a web page and click PageHop in the Chrome Extensions menu to play!'],
    },
    edge: {
      ...dragInstall,
      store: 'https://microsoftedge.microsoft.com/addons/search/PageHop',
      storeLabel: ['Edge 扩展商店', 'Edge Add-ons'],
      title: ['开启开发人员模式', 'Enable developer mode'],
      settings: ['把复制的地址粘贴到 Edge 地址栏，按回车。在左侧菜单中开启「开发人员模式」。', 'Copy the URL, paste it into Edge’s address bar and press Enter. Turn on Developer mode in the left sidebar.'],
      address: 'edge://extensions/',
      extensions: ['扩展', 'Extensions'],
      mode: ['开发人员模式', 'Developer mode'],
      fallback: ['解压 PageHop.zip，点击「加载解压缩的扩展」，选中直接包含 manifest.json 的文件夹。请保留该文件夹。', 'Unzip PageHop.zip. Click “Load unpacked” and select the folder containing manifest.json. Keep that folder in place.'],
      start: ['打开或刷新网页，点击 Edge 工具栏的「扩展」，选择「路小跳」即可开玩！', 'Open or refresh a web page, click Extensions in the Edge toolbar and select PageHop.'],
    },
    firefox: {
      store: 'https://addons.mozilla.org/firefox/search/?q=PageHop',
      storeLabel: ['Firefox 扩展商店', 'Firefox Add-ons'],
      file: 'Install-PageHop-Firefox.zip',
      unpack: ['使用桌面版 Firefox 140 或更高版本。解压下方 ZIP，找到 PageHop 文件夹。', 'Use Firefox 140 or later on desktop. Unzip the download and locate the PageHop folder.'],
      title: ['打开调试页面', 'Open debugging'],
      settings: ['复制地址，粘贴到 Firefox 地址栏并按回车。选择「此 Firefox」，点击「临时载入附加组件」。', 'Paste the copied URL into Firefox’s address bar and press Enter. Choose “This Firefox”, then “Load Temporary Add-on”.'],
      address: 'about:debugging',
      load: ['选择清单文件', 'Select the manifest'],
      select: ['打开 PageHop 文件夹，选中里面的 manifest.json 文件，点击「打开」。', 'Open the PageHop folder, select manifest.json and click Open.'],
      start: ['在普通网页点击扩展菜单里的「路小跳」即可开玩。重启 Firefox 后需要重新临时加载。', 'Click PageHop in the Extensions menu on a web page. Reload the temporary add-on after restarting Firefox.'],
    },
    safari: {
      store: 'https://apps.apple.com/cn/mac/search?term=PageHop',
      storeLabel: ['Mac App Store', 'Mac App Store'],
      file: 'Install-PageHop-Safari.zip',
      unpack: ['在 Mac 上解压 Safari 专用 ZIP，找到 PageHop 文件夹。此方式仅适用于 macOS。', 'Unzip the Safari download on your Mac and locate the PageHop folder. This method requires macOS.'],
      title: ['显示开发者功能', 'Show developer tools'],
      settings: ['打开 Safari 浏览器的「设置」→「高级」，勾选「显示网页开发者功能」。', 'In Safari, open Settings → Advanced and select “Show features for web developers”.'],
      load: ['添加临时扩展', 'Add the extension'],
      select: ['在「设置」→「开发者」中点「添加临时扩展」，按提示验证，选择 PageHop 文件夹。', 'In Settings → Developer, click “Add Temporary Extension”, authenticate if prompted and select the PageHop folder.'],
      start: ['在「扩展」中启用路小跳，打开网页并点击工具栏图标。退出 Safari 或满 24 小时后需重新添加。', 'Enable PageHop in Extensions and click its toolbar icon on a web page. Add it again after 24 hours or when you quit Safari.'],
    },
    '360': {
      store: 'https://ext.se.360.cn/webstore/search/PageHop',
      storeLabel: ['360 应用商店', '360 Web Store'],
      file: 'Install-PageHop.zip',
      unpack: ['仅适用于支持 Manifest V3 的 Chromium 105+ 极速模式。解压 ZIP 并保留 PageHop 文件夹。', 'Requires Speed mode with Chromium 105+ and Manifest V3 support. Unzip and keep the PageHop folder.'],
      title: ['打开扩展管理', 'Manage extensions'],
      settings: ['切换到极速模式，从工具栏的扩展菜单打开「管理扩展」，找到并开启「开发者模式」。', 'Switch to Speed mode. In the toolbar’s Extensions menu, open Manage extensions and enable Developer mode.'],
      load: ['加载扩展', 'Load the extension'],
      select: ['选择加载已解压的扩展，选中 PageHop 文件夹。如果找不到此选项，请改用 Chrome 或 Edge。', 'Choose Load unpacked and select the PageHop folder. If this option is missing, use Chrome or Edge instead.'],
      start: ['在极速模式下刷新普通网页，点击工具栏里的「路小跳」。部分 360 版本不支持手动加载。', 'Refresh a web page in Speed mode and click PageHop in the toolbar. Some versions of 360 do not support manual installation.'],
    },
  };

  const current = detectBrowser(navigator);
  let selected = current || 'chrome';
  const byId = id => document.getElementById(id);
  const selectedBrowser = byId('selected-browser');
  const store = byId('store-search');
  const archive = byId('archive');
  const chooser = byId('browsers');
  const options = [...chooser.querySelectorAll('button')];
  const toggle = byId('guide-toggle');
  const copy = byId('copy-address');
  const address = byId('manual-address');
  const copyLabel = copy.querySelector('span');
  const play = byId('show-drag');
  const demo = byId('drag-demo');
  const help = byId('drag-help');
  const locale = window.__pageHopLocale;
  let resetTimer, copyAttempt = 0;

  function resetCopy() {
    copyAttempt++;
    clearTimeout(resetTimer);
    address.hidden = true;
    copy.classList.toggle('copied', false);
    copyLabel.textContent = address.textContent;
  }

  function showDemo(open) {
    play.setAttribute('aria-expanded', String(open));
    demo.hidden = !open;
  }
  play.addEventListener('click', () => showDemo(demo.hidden));
  byId('replay-drag').addEventListener('click', () => {
    for (const animation of demo.getAnimations({ subtree: true })) animation.currentTime = 0;
  });

  function render(lang) {
    const guide = guides[selected];
    const translate = pair => pair[lang === 'en' ? 1 : 0];
    const option = options.find(button => button.dataset.browser === selected);
    for (const button of options) {
      button.hidden = button === option;
      button.toggleAttribute('data-current', button.dataset.browser === current);
    }
    selectedBrowser.toggleAttribute('data-current', selected === current);
    selectedBrowser.textContent = translate(guide.storeLabel);
    byId('store-status').textContent = option.querySelector('small')?.textContent || '';
    store.querySelector('img').src = copy.querySelector('img').src = option.querySelector('img').src;
    if (option.disabled) {
      store.removeAttribute('href');
      store.removeAttribute('title');
    } else {
      const name = option.querySelector('span').textContent;
      store.href = guide.store;
      store.title = translate([`获取 ${name} 版路小跳`, `Get PageHop for ${name}`]);
    }
    archive.href = guide.file;
    const drag = !!guide.fallback;
    archive.querySelector('span').textContent = (drag ? translate(['下载 ', 'Download ']) : '') + guide.file;

    byId('download-title').textContent = translate(guide.download || ['下载并解压', 'Download and unzip']);
    byId('extract').textContent = translate(guide.unpack);
    byId('keep-zip').hidden = !drag;
    byId('settings-title').textContent = translate(guide.title);
    byId('settings').textContent = translate(guide.settings);
    copy.hidden = !guide.address;
    address.textContent = guide.address || '';
    copy.title = translate(['点击复制地址', 'Click to copy the URL']);
    resetCopy();
    byId('load-title').textContent = translate(guide.load);
    byId('load-step').textContent = translate(guide.select);
    byId('start-step').textContent = translate(guide.start);
    byId('steps').classList.toggle('select-file', selected === 'firefox');
    byId('load-icon').setAttribute('href', 'assets/install.svg?v=2#' + (drag ? 'drag' : 'folder'));
    byId('folder-tree').hidden = drag;
    play.hidden = help.hidden = !drag;
    demo.classList.toggle('edge', selected === 'edge');
    if (drag) {
      byId('extensions-name').textContent = translate(guide.extensions);
      byId('mode-name').textContent = translate(guide.mode);
      help.querySelector('p').textContent = translate(guide.fallback);
    } else {
      showDemo(false);
      help.open = false;
    }
  }

  function showGuide(open) {
    toggle.setAttribute('aria-expanded', String(open));
    byId('steps').hidden = !open;
    if (!open) {
      resetCopy();
      showDemo(false);
      help.open = false;
    }
  }
  toggle.addEventListener('click', () => showGuide(byId('steps').hidden));
  for (const button of options) {
    if (button.disabled) continue;
    button.addEventListener('click', () => {
      selected = button.dataset.browser;
      render(locale.language());
      chooser.open = false;
      chooser.querySelector('summary').focus({ preventScroll: true });
    });
  }
  document.addEventListener('click', event => {
    if (!store.hasAttribute('href') && store.contains(event.target)) return;
    if (!chooser.contains(event.target)) chooser.open = false;
  });
  chooser.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      chooser.open = false;
      chooser.querySelector('summary').focus();
    }
  });
  chooser.addEventListener('focusout', event => {
    if (event.relatedTarget && !chooser.contains(event.relatedTarget)) chooser.open = false;
  });
  function followHash() {
    if (location.hash === '#install') showGuide(true);
  }
  followHash();
  window.addEventListener('hashchange', followHash);
  locale.subscribe(render);

  copy.addEventListener('click', async () => {
    resetCopy();
    const attempt = copyAttempt;
    const english = locale.language() === 'en';
    try {
      await navigator.clipboard.writeText(address.textContent);
    } catch {
      if (attempt !== copyAttempt) return;
      address.hidden = false;
      window.getSelection().selectAllChildren(address);
      copyLabel.textContent = english ? 'Copy the URL below manually' : '请手动复制下方地址';
      return;
    }
    if (attempt !== copyAttempt) return;
    copy.classList.toggle('copied', true);
    copyLabel.textContent = english ? '✓ Copied! Paste in the address bar' : '✓ 已复制，请粘贴到地址栏';
    resetTimer = setTimeout(resetCopy, 3500);
  });
})();
