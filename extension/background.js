const api = globalThis.browser ?? chrome;
let job;
let state = {status: "idle"};
const views = new Set();
const restored = api.storage.session.get("job").then(({job}) => {
  if (job) state = job.status === "working"
    ? {...job, status: "error", text: "Se interrumpió la descarga. Vuelve a intentarlo."}
    : job;
});

function publish(next) {
  state = next;
  if (state.status !== "working" || !state.text) api.storage.session.set({job: state});
  for (const view of views) view.postMessage(state);
  api.action.setBadgeBackgroundColor({color: "#df2428"});
  api.action.setBadgeText({text: state.status === "working" ?
    (Number.isFinite(state.percent) ? Math.floor(state.percent) + "%" : "…") : ""});
}

const cancelled = {status: "cancelled", text: "Operación cancelada."};
const saveError = {status: "error", text: "No se pudo guardar. Revisa las descargas del navegador."};

function finish(current, result) {
  if (job !== current) return;
  job = null;
  current.player?.disconnect();
  if (current.saving) {
    // Allow the assistant to remove the temporary file before it exits.
    try { current.port.postMessage({action: "release"}); } catch { /* already closed */ }
  }
  const retry = current.request.action === "tabAudio" && result.status === "error";
  publish({request: current.request, tabAudio: retry, ...result});
}

async function checkDownload(current) {
  try {
    const [item] = await api.downloads.search({id: current.id});
    if (!item || item.error === "USER_CANCELED") {
      finish(current, cancelled);
    } else if (item.state === "complete") {
      finish(current, {
        status: "done", text: item.filename.split(/[\\/]/).pop(),
        path: item.filename, percent: 100
      });
    } else if (item.state === "interrupted") {
      finish(current, saveError);
    }
  } catch {
    finish(current, saveError);
  }
}

api.downloads.onChanged.addListener(change => {
  if (job?.id === change.id && (change.state || change.error)) checkDownload(job);
});
api.downloads.onErased.addListener(id => {
  if (job?.id === id) finish(job, cancelled);
});

async function save(current, file) {
  current.saving = true;
  publish({request: current.request, status: "working", text: "Guardando en el navegador…"});
  try {
    // Leave saveAs unset unless the user explicitly requests a dialog.
    const id = await api.downloads.download({
      url: file.url, filename: file.filename, conflictAction: "uniquify",
      ...(current.request.ask ? {saveAs: true} : {})
    });
    if (job !== current) {
      await api.downloads.cancel(id);
      return;
    }
    current.id = id;
    // Fast local transfers can finish before the promise returns the ID.
    await checkDownload(current);
  } catch (error) {
    finish(current, /cancel|abort/i.test(error.message) ? cancelled : saveError);
  }
}

function playerError(current, text) {
  if (job !== current) return;
  try { current.port.postMessage({action: "cancel"}); } catch { /* already closed */ }
  finish(current, {status: "error", text});
}

async function connectPlayer(current) {
  publish({request: current.request, status: "working", text: "Buscando el vídeo en la pestaña…"});
  try {
    const [tab] = await api.tabs.query({active: true, lastFocusedWindow: true});
    if (job !== current) return;
    const target = new URL(current.request.url);
    const videoId = target.pathname.match(/^\/@[^/]+\/video\/(\d+)\/?$/)?.[1];
    const active = new URL(tab.url);
    if (target.hostname !== "www.tiktok.com" || !videoId ||
        active.origin !== "https://www.tiktok.com" ||
        active.pathname.match(/^\/@[^/]+\/video\/(\d+)\/?$/)?.[1] !== videoId) {
      throw new Error();
    }
    current.tabId = tab.id;
    current.videoId = videoId;
    await api.scripting.executeScript({target: {tabId: tab.id}, files: ["tab-audio.js"]});
    setTimeout(() => {
      if (job === current && !current.player && !current.transferred) {
        playerError(current, "No se pudo iniciar la extracción. Recarga la pestaña de TikTok.");
      }
    }, 5000);
  } catch {
    playerError(current, "Abre el vídeo en TikTok y pulsa la extensión en esa pestaña. Puedes dejarlo en pausa.");
  }
}

