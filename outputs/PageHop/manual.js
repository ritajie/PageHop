// Chromium uses a classic service worker. Firefox and Safari load these
// scripts in order via background.scripts. Store packages omit this entry.
if (typeof importScripts === 'function') importScripts('worker.js', 'version.js', 'usage.js');

(() => {
  const home = 'https://ritajie.github.io/PageHop/';
  const cacheKey = 'pagehop.update';
  let pending, cached;

  const firefox = api.runtime.getManifest().browser_specific_settings?.gecko;
  async function permissions() {
    const {data_collection = []} = await api.permissions.getAll();
    return {
      stats: data_collection.includes('technicalAndInteraction'),
      geo: data_collection.includes('locationInfo'),
    };
  }
  if (firefox) api.permissions.onRemoved.addListener(change => {
    if (change.data_collection?.some(key => ['technicalAndInteraction', 'locationInfo'].includes(key))) {
      PageHopUsage.cancel();
    }
  });

  async function check() {
    const session = api.storage?.session;
    if (!cached && session) {
      try { cached = (await session.get(cacheKey))[cacheKey]; } catch {}
    }
    if (!(cached?.until > Date.now())) {
      const version = await PageHopVersion.read(home + 'version.json');
      // Keep the last known version on a transient failure. Retry only on
      // another launch, after six hours on success or 15 minutes on failure.
      cached = {version: version || cached?.version, until: Date.now() + (version ? 360 : 15) * 60000};
      try { await session?.set({[cacheKey]: cached}); } catch {}
    }
    return PageHopVersion.compare(cached.version, api.runtime.getManifest().version);
  }

  api.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== api.runtime.id || !sender.tab || sender.frameId > 0) return;
    if (message?.type === 'pagehop.round') {
      if (sender.tab.incognito) return;
      if (typeof message.id !== 'string' || !/^\d{1,10}(-\d{1,10}){3}$/.test(message.id)) return;
      const {version} = api.runtime.getManifest();
      const result = PageHopUsage.game(message.action, message.elapsed, 'manual', message.id,
        firefox ? permissions : null, version);
      if (!result) return;
      result.then(() => reply(null));
      return true;
    }
    if (message !== 'pagehop.check') return;
    pending ??= check().finally(() => { pending = null; });
    pending.then(result => reply({available: result > 0}), () => reply({available: false}));
    return true;
  });

  // A direct visit to the homepage can query the enabled Chromium build.
  // This channel cannot start the game or initiate a network request.
  api.runtime.onMessageExternal?.addListener((message, sender, reply) => {
    if (sender.id || sender.frameId !== 0 || message !== 'pagehop.version') return;
    const page = sender.url?.split(/[?#]/)[0];
    if (page !== home && page !== home + 'index.html') return;
    reply({version: api.runtime.getManifest().version});
  });
})();
