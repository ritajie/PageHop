// Only the site and manual background load this file. Never inject it into a tab.
const PageHopUsage = (() => {
  const endpoint = 'https://eu.i.posthog.com/i/v0/e/';
  const pending = new Set();

  function cancel() {
    for (const controller of pending) controller.abort();
  }

  // One retry with the same event UUID. Nothing is queued on disk.
  async function send(event, properties, id, allowed) {
    const controller = new AbortController();
    pending.add(controller);
    const {signal} = controller;
    try {
      const body = JSON.stringify({
        api_key: 'phc_szqkBFfXVJoivfKvne8MzEHR5KwiPMvcR4UuJGhYouh8',
        uuid: crypto.randomUUID(), event, distinct_id: id,
        properties: {...properties, $process_person_profile: false, $geoip_disable: true, $ip: null},
      });
      for (let attempt = 0; attempt < 2; attempt++) {
        if ((allowed && !await allowed()) || signal.aborted) return;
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

  function game(action, elapsed, channel, id, allowed, version) {
    const event = {start:'game_start', restart:'game_restart', revive:'game_revive', stop:'game_end'}[action];
    if (typeof event !== 'string' || !Number.isFinite(elapsed) || elapsed < 0) return;
    const fields = {channel};
    if (version) fields.version = version;
    if (action === 'stop') fields.duration_seconds = Math.round(elapsed);
    return send(event, fields, id, allowed);
  }
  return {cancel, send, game};
})();
