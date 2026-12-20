{
  const ready = !window.__pageHop_v1 && window.__pageHopLocale?.ready;
  if (ready) ready.then(() => window.__pageHopStart());
  else window.__pageHopStart();
}