function attachPlayer(player) {
  const current = job;
  if (!current?.videoId || current.player || player.sender.tab?.id !== current.tabId ||
      player.sender.frameId !== 0 || current.transferred) {
    player.disconnect();
    return;
  }
  current.player = player;
  player.onDisconnect.addListener(() => {
    if (!current.transferred) playerError(current, "Se cerró la pestaña antes de descargar el vídeo.");
  });
  player.onMessage.addListener(msg => {
    if (job !== current || current.transferred) return;
    if (msg.action === "error") {
      playerError(current, msg.text);
    } else if (msg.action === "chunk") {
      current.port.postMessage({action: "chunk", data: msg.data, total: msg.total});
    } else if (msg.action === "end") {
      current.transferred = true;
      current.port.postMessage({action: "end"});
      player.disconnect();
      current.player = null;
      publish({request: current.request, status: "working", text: "Preparando el audio…"});
    }
  });
  publish({request: current.request, status: "working", text: "Descargando vídeo temporal…"});
  player.postMessage({videoId: current.videoId});
}

function start(request) {
  if (job) return;
  publish({request, status: "working"});
  const port = api.runtime.connectNative("io.github.mystycale.allmedia");
  const current = job = {request, port};
  port.onMessage.addListener(data => {
    if (job !== current) return;
    if (data.status === "chunk" && current.player) {
      // Only let the tab send more bytes once the helper has written the previous block.
      current.player.postMessage({action: "next"});
      const now = Date.now();
      if (now - (current.lastProgress || 0) < 200) return;
      current.lastProgress = now;
      const mb = (data.received / 1048576).toFixed(1);
      publish({request, status: "working", text: `Descargando vídeo · ${mb} MB`,
               percent: data.total ? Math.min(99, Math.floor(100 * data.received / data.total)) : null});
    } else if (data.status === "error" && data.tabAudio && request.action === "download" &&
               request.format === "mp3") {
      // Retry once, only when the user has requested the MP3, never on Analyze.
      job = null;
      start({...request, action: "tabAudio"});
    } else if (data.status === "file") save(current, data);
    else if (data.status === "working") publish({request, ...data});
    else finish(current, data);
  });
  port.onDisconnect.addListener(() => {
    const error = port.error || api.runtime.lastError;
    if (job !== current) return;
    finish(current, {status: "error", text: error ?
      "No se pudo conectar. Ejecuta install.py en tu equipo." :
      "El asistente se cerró. Vuelve a intentarlo."});
  });
  port.postMessage({...request, delivery: "browser"});
  if (request.action === "tabAudio") connectPlayer(current);
}

api.runtime.onConnect.addListener(view => {
  if (view.name === "tiktok-player") return attachPlayer(view);
  if (view.name !== "popup") return;
  views.add(view);
  view.onDisconnect.addListener(() => views.delete(view));
  restored.then(() => { if (views.has(view)) view.postMessage(state); });
  view.onMessage.addListener(async message => {
    await restored;
    if (message.action === "cancel" && job) {
      if (job.id !== undefined) {
        const current = job;
        try { await api.downloads.cancel(current.id); } catch { /* may have completed */ }
        await checkDownload(current);
      } else {
        if (!job.saving) job.port.postMessage({action: "cancel"});
        finish(job, cancelled);
      }
    } else if (message.action === "reset" && !job) {
      publish({status: "idle"});
    } else if (message.action === "tabAudio" && state.tabAudio &&
               message.url === state.request.url && message.format === "mp3") {
      start(message);
    } else if (["fetch", "download"].includes(message.action)) {
      start(message);
    }
  });
});
