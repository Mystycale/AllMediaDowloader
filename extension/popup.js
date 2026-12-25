const api = globalThis.browser ?? chrome;
const port = api.runtime.connect({name: "popup"});
const $ = selector => document.querySelector(selector);
const input = $("#url");
const ask = $("#ask");
const preference = api.storage.local.get("alwaysAsk").then(({alwaysAsk}) => {
  ask.checked = alwaysAsk === true;
});
ask.onchange = () => api.storage.local.set({alwaysAsk: ask.checked});
const choices = {mp4: [1080, 720, 480, 360], mp3: [320, 256, 192, 128]};
const labels = {mp4: ["Full HD", "HD", "SD", "Básica"], mp3: ["Máxima", "Alta", "Media", "Básica"]};
const selected = {mp4: 1080, mp3: 320};
let format = "mp4";
let state = {status: "idle"};
let busy = false;

function renderChoices() {
  for (const key of ["mp4", "mp3"]) {
    $("#" + key).setAttribute("aria-pressed", key === format);
  }
  $("#quality").replaceChildren(...choices[format].map((value, i) => {
    const button = document.createElement("button");
    button.textContent = value + (format === "mp4" ? "p" : " kbps");
    const small = document.createElement("small");
    small.textContent = labels[format][i];
    button.append(small);
    button.setAttribute("aria-pressed", selected[format] === value);
    button.onclick = () => {
      selected[format] = value;
      renderChoices();
      $("#quality").children[i].focus();
    };
    return button;
  }));
}

function render() {
  const site = detect(input.value);
  for (const item of document.querySelectorAll("[data-site]")) {
    item.classList.toggle("active", item.dataset.site === site?.platform);
  }
  busy = state.status === "working";
  const fromTab = state.tabAudio && format === "mp3";
  $("#download span").textContent = fromTab ? "Descargar MP3 desde la pestaña" : "Descargar " + format.toUpperCase();
  $("#clear").hidden = busy || !input.value;
  $("#cancel").hidden = !busy;
  for (const e of document.querySelectorAll("input, button:not(#cancel)")) e.disabled = busy;
  const done = state.status === "done";
  let message = state.text || (busy ? "Conectando…" : site ? site.platform + " · Listo para descargar" :
    input.value ? "Enlace no compatible. Pega la URL del vídeo." : "Pega un enlace para comenzar");
  if (done) message = "✓ Guardado · " + state.text;
  if (fromTab && state.request?.action !== "tabAudio") {
    message += " Abre la extensión en la pestaña del vídeo. Puedes dejarlo en pausa.";
  }
  if (state.status === "ready" && state.duration) {
    message = Math.floor(state.duration / 60) + ":" + String(Math.floor(state.duration % 60)).padStart(2, "0") + " · " + state.text;
  }
  $("#feedback").dataset.state = state.status;
  $("#message").textContent = message;
  $("#message").title = state.path || message;
  const known = Number.isFinite(state.percent);
  $("#percent").textContent = known ? Math.floor(state.percent) + "%" : "";
  if (busy && !known) $("progress").removeAttribute("value");
  else $("progress").value = state.percent || 0;
}

async function submit(action) {
  await preference;
  if (busy) return;
  const site = detect(input.value);
  if (!site) {
    state = {status: "error", text: "Pega un enlace de vídeo compatible."};
    input.focus();
    render();
    return;
  }
  state = {status: "working"};
  render();
  port.postMessage({action, url: site.url, format, quality: selected[format], ask: ask.checked});
}

input.oninput = () => {
  if (state.status !== "idle") port.postMessage({action: "reset"});
  state = {status: "idle"};
  render();
};
$("#clear").onclick = () => {
  input.value = "";
  input.oninput();
  input.focus();
};
$("#form").onsubmit = e => { e.preventDefault(); submit("fetch"); };
$("#download").onclick = () => submit(state.tabAudio && format === "mp3" ? "tabAudio" : "download");
$("#cancel").onclick = () => port.postMessage({action: "cancel"});
for (const key of Object.keys(choices)) {
  $("#" + key).onclick = () => {
    format = key;
    renderChoices();
    render();
  };
}
port.onMessage.addListener(next => {
  state = next;
  if (next.request) {
    input.value = next.request.url;
    format = next.request.format;
    selected[format] = next.request.quality;
    renderChoices();
  }
  render();
});
renderChoices();
render();
