{
  function connect(game) {
    const runtime = (globalThis.browser ?? window.chrome)?.runtime;
    if (!game || !runtime?.id) return;
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    game.onRound = (action, elapsed) => {
      if (action === 'stop') game.onRound = null;
      try {
        runtime.sendMessage({type:'pagehop.round', id, action, elapsed}).catch(() => {});
      } catch { /* Extension reloaded. */ }
    };
    game.onRound('start', 0);
  }
  const checkUpdate = async game => {
    const runtime = (globalThis.browser ?? window.chrome)?.runtime;
    if (!game || !runtime?.getManifest) return;
    const {background} = runtime.getManifest();
    if (!background) return;
    const result = await runtime.sendMessage('pagehop.check');
    if (game !== window.__pageHop_v1 || !result?.available) return;
    // Browsers without Chromium's external messaging can open the guide directly.
    game.setUpdate?.(true, background.scripts ? '#update' : '');
  };
  const launch = () => {
    const existing = window.__pageHop_v1;
    window.__pageHopStart();
    if (!existing) {
      try { connect(window.__pageHop_v1); } catch { /* Statistics must not block play. */ }
    }
    checkUpdate(window.__pageHop_v1).catch(() => {});
  };
  const ready = !window.__pageHop_v1 && window.__pageHopLocale?.ready;
  if (ready) ready.then(launch);
  else launch();
}
