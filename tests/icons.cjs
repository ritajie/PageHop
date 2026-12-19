const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('outputs/PageHop/game.js', 'utf8');
const iconCode = source.slice(source.indexOf('  let avatar=null'), source.indexOf('\n  function drawAvatar'));
const favicon = 'https://i0.hdslb.com/bfs/static/jinkela/long/images/favicon.ico';
const cover = 'https://i1.hdslb.com/bfs/archive/a9b865da54db0143775e3fac7e7a167ba86c2163.jpg@57w_57h.avif';
const root = 'https://www.bilibili.com/favicon.ico';
const link = (href, rel='shortcut icon', sizes=[]) => ({href, rel, sizes});
function run(links, images, dpr=2) {
  const requested = [];
  const context = {
    document: {querySelectorAll: () => links},
    location: {protocol:'https:', origin:'https://www.bilibili.com'},
    devicePixelRatio:dpr, controller: new AbortController(),
    MutationObserver: class {observe() {}}, matchMedia: () => ({matches:true}),
    Image: class {
      set src(url) {
        this.url=url;
        requested.push(url);
        const size=images[url];
        if (!size) return this.onerror();
        [this.naturalWidth,this.naturalHeight]=size;
        this.onload();
      }
    },
  };
  vm.runInNewContext(iconCode+'\nglobalThis.selected=avatar?.url;',context);
  return {selected:context.selected,requested};
}
const links = [link(favicon),link(cover,'apple-touch-icon')];
// A 32px favicon must survive the 48px retina target, even with a 57px cover.
assert.deepEqual(run(links,{[favicon]:[32,32],[cover]:[57,57]}),{
  selected:favicon,requested:[favicon,root],
});
assert.equal(run([...links].reverse(),{[favicon]:[16,16],[cover]:[57,57]},3).selected,favicon);
assert.equal(run(links,{[root]:[32,32],[cover]:[57,57]}).selected,root);
assert.equal(run(links,{[cover]:[57,57]}).selected,cover);
assert.equal(run(links,{}).selected,undefined);
assert.equal(run(links,{[favicon]:[1,1],[cover]:[57,57]}).selected,cover);
const large='https://example.com/large.png';
assert.equal(run([...links,link(large)],{[favicon]:[16,16],[large]:[64,64]}).selected,large);
assert.equal(run([link(large,'ICON',['64x64']),...links],{[large]:[64,64],[cover]:[57,57]}).selected,large);
console.log('favicon priority, retina sizes, root and touch fallbacks passed');
