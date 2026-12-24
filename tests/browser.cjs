const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('web/assets/browser.js', 'utf8');
const html = fs.readFileSync('web/home.html', 'utf8');
const firstStep = html.slice(html.indexOf('id="steps"')).split('</li>')[0];
const downloads = html.match(/<a\b[^>]*\bhref="[^"]+\.zip"[^>]*>/g) ?? [];
assert.equal(downloads.length, 1);
assert.match(downloads[0], /id="archive"/);
assert.match(downloads[0], /href="PageHop\.zip"/);
assert.match(downloads[0], /\bdownload\b/);
assert.ok(firstStep.includes(downloads[0]), 'The only ZIP link is in step one');
const [, toggleTag, toggleContent] = html.match(/(<button\b[^>]*id="guide-toggle"[^>]*>)(.*?)<\/button>/s);
assert.match(toggleTag, /aria-controls="steps"/);
assert.doesNotMatch(toggleTag, /\s(?:href|download)\b/);
assert.match(toggleContent, /<span data-en="Download &amp; Install">手动下载安装<\/span>/);
const storeLink = html.match(/<a\b[^>]*id="store-search"[^>]*>(.*?)<\/a>/s)?.[1];
assert.match(storeLink, /<img\b/);
assert.match(storeLink, /id="selected-browser"[^>]*>Chrome 应用商店</);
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
    classList: { toggle() {} },
    focus() {},
  };
}

function page(userAgent, brands, hash = '') {
  const navigator = { userAgent, userAgentData: brands && { brands: brands.map(brand => ({ brand })) } };
  const nodes = Object.fromEntries([...html.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g)].map(([tag, id]) => {
    const node = element();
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
      this.render = lang => { language = lang; fn(lang); };
      this.render(language);
    },
  };
  const window = {...element(), __pageHopLocale: locale, getSelection: () => ({
    selectAllChildren(node) { window.selection = node.textContent; },
  })};
  let timer;
  const setTimeout = fn => { timer = fn; };
  const clearTimeout = () => { timer = undefined; };
  vm.runInNewContext(source, { navigator, document, window, location: {hash}, setTimeout, clearTimeout });
  return {nodes, options, locale, navigator, window, expire: () => timer()};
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
  assert.equal(nodes.steps.hidden, true);
  assert.equal(nodes['guide-toggle']['aria-expanded'], 'false');
  assert.equal(nodes['store-search'].querySelector('img').src, options.find(o => o.hidden).querySelector('img').src);
}

const linked = page(chrome, undefined, '#install').nodes;
assert.equal(linked.steps.hidden, false);
assert.equal(linked['guide-toggle']['aria-expanded'], 'true');

