// Injected only after "Extraer MP3 de esta pestaña" on a matching TikTok page.
(() => {
  const port = (globalThis.browser ?? chrome).runtime.connect({name: "tiktok-player"});
  const listeners = new AbortController();
  let video, stream, recorder, timer, original;
  let closed = false;
  let queue = Promise.resolve();

  function cleanUp() {
    if (closed) return;
    closed = true;
    listeners.abort();
    clearInterval(timer);
    if (recorder?.state === "recording") recorder.stop();
    for (const track of stream?.getTracks() ?? []) track.stop();
    if (original && video.currentSrc === original.src) {
      video.loop = original.loop;
      video.playbackRate = original.rate;
      video.currentTime = original.time;
      if (original.paused) video.pause();
      else video.play().catch(() => {});
    }
  }

  function fail(text) {
    if (closed) return;
    port.postMessage({action: "error", text});
    cleanUp();
  }

  function toBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  port.onDisconnect.addListener(cleanUp);
  port.onMessage.addListener(async ({videoId}) => {
    const matches = () => location.origin === "https://www.tiktok.com" &&
      location.pathname.match(/^\/@[^/]+\/video\/(\d+)\/?$/)?.[1] === videoId;
    const visible = [...document.querySelectorAll("video")].filter(v => {
      const r = v.getBoundingClientRect();
      return v.readyState >= 2 && v.currentSrc && !v.mediaKeys && Number.isFinite(v.duration) &&
        v.duration > 0 && r.width > 0 && r.height > 0 &&
        getComputedStyle(v).visibility === "visible" &&
        r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    });
    const playing = visible.filter(v => !v.paused);
    video = playing.length === 1 ? playing[0] : visible.length === 1 ? visible[0] : null;
    if (!matches() || !video) return fail("No se encontró un único vídeo visible y reproducible.");
    const unsupported = "El navegador no permite obtener el audio de este reproductor.";
    try {
      const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus"]
        .find(type => MediaRecorder.isTypeSupported(type));
      const capture = video.captureStream ?? video.mozCaptureStream;
      if (!mimeType || !capture) return fail(unsupported);
      const duration = video.duration;
      original = {loop: video.loop, rate: video.playbackRate, time: video.currentTime,
                  paused: video.paused, src: video.currentSrc};
      video.pause();
      video.loop = false;
      video.playbackRate = 1;
      video.currentTime = 0;
      if (video.seeking) await new Promise((resolve, reject) => {
        const timeout = setTimeout(reject, 10000);
        video.addEventListener("seeked", () => { clearTimeout(timeout); resolve(); }, {once: true});
      });
      if (closed) return;
      if (!matches() || video.currentSrc !== original.src) return fail("Cambió el vídeo.");
      stream = capture.call(video);
      const [audio] = stream.getAudioTracks();
      if (!audio) return fail(unsupported);
      recorder = new MediaRecorder(new MediaStream([audio]), {mimeType, audioBitsPerSecond: 320000});
      // TikTok may immediately rewind the player, even with video.loop disabled.
      let completed = false;
      let lastTime = 0;
      function complete() {
        completed = true;
        if (recorder.state === "recording") recorder.stop();
      }
      video.addEventListener("ended", complete, {signal: listeners.signal});
      video.addEventListener("seeking", () => {
        if (video.currentTime < 0.5 && lastTime > duration - 0.6) complete();
      }, {signal: listeners.signal});
      recorder.ondataavailable = event => {
        if (closed || !event.data.size) return;
        const percent = completed ? 99 : Math.min(99, Math.floor(100 * video.currentTime / duration));
        queue = queue.then(async () => {
          // Keep each native message well below 1 MiB, including base64 overhead.
          for (let i = 0; i < event.data.size && !closed; i += 262144) {
            const data = await toBase64(event.data.slice(i, i + 262144));
            if (!closed) port.postMessage({action: "audio", data, percent});
          }
        }).catch(() => fail(unsupported));
      };
      recorder.onerror = () => fail(unsupported);
      recorder.onstop = async () => {
        await queue;
        if (closed) return;
        if (!matches() || (!completed && Math.max(lastTime, video.currentTime) + 0.4 < duration)) {
          return fail("La reproducción se interrumpió.");
        }
        port.postMessage({action: "end"});
        cleanUp();
      };
      recorder.start(1000);
      let lastChange = Date.now();
      timer = setInterval(() => {
        if (closed || recorder.state !== "recording") return;
        if (!matches() || !video.isConnected || video.currentSrc !== original.src) {
          return fail("Cambió el vídeo durante la extracción.");
        }
        if (video.ended || (lastTime > duration - 0.6 && video.currentTime < 0.5)) return complete();
        if (lastTime > duration - 0.6 && (video.paused || audio.muted)) return complete();
        if (video.paused || video.playbackRate !== 1 || video.currentTime < lastTime - 0.3) {
          return fail("La reproducción se interrumpió.");
        }
        if (video.currentTime > lastTime) lastChange = Date.now();
        if (Date.now() - lastChange > 15000 || (audio.muted && video.currentTime > 1)) {
          return fail(unsupported);
        }
        lastTime = video.currentTime;
      }, 250);
      await video.play();
    } catch {
      fail(unsupported);
    }
  });
})();
