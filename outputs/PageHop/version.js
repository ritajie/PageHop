// Shared by the manual extension and the homepage. Only read a version,
// never a download URL or code from the response.
const PageHopVersion = (() => {
  function parse(value) {
    if (typeof value !== 'string' || !/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){0,3}$/.test(value)) return;
    const parts = value.split('.').map(Number);
    if (parts.some(n => n > 65535) || !parts.some(Boolean)) return;
    while (parts.length < 4) parts.push(0);
    return parts;
  }

  function compare(latest, installed) {
    const a = parse(latest), b = parse(installed);
    if (!a || !b) return;
    for (let i = 0; i < 4; i++) {
      if (a[i] !== b[i]) return Math.sign(a[i] - b[i]);
    }
    return 0;
  }

  async function read(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, {
        signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
        cache: 'no-cache', redirect: 'error',
      });
      if (!response.ok) return;
      const data = await response.json();
      if (parse(data?.version)) return data.version;
    } catch {
      // Offline, unavailable or malformed metadata must never block a game.
    } finally {
      clearTimeout(timeout);
    }
  }
  return {compare, read};
})();
