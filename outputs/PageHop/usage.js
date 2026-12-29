// Only the site and manual background load this file. Never inject it into a tab.
const PageHopUsage = (() => {
  const endpoint = 'https://eu.i.posthog.com/i/v0/e/';
  const pending = new Set();

  // Use the browser making the request, never the selected install guide.
  // Only fixed labels and a major version may leave the client.
  function device({userAgent = '', userAgentData} = {}) {
    const brands = userAgentData?.brands ?? [];
    const browsers = [
      ['360', /^(?:360|Qihoo)/i, /\b(?:360SE|360EE|QihooBrowser)\b(?:\/(\d+))?/i],
      ['Edge', /^Microsoft Edge$/, /\b(?:Edge|Edg|EdgA|EdgiOS)\/(\d+)/],
      ['Firefox', /^Firefox$/, /\b(?:Firefox|FxiOS)\/(\d+)/],
      ['Opera', /^Opera/, /\bOPR\/(\d+)/],
      ['Samsung Internet', /^Samsung Internet$/, /\bSamsungBrowser\/(\d+)/],
      ['Other', /^Brave$/, /\b(?:Vivaldi|YaBrowser|UCBrowser|QQBrowser|MicroMessenger|Electron|DuckDuckGo|wv)\b/i],
      ['Chrome', /^Google Chrome$/, /\b(?:Chrome|CriOS|HeadlessChrome)\/(\d+)/],
      ['Safari', /^Safari$/, /\bVersion\/(\d+).*\bSafari\//],
    ];
    const platform = userAgentData?.platform || userAgent;
    const systems = [
      ['Android', /Android/i], ['iOS', /iPhone|iPad|iPod|iOS/i],
      ['Windows', /Windows/i], ['Chrome OS', /CrOS|Chrome OS/i],
      ['macOS', /Macintosh|Mac OS|macOS/i], ['Linux', /Linux/i],
    ];
    const fields = {$browser: 'Other', $os: systems.find(([, re]) => re.test(platform))?.[0] ?? 'Other'};
    for (const [name, brand, token] of browsers) {
      const hint = brands.find(item => brand.test(item.brand));
      const match = userAgent.match(token);
      if (!hint && !match) continue;
      if (name === 'Chrome' && brands.length && !hint) break;
      fields.$browser = name;
      const major = String(hint?.version ?? match?.[1] ?? '').split('.')[0];
      if (name !== 'Other' && /^[1-9]\d{0,3}$/.test(major)) fields.$browser_version = Number(major);
      break;
    }
    return fields;
  }

  function cancel() {
    for (const controller of pending) controller.abort();
  }

  // One retry with the same event UUID. Nothing is queued on disk.
  async function send(event, properties, id, permissions) {
    const controller = new AbortController();
    pending.add(controller);
    const {signal} = controller;
    try {
      const access = permissions ? await permissions() : {stats:true, geo:true};
      if (!access.stats || signal.aborted) return;
      const detailed = ['site_visit', 'download_click', 'game_start'].includes(event);
      // PostHog enriches from the connection before the project's IP discard step.
      const privacy = detailed && access.geo ? {} : {$geoip_disable: true, $ip: null};
      const body = JSON.stringify({
        api_key: 'phc_szqkBFfXVJoivfKvne8MzEHR5KwiPMvcR4UuJGhYouh8',
        uuid: crypto.randomUUID(), event, distinct_id: id,
        properties: {...properties, ...(detailed ? device(globalThis.navigator) : {}),
          ...privacy, $process_person_profile: false},
      });
      for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt && permissions) {
          const current = await permissions();
          if (!current.stats || (detailed && access.geo && !current.geo)) return;
        }
        if (signal.aborted) return;
        const request = new AbortController();
        const abort = () => request.abort();
        signal.addEventListener('abort', abort);
        const timeout = setTimeout(abort, 5000);
        try {
          const result = await fetch(endpoint, {
            method: 'POST', headers: {'Content-Type': 'application/json'}, body,
            credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
            keepalive: true, signal: request.signal,
          });
          if (result.status < 500) return;
        } catch {
          // An offline game must keep working.
        } finally {
          clearTimeout(timeout);
          signal.removeEventListener('abort', abort);
        }
        if (attempt || signal.aborted) return;
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    } catch {
      // Permissions or crypto may be unavailable.
    } finally {
      pending.delete(controller);
    }
  }

  function game(action, elapsed, channel, id, permissions, version) {
    const event = {start:'game_start', restart:'game_restart', revive:'game_revive', stop:'game_end'}[action];
    if (typeof event !== 'string' || !Number.isFinite(elapsed) || elapsed < 0) return;
    const fields = {channel};
    if (version) fields.version = version;
    if (action === 'stop') fields.duration_seconds = Math.round(elapsed);
    return send(event, fields, id, permissions);
  }
  return {cancel, send, game};
})();
