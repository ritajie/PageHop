// Only the published site reports events. Local previews stay offline.
(() => {
  if (location.origin !== 'https://ritajie.github.io' ||
      !location.pathname.startsWith('/PageHop/') || !crypto.randomUUID) return;
  const usage = PageHopUsage;
  const channel = document.getElementById('demo-controls') ? 'demo' : 'home';
  const pageId = crypto.randomUUID();
  usage.send('site_visit', {channel}, pageId);

  if (channel === 'demo') {
    window.__pageHopObserve = game => {
      if (!game || game.onRound) return;
      const id = crypto.randomUUID();
      game.onRound = (action, elapsed) => {
        if (action === 'stop') game.onRound = null;
        usage.game(action, elapsed, channel, id);
      };
      game.onRound('start', 0);
    };
  }
  for (const [selector, event] of [['#archive', 'download_click'], ['#store-search', 'store_click'],
    ['a[href="demo.html"]', 'demo_click'], ['#releases', 'releases_click']]) {
    for (const link of document.querySelectorAll(selector)) {
      link.addEventListener('click', click => {
        if (click.isTrusted && link.hasAttribute('href') && !click.defaultPrevented) {
          usage.send(event, {channel}, pageId);
        }
      });
    }
  }
})();
