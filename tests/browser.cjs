const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('web/assets/browser.js', 'utf8');
const html = fs.readFileSync('web/home.html', 'utf8');
const css = fs.readFileSync('web/home.css', 'utf8');
const highlighted = css.match(/([^{}]+)\{\s*--action-bg:\s*#ffcf48/)[1].trim().split(/,\s*/);
assert.deepEqual(highlighted, [
  '#get-update',
  '.install-actions:has(#get-update[hidden]) .store-action:has(#store-search[href])',
  '.install-actions:has(#get-update[hidden]):has(#store-search:not([href])) #guide-toggle',
], 'Only highlight store or manual installation when the update button is hidden');
assert.match(css, /#store-search:not\(\[href\]\),\s*\.browser-list button:disabled\s*\{\s*cursor: not-allowed/);
assert.match(html, /<dialog id="steps"/);
assert.match(html, /<button id="get-update"[^>]*\bhidden\b/, 'Hide the update action before scripts run');
assert.doesNotMatch(html, /show-drag|drag-demo|看拖放演示/);
const downloads = html.match(/<a\b[^>]*\bhref="[^"]+\.zip"[^>]*>/g) ?? [];
assert.equal(downloads.length, 1);
assert.match(downloads[0], /id="archive"/);
assert.match(downloads[0], /href="PageHop\.zip"/);
assert.match(downloads[0], /\bdownload\b/);
assert.match(downloads[0], /hidden/);
assert.doesNotMatch(source, /archive\.click\(/);
const [, toggleTag, toggleContent] = html.match(/(<button\b[^>]*id="guide-toggle"[^>]*>)(.*?)<\/button>/s);
assert.match(toggleTag, /aria-controls="steps"/);
assert.doesNotMatch(toggleTag, /\s(?:href|download)\b/);
assert.match(toggleContent, /<span data-en="Download &amp; Install">手动下载安装<\/span>/);
const storeLink = html.match(/<a\b[^>]*id="store-search"[^>]*>(.*?)<\/a>/s)?.[1];
assert.match(storeLink, /<img\b/);
assert.match(storeLink, /id="selected-browser" data-en="One-Click Store Install">去商店一键安装</);
assert.match(html, /<summary\b[^>]*aria-label="切换浏览器"[^>]*data-en-aria-label="Switch browser"/);
assert.doesNotMatch(storeLink, /搜索|search/i);
const headline = html.match(/<h1\b[^>]*>(.*?)<\/h1>/s)[1];
assert.equal(headline.replace(/<[^>]*>|\s/g, ''), '为浏览器装上路小跳在任意网页跳跃玩耍');
assert.doesNotMatch(headline, /<img\b|<svg\b/);
const header = html.match(/<header\b[^>]*>(.*?)<\/header>/s)[1];
assert.match(header, /<img\b[^>]*src="PageHop\/128\.png"/);

function element() {
  const children = {};
  return {
    addEventListener(event, callback) { this[event] = callback; },
    getAttribute(name) { return this[name]; },
    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { delete this[name]; },
    toggleAttribute(name, value) { this[name] = value; },
    querySelector(key) { return children[key] ??= element(); },
    classList: { toggle(name, value) { this[name] = value; } },
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
    focus() {},
  };
}

function page(userAgent, brands, hash = '', runtime) {
  const navigator = { userAgent, userAgentData: brands && { brands: brands.map(brand => ({ brand })) } };
  const nodes = Object.fromEntries([...html.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g)].map(([tag, id]) => {
    const node = element();
    node.id = id;
    node.href = tag.match(/href="([^"]+)"/)?.[1];
    node.hidden = /\shidden\b/.test(tag);
    node['aria-expanded'] = tag.match(/aria-expanded="([^"]+)"/)?.[1];
    return [id, node];
  }));
  const options = [...html.matchAll(/<button\b[^>]*data-browser="([^"]+)"[^>]*>(.*?)<\/button>/gs)]
    .map(([tag, browser, content]) => {
      const option = Object.assign(element(), {dataset: {browser}});
      option.disabled = /\sdisabled\b/.test(tag);
      option.querySelector('img').src = content.match(/<img\b[^>]*src="([^"]+)"/)[1];
      option.querySelector('span').textContent = content.match(/<span[^>]*>([^<]+)<\/span>/)[1];
      const badge = content.match(/<small data-en="([^"]+)">([^<]+)<\/small>/);
      if (browser === 'chrome') {
        assert.doesNotMatch(content, /<small/);
      } else {
        assert.deepEqual(badge?.slice(1), ['Coming soon', '敬请期待']);
        option.querySelector('small').textContent = badge[2];
      }
      return option;
    });
  nodes.browsers.querySelectorAll = () => options;
  const document = {...element(), getElementById: id => nodes[id]};
  let language = 'zh';
  const locale = {
    language: () => language,
    subscribe(fn) {
      this.render = lang => {
        language = lang;
        const [, en, zh] = storeLink.match(/id="selected-browser" data-en="([^"]+)">([^<]+)/);
        nodes['selected-browser'].textContent = lang === 'en' ? en : zh;
        fn(lang);
      };
      this.render(language);
    },
  };
  const window = {...element(), chrome: {runtime}, __pageHopLocale: locale, getSelection: () => ({
    selectAllChildren(node) { window.selection = node.textContent; },
  })};
  let timer;
  const setTimeout = fn => { timer = fn; };
  const clearTimeout = () => { timer = undefined; };
  const version = fs.readFileSync('outputs/PageHop/version.js', 'utf8');
  const fetch = async url => {
    assert.equal(url, 'version.json');
    return {ok: true, json: async () => ({version: '0.12.10'})};
  };
  vm.runInNewContext(version + source, {navigator, document, window, location: {hash, origin: 'https://ritajie.github.io'},
    setTimeout, clearTimeout, fetch, AbortController});
  return {nodes, options, locale, navigator, window, document, expire: () => timer()};
}

