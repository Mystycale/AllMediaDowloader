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
  if (current.saving) {
    // Allow the assistant to remove the temporary file before it exits.
    try { current.port.postMessage({action: "release"}); } catch { /* already closed */ }
  }
  publish({request: current.request, ...result});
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

function start(request) {
  if (job) return;
  publish({request, status: "working"});
  const port = api.runtime.connectNative("io.github.mystycale.allmedia");
  const current = job = {request, port};
  port.onMessage.addListener(data => {
    if (job !== current) return;
    if (data.status === "file") save(current, data);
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
}

api.runtime.onConnect.addListener(view => {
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
    } else if (["fetch", "download"].includes(message.action)) {
      start(message);
    }
  });
});
