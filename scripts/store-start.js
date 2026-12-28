// Installed as start.js in store archives. Browser stores handle updates.
{
  const launch = () => {
    window.__pageHopStart();
    window.__pageHop_v1?.setUpdate(false, '#store');
  };
  const ready = !window.__pageHop_v1 && window.__pageHopLocale?.ready;
  if (ready) ready.then(launch);
  else launch();
}