const chrome = 'Mozilla/5.0 AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36';
const chromium = ['Chromium', 'Not A Brand'];
for (const [ua, brands, expected] of [
  [chrome, [...chromium, 'Google Chrome'], 'chrome'],
  [chrome, undefined, 'chrome'],
  [chrome, [...chromium, 'Microsoft Edge'], 'edge'],
  [chrome + ' Edg/134.0', undefined, 'edge'],
  ['Version/18.0 Safari/605.1.15', undefined, 'safari'],
  ['Gecko/20100101 Firefox/135.0', undefined, 'firefox'],
  [chrome + ' 360SE', [...chromium, 'Google Chrome'], '360'],
  [chrome, chromium, undefined],
  [chrome + ' OPR/117.0', undefined, undefined],
  ['Unknown', undefined, undefined],
]) {
  const {nodes, options} = page(ua, brands);
  assert.equal(options.find(option => option['data-current'])?.dataset.browser, expected);
  assert.equal(options.find(option => option.hidden).dataset.browser, expected ?? 'chrome');
  assert.equal(nodes['selected-browser']['data-current'], !!expected);
  assert.equal(nodes['store-status'].textContent, expected && expected !== 'chrome' ? '敬请期待' : '');
  assert.equal(nodes.steps.open, false);
  assert.equal(nodes['get-update'].hidden, true);
  assert.equal(nodes['store-search'].querySelector('img').src, options.find(o => o.hidden).querySelector('img').src);
}

const linked = page(chrome, undefined, '#install').nodes;
assert.equal(linked.steps.open, true);
assert.equal(linked.archive.hidden, true);
assert.match(page(chrome, undefined, '#update').nodes['setup-heading'].textContent, /更新/);

