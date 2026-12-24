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
    select: ['下载 PageHop.zip，直接拖到扩展管理页，无需解压。', 'Download PageHop.zip and drag it onto the extensions page without unzipping it.'],
  };
  const guides = {
    chrome: {
      ...dragInstall,
      store: 'https://chromewebstore.google.com/search/PageHop',
      storeLabel: ['Chrome 应用商店', 'Chrome Web Store'],
      settings: ['在扩展程序页右上角开启「开发者模式」。', 'Turn on Developer mode at the top right of the Extensions page.'],
      address: 'chrome://extensions/',
      fallback: ['解压 PageHop.zip，点击「加载已解压的扩展程序」，选中直接包含 manifest.json 的文件夹。请保留该文件夹。', 'Unzip PageHop.zip. Click “Load unpacked” and select the folder containing manifest.json. Keep that folder in place.'],
      start: ['打开或刷新网页，在 Chrome 的扩展程序菜单里点击「路小跳」即可开玩！', 'Open or refresh a web page and click PageHop in the Chrome Extensions menu to play!'],
    },
    edge: {
      ...dragInstall,
      store: 'https://microsoftedge.microsoft.com/addons/search/PageHop',
      storeLabel: ['Edge 扩展商店', 'Edge Add-ons'],
      settings: ['在扩展页左侧菜单中开启「开发人员模式」。', 'Turn on Developer mode in the left sidebar.'],
      address: 'edge://extensions/',
      fallback: ['解压 PageHop.zip，点击「加载解压缩的扩展」，选中直接包含 manifest.json 的文件夹。请保留该文件夹。', 'Unzip PageHop.zip. Click “Load unpacked” and select the folder containing manifest.json. Keep that folder in place.'],
      start: ['打开或刷新网页，点击 Edge 工具栏的「扩展」，选择「路小跳」即可开玩！', 'Open or refresh a web page, click Extensions in the Edge toolbar and select PageHop.'],
    },
    firefox: {
      store: 'https://addons.mozilla.org/firefox/search/?q=PageHop',
      storeLabel: ['Firefox 扩展商店', 'Firefox Add-ons'],
      file: 'Install-PageHop-Firefox.zip',
      unpack: ['解压下方 ZIP。', 'Unzip the download.'],
      settings: ['在桌面版 Firefox 140 或更高版本中选择「此 Firefox」，找到「临时载入附加组件」。', 'In desktop Firefox 140 or later, choose “This Firefox” and locate “Load Temporary Add-on”.'],
      address: 'about:debugging',
      select: ['点击「临时载入附加组件」，选择 PageHop 文件夹中的 manifest.json。', 'Click “Load Temporary Add-on” and select PageHop/manifest.json.'],
      start: ['在普通网页点击扩展菜单里的「路小跳」即可开玩。重启 Firefox 后需要重新临时加载。', 'Click PageHop in the Extensions menu on a web page. Reload the temporary add-on after restarting Firefox.'],
    },
    safari: {
      store: 'https://apps.apple.com/cn/mac/search?term=PageHop',
      storeLabel: ['Mac App Store', 'Mac App Store'],
      file: 'Install-PageHop-Safari.zip',
      unpack: ['在 Mac 上解压下方 ZIP。', 'Unzip the download on your Mac.'],
      settings: ['打开 Safari 浏览器的「设置」→「高级」，勾选「显示网页开发者功能」。', 'In Safari, open Settings → Advanced and select “Show features for web developers”.'],
      select: ['点击「添加临时扩展」，验证后选择 PageHop 文件夹。', 'Click “Add Temporary Extension”, authenticate if prompted and select the PageHop folder.'],
      start: ['在「扩展」中启用路小跳，打开网页并点击工具栏图标。退出 Safari 或满 24 小时后需重新添加。', 'Enable PageHop in Extensions and click its toolbar icon on a web page. Add it again after 24 hours or when you quit Safari.'],
    },
    '360': {
      store: 'https://ext.se.360.cn/webstore/search/PageHop',
      storeLabel: ['360 应用商店', '360 Web Store'],
      file: 'Install-PageHop.zip',
      unpack: ['仅适用于支持 Manifest V3 的 Chromium 105+ 极速模式。解压 ZIP 并保留 PageHop 文件夹。', 'Requires Speed mode with Chromium 105+ and Manifest V3 support. Unzip and keep the PageHop folder.'],
      settings: ['在扩展管理页开启「开发者模式」。', 'Turn on Developer mode in Manage extensions.'],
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
  const locale = window.__pageHopLocale;
  const dialog = byId('steps');
  const tabs = ['step-one', 'step-two', 'step-three'].map(byId);
  const update = byId('get-update');
  const next = byId('setup-next');
  const copy = byId('copy-address');
  const address = byId('manual-address');
  const copyLabel = copy.querySelector('span');
  const help = byId('drag-help');
  const translate = pair => pair[locale.language() === 'en' ? 1 : 0];
  let step = 0, updating = false, status = location.hash === '#store' ? 'store' : '';
  let resetTimer, copyAttempt = 0;

  function resetCopy() {
    copyAttempt++;
    clearTimeout(resetTimer);
    copy.classList.toggle('copied', false);
    copyLabel.textContent = translate(['复制', 'Copy']);
  }
  copy.addEventListener('click', async () => {
    resetCopy();
    const attempt = copyAttempt;
    try {
      await navigator.clipboard.writeText(address.textContent);
      if (attempt !== copyAttempt) return;
      copy.classList.toggle('copied', true);
      copyLabel.textContent = translate(['已复制', 'Copied']);
    } catch {
      if (attempt !== copyAttempt) return;
      window.getSelection().selectAllChildren(address);
      copyLabel.textContent = translate(['请手动复制', 'Copy manually']);
    }
    resetTimer = setTimeout(resetCopy, 3000);
  });

  function renderStore() {
    const guide = guides[selected];
    const option = options.find(button => button.dataset.browser === selected);
    for (const button of options) {
      button.hidden = button === option;
      button.toggleAttribute('data-current', button.dataset.browser === current);
    }
    selectedBrowser.toggleAttribute('data-current', selected === current);
    selectedBrowser.textContent = translate(guide.storeLabel);
    byId('store-status').textContent = option.querySelector('small')?.textContent || '';
    store.querySelector('img').src = byId('example-icon').src = option.querySelector('img').src;
    if (option.disabled) {
      store.removeAttribute('href');
      store.removeAttribute('title');
    } else {
      const name = option.querySelector('span').textContent;
      store.href = guide.store;
      store.title = translate([`获取 ${name} 版路小跳`, `Get PageHop for ${name}`]);
    }
  }

  const names = {chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox', safari: 'Safari', '360': '360'};
  const examples = {
    edge: [['扩展', 'Extensions'], ['开发人员模式', 'Developer mode'], ['PageHop.zip', 'PageHop.zip']],
    firefox: [['此 Firefox', 'This Firefox'], ['临时载入附加组件', 'Load Temporary Add-on'], ['PageHop / manifest.json', 'PageHop / manifest.json']],
    safari: [['显示网页开发者功能', 'Show features for web developers'], ['添加临时扩展', 'Add Temporary Extension'], ['PageHop', 'PageHop']],
    '360': [['管理扩展', 'Manage extensions'], ['开发者模式', 'Developer mode'], ['PageHop', 'PageHop']],
  };
  function renderPicture(guide) {
    const shot = byId('screenshot');
    const example = byId('illustration');
    shot.hidden = selected !== 'chrome';
    example.hidden = !shot.hidden;
    if (!shot.hidden) {
      shot.src = 'assets/chrome-step-' + (step + 1) + '.png';
      return;
    }
    example.classList.toggle('left', selected === 'edge' && step === 1);
    byId('example-path').textContent = guide.address || (selected === 'safari'
      ? translate(['Safari → 设置', 'Safari → Settings']) : translate(['360 → 扩展', '360 → Extensions']));
    byId('example-label').textContent = translate(examples[selected][step]);
    const art = step < 2 ? 'switch' : guide.fallback ? 'drag' : 'folder';
    byId('example-art').setAttribute('href', 'assets/install.svg#' + art);
  }

  function renderGuide() {
    resetCopy();
    const guide = guides[selected];
    const name = names[selected];
    const title = byId('setup-heading');
    const note = byId('setup-status');
    const panel = byId('instructions');
    const summary = updating && (status === 'store' || status === 'current');
    byId('step-picker').hidden = panel.hidden = summary;
    note.hidden = !summary;
    if (summary) {
      title.textContent = translate(['路小跳', 'PageHop']);
      note.textContent = status === 'store'
        ? translate(['商店版由浏览器自动更新，无需手动安装。', 'Your browser automatically updates the store version.'])
        : translate(['已是最新版本。', 'PageHop is up to date.']);
      return;
    }
    title.textContent = updating
      ? translate([`如何在 ${name} 中更新路小跳？`, `How to update PageHop in ${name}`])
      : translate([`如何在 ${name} 中安装路小跳？`, `How to install PageHop in ${name}`]);
    tabs.forEach((tab, index) => {
      tab.tabIndex = index === step ? 0 : -1;
      tab.setAttribute('aria-selected', String(index === step));
    });
    panel.setAttribute('aria-labelledby', tabs[step].id);
    const drag = !!guide.fallback;
    const final = step === 2;
    const first = guide.address ? translate([`在 ${name} 新标签页打开`, `Open this address in a new ${name} tab`])
      : selected === 'safari' ? translate(guide.settings)
      : translate(['切换到极速模式，从工具栏的扩展菜单打开「管理扩展」。', 'In Speed mode, open Manage extensions from the toolbar.']);
    const second = selected === 'safari'
      ? translate(['在「设置」→「开发者」中找到「添加临时扩展」。', 'In Settings → Developer, locate “Add Temporary Extension”.'])
      : translate(guide.settings);
    const last = (drag ? '' : translate(guide.unpack) + ' ') + translate(guide.select);
    byId('instruction').textContent = [first, second, last][step];
    byId('address-row').hidden = step !== 0 || !guide.address;
    address.textContent = guide.address || '';
    renderPicture(guide);
    next.hidden = final;
    archive.hidden = !final;
    archive.href = guide.file;
    archive.querySelector('span').textContent = translate(['下载 ', 'Download ']) + guide.file;
    help.hidden = !final || !drag;
    help.open = false;
    if (drag) help.querySelector('p').textContent = translate(guide.fallback);
    let hint = final ? translate(guide.start) : '';
    if (updating && step === 1 && drag) {
      hint = translate(['先停用旧版路小跳，以免两个版本同时运行。', 'Disable the old PageHop first so two copies cannot run together.']);
    }
    if (updating && final && !drag) {
      hint = translate(['更新后请重新启用路小跳，并刷新已打开的网页。', 'Re-enable PageHop after updating and refresh your tabs.']);
    }
    if (updating && final && drag) {
      hint = translate(['启用新版并刷新网页。确认能玩后，如果还有旧版，再移除旧版。', 'Enable the new copy and refresh your tabs. Once it works, remove any remaining old copy.']);
    }
    byId('setup-message').textContent = hint;
    dialog.scrollTop = 0;
  }

  function showGuide(isUpdate) {
    updating = isUpdate;
    step = 0;
    renderGuide();
    if (!dialog.open) dialog.showModal();
    if (!byId('instructions').hidden) tabs[0].focus({preventScroll: true});
  }
  function changeStep(index, viaTab) {
    step = index;
    renderGuide();
    (viaTab ? tabs[index] : step === 2 ? archive : next).focus({preventScroll: true});
  }
  byId('guide-toggle').addEventListener('click', () => showGuide(false));
  update.addEventListener('click', () => showGuide(true));
  byId('setup-dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    resetCopy();
    if (['#install', '#update'].includes(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  });
  next.addEventListener('click', () => changeStep(step + 1, false));
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => changeStep(i, true));
    tab.addEventListener('keydown', event => {
      const keys = {ArrowRight: (i + 1) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2};
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      changeStep(keys[event.key], true);
    });
  });

  function render() {
    renderStore();
    if (dialog.open) renderGuide();
  }
  for (const button of options) {
    if (button.disabled) continue;
    button.addEventListener('click', () => {
      selected = button.dataset.browser;
      render();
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
  // Unpacked Chromium installs share a public manifest key. Only the
  // published homepage can ask this extension for its installed version.
  const manualId = 'lnbgmaflbofedbnmmdogjkijiapenoae';
  let request = 0;
  async function detectUpdate() {
    const runtime = window.chrome?.runtime;
    if (location.origin !== 'https://ritajie.github.io' || status === 'store') return;
    const id = ++request;
    let result;
    try {
      // Web pages on older Chromium releases need the callback form.
      const response = runtime?.sendMessage && await new Promise(resolve => {
        runtime.sendMessage(manualId, 'pagehop.version', reply => resolve(runtime.lastError ? null : reply));
      });
      if (response?.version) {
        const latest = await PageHopVersion.read('version.json');
        result = PageHopVersion.compare(latest, response.version);
      }
    } catch {
      // Older versions and unavailable extensions have no messaging endpoint.
    }
    if (id !== request) return;
    const state = result === undefined ? '' : result > 0 ? 'available' : 'current';
    if (state === status) return;
    status = state;
    update.hidden = status !== 'available';
    if (dialog.open && updating) renderGuide();
  }
  function followHash() {
    if (location.hash === '#install' || location.hash === '#update') showGuide(location.hash === '#update');
  }
  locale.subscribe(render);
  followHash();
  detectUpdate();
  window.addEventListener('hashchange', followHash);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) detectUpdate();
  });
})();
