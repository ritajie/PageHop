{
  const checkUpdate = async game => {
    const runtime = (globalThis.browser ?? window.chrome)?.runtime;
    if (!game || !runtime?.getManifest) return;
    const {background} = runtime.getManifest();
    if (!background) return;
    if (background.service_worker !== 'manual.js' && !background.scripts?.includes('manual.js')) {
      game.setUpdate?.(false, '#store');
      return;
    }
    const result = await runtime.sendMessage('pagehop.check');
    if (game !== window.__pageHop_v1 || !result?.available) return;
    // Browsers without Chromium's external messaging can open the guide directly.
    game.setUpdate?.(true, background.scripts ? '#update' : '');
  };
  const launch = () => {
    window.__pageHopStart();
    checkUpdate(window.__pageHop_v1).catch(() => {});
  };
  const ready = !window.__pageHop_v1 && window.__pageHopLocale?.ready;
  if (ready) ready.then(launch);
  else launch();
}
