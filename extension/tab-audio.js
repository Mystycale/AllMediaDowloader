// Only runs in the active tab for the requested TikTok post. Never control playback.
(() => {
  const port = (globalThis.browser ?? chrome).runtime.connect({name: "tiktok-player"});
  const controller = new AbortController();
  const {signal} = controller;
  let acknowledge, timeout;

  function stop() {
    clearTimeout(timeout);
    controller.abort();
    acknowledge?.();
  }

  function fail(text) {
    if (signal.aborted) return;
    port.postMessage({action: "error", text});
    stop();
  }

  function resetTimeout() {
    clearTimeout(timeout);
    timeout = setTimeout(() => fail("Se interrumpió la descarga de TikTok. Vuelve a intentarlo."), 30000);
  }

  function sources(videoId) {
    const videos = [...document.querySelectorAll("video")].filter(video => {
      const r = video.getBoundingClientRect();
      return r.width && r.height && r.bottom > 0 && r.top < innerHeight &&
        r.right > 0 && r.left < innerWidth && getComputedStyle(video).visibility === "visible";
    });
    if (videos.some(v => v.mediaKeys)) return [];
    const urls = new Set();
    function add(value, limit = 7) {
      if (urls.size >= limit || !value || typeof value !== "string") return;
      let url;
      try { url = new URL(value, location.href); } catch { return; }
      if (url.protocol === "blob:" && url.origin === location.origin) urls.add(url.href);
      if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
          /(^|\.)(tiktok|tiktokv|tiktokcdn|tiktokcdn-us|tiktokcdn-eu)\.com$/.test(url.hostname) &&
          !url.pathname.endsWith("/media-video-hvc1/")) urls.add(url.href);
    }
    // A MediaSource blob is not a downloadable file. Use the matching post's MP4
    // links when available, never the separate music track or a recommendation.
    function json(id) {
      try { return JSON.parse(document.getElementById(id)?.textContent || "null"); }
      catch { return null; }
    }
    const scope = json("__UNIVERSAL_DATA_FOR_REHYDRATION__")?.__DEFAULT_SCOPE__;
    const item = scope?.["webapp.video-detail"]?.itemInfo?.itemStruct;
    // Single-page navigation can leave the previous post and currentSrc in the DOM.
    if (item && (item.id !== videoId || !item.video)) return [];
    const video = item?.video ?? json("SIGI_STATE")?.ItemModule?.[videoId]?.video;
    for (const link of [video?.playAddr].flat()) add(link?.src ?? link);
    if (videos.length === 1) {
      const [player] = videos;
      if (player.hasAttribute("src")) add(player.src);
      for (const source of player.querySelectorAll("source")) add(source.src);
    }
    for (const rate of video?.bitrateInfo ?? []) {
      for (const url of rate.PlayAddr?.UrlList ?? []) add(url);
    }
    add(video?.downloadAddr ?? video?.download?.url, 8);
    return [...urls];
  }

  async function sendBlock(bytes, total) {
    // Base64 is required by Chromium's JSON ports. Keep a single block in flight.
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(new Blob([bytes]));
    });
    if (signal.aborted) return;
    await new Promise(resolve => {
      acknowledge = resolve;
      port.postMessage({action: "chunk", data, total});
    });
  }

  async function download(videoId) {
    const matches = () => location.origin === "https://www.tiktok.com" &&
      location.pathname.match(/^\/@[^/]+\/video\/(\d+)\/?$/)?.[1] === videoId;
    if (!matches()) return fail("Abre la pestaña del vídeo solicitado.");
    resetTimeout();
    const buffer = new Uint8Array(192 * 1024);
    candidates: for (const url of sources(videoId)) {
      if (signal.aborted) return;
      if (!matches()) return fail("Cambió el vídeo de la pestaña.");
      let response;
      try {
        response = await fetch(url, {signal, redirect: "error", credentials: "same-origin", cache: "no-store"});
      } catch { continue; }
      if (response.status !== 200 || !response.body ||
          /text\/|json|mpegurl/i.test(response.headers.get("content-type") || "")) {
        await response.body?.cancel();
        continue;
      }
      const total = Number(response.headers.get("content-length")) || 0;
      const reader = response.body.getReader();
      let used = 0, sent = false;
      while (!signal.aborted) {
        const {value, done} = await reader.read();
        if (!matches()) return fail("Cambió el vídeo de la pestaña.");
        if (done && !sent && used < 12) continue candidates;
        if (done) break;
        resetTimeout();
        for (let i = 0; i < value.length && !signal.aborted;) {
          const size = Math.min(buffer.length - used, value.length - i);
          buffer.set(value.subarray(i, i + size), used);
          used += size;
          i += size;
          // Some expired media links return a 200 with a non-video body.
          if (!sent && used >= 12 && String.fromCharCode(...buffer.subarray(4, 8)) !== "ftyp") {
            await reader.cancel();
            continue candidates;
          }
          if (used === buffer.length) {
            await sendBlock(buffer, total);
            sent = true;
            used = 0;
          }
        }
      }
      if (signal.aborted) return;
      if (used) await sendBlock(buffer.subarray(0, used), total);
      if (!matches()) return fail("Cambió el vídeo de la pestaña.");
      if (!signal.aborted) port.postMessage({action: "end"});
      stop();
      return;
    }
    fail("TikTok no ofrece un MP4 accesible en esta pestaña. Comprueba el acceso al vídeo y recarga la página.");
  }

  port.onDisconnect.addListener(stop);
  port.onMessage.addListener(message => {
    if (message.action === "next") {
      acknowledge?.();
      acknowledge = null;
    } else if (message.videoId) {
      download(message.videoId).catch(() => fail("No se pudo descargar el vídeo de la pestaña."));
    }
  });
})();