const cases = [
  ['edge', chrome + ' Edg/134.0', '', 'edge://extensions/', 'Edge 扩展商店', 'Edge Add-ons'],
  ['safari', 'Version/18.0 Safari/605.1.15', '-Safari', '', 'Mac App Store', 'Mac App Store'],
  ['firefox', 'Firefox/135.0', '-Firefox', 'about:debugging', 'Firefox 扩展商店', 'Firefox Add-ons'],
  ['360', chrome + ' 360SE', '', '', '360 应用商店', '360 Web Store'],
  ['chrome', chrome, '', 'chrome://extensions/', 'Chrome 应用商店', 'Chrome Web Store'],
];
for (const [browser, ua, suffix, address, storeLabelZh, storeLabelEn] of cases) {
  const {nodes, options, locale} = page(ua);
  const store = nodes['store-search'];
  const wasHidden = nodes.steps.hidden;
  const option = options.find(o => o.dataset.browser === browser);
  assert.equal(option.hidden, true);
  assert.equal(options.filter(o => !o.hidden).length, 4);
  assert.equal(nodes['selected-browser'].textContent, storeLabelZh);
  assert.equal(nodes['store-status'].textContent, browser === 'chrome' ? '' : '敬请期待');
  assert.equal(nodes['selected-browser']['data-current'], true);
  for (const button of options) {
    if (button.dataset.browser === 'chrome') continue;
    assert.equal(button.disabled, true);
    assert.equal(button.click, undefined, 'Unavailable options have no click handler');
  }
  if (browser !== 'chrome') {
    assert.equal(store.href, undefined);
    assert.equal(store.title, undefined);
  }
  assert.equal(nodes['store-search'].querySelector('img').src, option.querySelector('img').src);
  const drag = browser === 'chrome' || browser === 'edge';
  assert.equal(nodes.archive.href, drag ? 'PageHop.zip' : 'Install-PageHop' + suffix + '.zip');
  assert.equal(nodes.archive.querySelector('span').textContent, (drag ? '下载 ' : '') + nodes.archive.href);
  assert.equal(nodes['keep-zip'].hidden, !drag);
  assert.equal(nodes['folder-tree'].hidden, drag);
  assert.equal(nodes['show-drag'].hidden, !drag);
  assert.equal(nodes['drag-help'].hidden, !drag);
  assert.equal(nodes['drag-demo'].hidden, true);
  if (drag) {
    assert.match(nodes.settings.textContent, browser === 'edge' ? /左侧.*开发人员模式/ : /右上角.*开发者模式/);
    assert.match(nodes['load-step'].textContent, /PageHop\.zip 拖到/);
    assert.match(nodes['drag-help'].querySelector('p').textContent, /manifest\.json/);
    nodes['show-drag'].click();
    assert.equal(nodes['drag-demo'].hidden, false);
    assert.equal(nodes['show-drag']['aria-expanded'], 'true');
  } else {
    assert.match(nodes.extract.textContent, /解压/);
    assert.doesNotMatch(nodes['load-step'].textContent, /拖/);
  }
  nodes['guide-toggle'].click();
  assert.equal(nodes.steps.hidden, !wasHidden);
  assert.equal(nodes['guide-toggle']['aria-expanded'], String(wasHidden));
  assert.equal(nodes['guide-toggle'].href, undefined);
  assert.equal(nodes['copy-address'].hidden, !address);
  assert.equal(nodes['manual-address'].textContent, address);
  locale.render('en');
  assert.equal(nodes['selected-browser'].textContent, storeLabelEn);
  assert.match(nodes.settings.textContent, /[a-z]/);
  assert.equal(nodes['manual-address'].textContent, address);
  if (drag) {
    assert.match(nodes.settings.textContent, browser === 'edge' ? /left sidebar/ : /top right/);
    assert.match(nodes['load-step'].textContent, /Drag PageHop\.zip/);
    assert.equal(nodes['mode-name'].textContent, 'Developer mode');
    assert.equal(nodes.archive.querySelector('span').textContent, 'Download PageHop.zip');
    nodes['show-drag'].click();
    assert.equal(nodes['drag-demo'].hidden, true);
  } else if (browser === 'firefox') {
    assert.match(nodes['load-step'].textContent, /manifest\.json/);
  } else if (browser === 'safari') {
    assert.match(nodes['load-step'].textContent, /Add Temporary Extension/);
  } else {
    assert.match(nodes.settings.textContent, /Speed mode/);
  }
  const chromeOption = options.find(o => o.dataset.browser === 'chrome');
  assert.equal(chromeOption.disabled, false);
  if (browser !== 'chrome') {
    assert.equal(store.href, undefined, 'Language changes keep unavailable stores inactive');
    nodes.browsers.open = true;
    chromeOption.click();
    assert.equal(nodes.browsers.open, false);
    assert.equal(nodes.steps.hidden, false, 'Switching to Chrome keeps the guide open');
    assert.equal(nodes['selected-browser']['data-current'], false);
    assert.equal(nodes['store-status'].textContent, '');
    assert.equal(nodes.archive.href, 'PageHop.zip');
    assert.equal(nodes['show-drag'].hidden, false);
    assert.equal(nodes['folder-tree'].hidden, true);
  }
  assert.equal(new URL(store.href).origin, 'https://chromewebstore.google.com');
}

async function checkCopy() {
  for (const [ua, url] of [[chrome, 'chrome://extensions/'], [chrome + ' Edg/134.0', 'edge://extensions/'],
    ['Firefox/140.0', 'about:debugging']]) {
    const {nodes, navigator, locale, window, expire} = page(ua, undefined, '#install');
    const copy = nodes['copy-address'];
    const label = copy.querySelector('span');
    const address = nodes['manual-address'];
    assert.equal(label.textContent, url);
    await copy.click();
    assert.equal(window.selection, url);
    assert.equal(address.hidden, false);
    assert.match(label.textContent, /手动复制/);
    let copied;
    navigator.clipboard = {writeText: async value => { copied = value; }};
    await copy.click();
    assert.equal(copied, url);
    assert.equal(address.hidden, true);
    assert.match(label.textContent, /已复制.*地址栏/);
    locale.render('en');
    assert.equal(label.textContent, url);
    await copy.click();
    assert.match(label.textContent, /Copied.*address bar/);
    expire();
    assert.equal(label.textContent, url);
    const pending = copy.click();
    locale.render('zh');
    await pending;
    assert.equal(label.textContent, url);
  }
}
checkCopy().then(() => console.log('Browser detection, store icons, manual installation and URL copying passed'));