const cases = [
  ['edge', chrome + ' Edg/134.0', '', 'edge://extensions/'],
  ['safari', 'Version/18.0 Safari/605.1.15', '-Safari', ''],
  ['firefox', 'Firefox/135.0', '-Firefox', 'about:debugging'],
  ['360', chrome + ' 360SE', '', ''],
  ['chrome', chrome, '', 'chrome://extensions/'],
];
for (const [browser, ua, suffix, address] of cases) {
  const {nodes, options, locale} = page(ua);
  const store = nodes['store-search'];
  const option = options.find(o => o.dataset.browser === browser);
  assert.equal(store.querySelector('img').alt, option.querySelector('span').textContent);
  assert.equal(option.hidden, true);
  assert.equal(options.filter(o => !o.hidden).length, 4);
  assert.equal(nodes['selected-browser'].textContent, '去商店一键安装');
  assert.equal(nodes['store-status'].textContent, browser === 'chrome' ? '' : '敬请期待');
  assert.equal(nodes['selected-browser']['data-current'], true);
  if (browser !== 'chrome') {
    assert.equal(store.href, undefined);
    assert.equal(store.title, undefined);
  }
  assert.equal(nodes['store-search'].querySelector('img').src, option.querySelector('img').src);
  const drag = browser === 'chrome' || browser === 'edge';
  nodes['guide-toggle'].click();
  assert.equal(nodes.steps.open, true);
  assert.equal(nodes.archive.href, drag ? 'PageHop.zip' : 'Install-PageHop' + suffix + '.zip');
  assert.equal(nodes.archive.hidden, true);
  assert.equal(nodes['address-row'].hidden, !address);
  assert.equal(nodes['manual-address'].textContent, address);
  assert.equal(nodes.screenshot.hidden, browser !== 'chrome');
  assert.equal(nodes.illustration.hidden, browser === 'chrome');
  nodes['setup-next'].click();
  assert.equal(nodes.archive.hidden, true);
  assert.equal(nodes['step-two']['aria-selected'], 'true');
  if (drag) assert.match(nodes.instruction.textContent, browser === 'edge' ? /左侧.*开发人员模式/ : /右上角.*开发者模式/);
  locale.render('en');
  assert.equal(nodes['selected-browser'].textContent, 'One-Click Store Install');
  assert.equal(nodes['manual-address'].textContent, address);
  assert.match(nodes.instruction.textContent, /[a-z]/);
  if (drag) assert.match(nodes.instruction.textContent, browser === 'edge' ? /left sidebar/ : /top right/);
  nodes['step-two'].keydown({key: 'ArrowRight', preventDefault() {}});
  assert.equal(nodes['step-three']['aria-selected'], 'true');
  assert.equal(nodes.archive.hidden, false);
  assert.equal(nodes['drag-help'].hidden, !drag);
  if (drag) {
    assert.match(nodes.instruction.textContent, /PageHop.zip.*without unzipping/);
    assert.match(nodes['drag-help'].querySelector('p').textContent, /manifest\.json/);
  } else {
    assert.match(nodes.instruction.textContent, /Unzip/);
    assert.doesNotMatch(nodes.instruction.textContent, /drag/i);
    if (browser === 'firefox') assert.match(nodes.instruction.textContent, /manifest\.json/);
  }
  const direct = page(ua, undefined, '#update');
  direct.locale.render('en');
  assert.match(direct.nodes['setup-heading'].textContent, /update PageHop/);
  assert.equal(direct.nodes.archive.hidden, true);
  direct.nodes['step-three'].click();
  assert.equal(direct.nodes.archive.hidden, false);
  if (drag) assert.match(direct.nodes['setup-message'].textContent, /remove.*old copy/);
  const chromeOption = options.find(o => o.dataset.browser === 'chrome');
  assert.equal(chromeOption.disabled, false);
  if (browser !== 'chrome') {
    assert.equal(store.href, undefined, 'Language changes keep unavailable stores inactive');
    nodes.browsers.open = true;
    chromeOption.click();
    assert.equal(nodes.browsers.open, false);
    assert.equal(nodes.steps.open, true);
    assert.equal(nodes['selected-browser']['data-current'], false);
    assert.equal(nodes['store-status'].textContent, '');
    assert.equal(nodes.archive.href, 'PageHop.zip');
    assert.equal(nodes.screenshot.hidden, false);
  }
  assert.equal(new URL(store.href).origin, 'https://chromewebstore.google.com');
  if (browser !== 'chrome') {
    nodes.steps.close();
    nodes.browsers.open = true;
    assert.equal(option.disabled, false, 'Coming soon browsers remain selectable');
    option.click();
    assert.equal(nodes.browsers.open, false);
    assert.equal(option.hidden, true);
    assert.equal(chromeOption.hidden, false);
    assert.equal(nodes['selected-browser'].textContent, 'One-Click Store Install');
    assert.equal(nodes['selected-browser']['data-current'], true);
    assert.equal(store.href, undefined);
    assert.equal(store.title, undefined);
    nodes['guide-toggle'].click();
    assert.equal(nodes['manual-address'].textContent, address);
    assert.equal(nodes.archive.href, drag ? 'PageHop.zip' : 'Install-PageHop' + suffix + '.zip');
  }
}

async function checkCopy() {
  for (const [ua, url] of [[chrome, 'chrome://extensions/'], [chrome + ' Edg/134.0', 'edge://extensions/'],
    ['Firefox/140.0', 'about:debugging']]) {
    const {nodes, navigator, locale, window, expire} = page(ua, undefined, '#install');
    const copy = nodes['copy-address'];
    const label = copy.querySelector('span');
    const address = nodes['manual-address'];
    assert.equal(label.textContent, locale.language() === 'zh' ? '复制' : 'Copy');
    await copy.click();
    assert.equal(window.selection, url);
    assert.equal(address.hidden, false);
    assert.match(label.textContent, /手动复制/);
    let copied;
    navigator.clipboard = {writeText: async value => { copied = value; }};
    await copy.click();
    assert.equal(copied, url);
    assert.equal(address.hidden, false);
    assert.match(label.textContent, /已复制/);
    locale.render('en');
    assert.equal(label.textContent, locale.language() === 'zh' ? '复制' : 'Copy');
    await copy.click();
    assert.match(label.textContent, /Copied/);
    expire();
    assert.equal(label.textContent, locale.language() === 'zh' ? '复制' : 'Copy');
    const pending = copy.click();
    locale.render('zh');
    await pending;
    assert.equal(label.textContent, locale.language() === 'zh' ? '复制' : 'Copy');
  }
}
async function checkUpdates() {
  const tick = () => new Promise(resolve => setImmediate(resolve));
  let installed = '0.12.9';
  const {nodes, document, window, locale} = page(chrome, undefined, '', {
    sendMessage(id, message, reply) {
      if (message === 'pagehop.version') reply({version: installed});
    },
  });
  const button = nodes['get-update'];
  assert.equal(button.hidden, true, 'Do not flash while checking');
  await tick();
  assert.equal(button.hidden, false);
  button.click();
  nodes['step-three'].click();
  assert.equal(button.hidden, false);
  assert.equal(nodes.archive.href, 'PageHop.zip');
  installed = '0.12.10';
  document.visibilitychange();
  await tick();
  assert.equal(button.hidden, true);
  assert.equal(nodes.instructions.hidden, true);
  assert.match(nodes['setup-status'].textContent, /最新/);
  assert.equal(nodes['selected-browser'].textContent, '去商店一键安装');
  const store = page(chrome, undefined, '#store').nodes;
  assert.equal(store['get-update'].hidden, true);
  for (const version of ['0.12.11', '0.12.9', 'invalid', '0.12.9', undefined]) {
    installed = version;
    document.visibilitychange();
    await tick();
    locale.render('en');
    assert.equal(button.hidden, version !== '0.12.9');
  }
  installed = '0.12.9';
  document.visibilitychange();
  await tick();
  assert.equal(button.hidden, false);
  delete window.chrome.runtime;
  document.visibilitychange();
  await tick();
  assert.equal(button.hidden, true, 'Hide when the extension is no longer reachable');
}
Promise.all([checkCopy(), checkUpdates()]).then(() =>
  console.log('Browser detection, store icons, manual guides, updates and URL copying passed'));
