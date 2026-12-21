"""Single-request native host. Only framed JSON may be written to stdout."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
from pathlib import Path
import re
import secrets
import struct
import subprocess
import sys
import tempfile
import threading
import time
from urllib.parse import quote, urlsplit

import yt_dlp
from yt_dlp.utils import DownloadError, sanitize_filename

CONFIG = Path(__file__).resolve().with_name("config.json")
CREATE_FLAGS = getattr(subprocess, "CREATE_NO_WINDOW", 0)
QUALITIES = {"mp4": (1080, 720, 480, 360), "mp3": (320, 256, 192, 128)}
SITES = {
    "youtube.com": ("youtube",), "youtu.be": ("youtube",),
    "tiktok.com": ("tiktok", r"vm\.tiktok"),
    "instagram.com": ("instagram",), "x.com": ("twitter", "twitter:broadcast"),
    "twitter.com": ("twitter", "twitter:broadcast"),
}


class UserError(Exception):
    pass


def receive(stream):
    header = stream.read(4)
    if not header:
        return None
    size, = struct.unpack("=I", header)
    if not 0 < size <= 16384:
        raise UserError("Solicitud demasiado larga.")
    return json.loads(stream.read(size))


def send(**payload):
    raw = json.dumps(payload, ensure_ascii=False).encode()
    sys.stdout.buffer.write(struct.pack("=I", len(raw)) + raw)
    sys.stdout.buffer.flush()


def validate(request):
    if not isinstance(request, dict) or request.get("action") not in ("fetch", "download"):
        raise UserError("Solicitud incorrecta.")
    url = request.get("url")
    if not isinstance(url, str) or len(url) > 2048 or re.search(r"[\s\\]", url):
        raise UserError("Enlace no válido.")
    parsed = urlsplit(url)
    domain = re.sub(r"^(?:www|music|m|mobile|vm|vt)\.", "", parsed.netloc.lower())
    if parsed.scheme != "https" or domain not in SITES or not parsed.path.strip("/"):
        raise UserError("Enlace no compatible.")
    if request.get("quality") not in QUALITIES.get(request.get("format"), ()):
        raise UserError("Formato o calidad incorrectos.")
    return domain


def probe(path, cfg):
    result = subprocess.run([cfg["ffprobe"], "-v", "error", "-show_streams", "-show_format",
                             "-of", "json", path], stdin=subprocess.DEVNULL, capture_output=True,
                            creationflags=CREATE_FLAGS, check=True, timeout=45)
    return json.loads(result.stdout)


def convert(source, output, fmt, quality, cfg, cancel, emit):
    meta = probe(source, cfg)
    video = next((s for s in meta["streams"] if s["codec_type"] == "video"
                  and not s["disposition"]["attached_pic"]), None)
    audio = next((s for s in meta["streams"] if s["codec_type"] == "audio"), None)
    duration = float(meta["format"].get("duration") or 0)
    args = [cfg["ffmpeg"], "-nostdin", "-loglevel", "error", "-progress", "pipe:1", "-i", source]
    if fmt == "mp3":
        if not audio:
            raise UserError("Este vídeo no tiene pista de audio.")
        args += ["-map", "0:a:0", "-c:a", "libmp3lame", "-b:a", f"{quality}k", "-ar", "44100"]
    else:
        if not video:
            raise UserError("Este enlace no contiene vídeo.")
        width, height = video["width"], video["height"]
        args += ["-map", "0:V:0", "-map", "0:a:0?", "-movflags", "+faststart"]
        if min(width, height) <= quality and video["codec_name"] == "h264" and video["pix_fmt"] == "yuv420p":
            args += ["-c:v", "copy"]
        else:
            # Limit the short side for horizontal videos and vertical Shorts alike.
            limit = min(width, height, quality) // 2 * 2
            scale = f"if(gt(iw\\,ih)\\,-2\\,{limit}):if(gt(iw\\,ih)\\,{limit}\\,-2)"
            args += ["-vf", f"scale={scale}", "-c:v", "libx264", "-preset", "veryfast",
                     "-crf", "19", "-pix_fmt", "yuv420p"]
        args += ["-c:a", "copy" if audio and audio["codec_name"] == "aac" else "aac"]
    label = "Convirtiendo a MP3" if fmt == "mp3" else "Preparando MP4"
    emit(status="working", text=label, percent=0)
    with subprocess.Popen([*args, "-map_metadata", "-1", output], stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
                          creationflags=CREATE_FLAGS) as proc:
        try:
            for line in proc.stdout:
                if cancel.is_set():
                    raise UserError("Cancelado.")
                if duration and line.startswith("out_time_us="):
                    value = line.strip().split("=")[1]
                    if value.isdigit():
                        emit(status="working", text=label, percent=min(99, int(value) // (10000 * duration)))
            if proc.wait():
                raise UserError("FFmpeg no pudo convertir el archivo. Comprueba los códecs y el espacio libre.")
        finally:
            if proc.poll() is None:
                proc.kill()


def suggested_name(title, suffix):
    name = sanitize_filename(title, restricted=False).strip(" .")
    name = name.encode("utf-8")[:180].decode("utf-8", errors="ignore").rstrip(" .") or "Media"
    if re.match(r"(?i)^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)", name):
        name = "_" + name
    return f"{name}.{suffix}"


def hand_off(source, filename, cancel, emit):
    """Stream a single temporary file to the browser without loading it into JS."""
    route = "/" + secrets.token_urlsafe(32) + "/media" + source.suffix
    size = source.stat().st_size
    sent = False

    class MediaHandler(BaseHTTPRequestHandler):
        timeout = 5

        def log_message(self, *args):
            pass  # Never log the one-use URL.

        def do_GET(self):
            nonlocal sent
            if self.headers.get("Host") != authority or self.path != route or cancel.is_set():
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("Content-Length", str(size))
            self.send_header("Content-Disposition", "attachment; filename*=UTF-8''" + quote(filename, safe=""))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            # The browser can pause reading while its file chooser is open.
            self.connection.settimeout(900)
            try:
                with source.open("rb") as stream:
                    while not cancel.is_set() and (block := stream.read(256 * 1024)):
                        self.wfile.write(block)
                sent = True
            except OSError:
                # The browser reports interrupted transfers through downloads.onChanged.
                return

    with HTTPServer(("127.0.0.1", 0), MediaHandler) as server:
        authority = f"127.0.0.1:{server.server_port}"
        server.timeout = 0.25
        deadline = time.monotonic() + 900
        emit(status="file", url=f"http://{authority}{route}", filename=filename)
        while not cancel.is_set() and not sent:
            if time.monotonic() >= deadline:
                raise UserError("Se agotó el tiempo para guardar el archivo.")
            server.handle_request()
    # Keep the native port alive until the browser confirms the final path.
    if sent and not cancel.wait(900):
        raise UserError("El navegador no confirmó el guardado a tiempo.")


def run_job(request, cfg, cancel, emit=send):
    site = validate(request)
    fmt, quality = request["format"], request["quality"]
    fetch = request["action"] == "fetch"
    if not fetch and request.get("delivery") != "browser":
        raise UserError("Recarga Media Downloader y acepta el permiso de descargas.")
    last = 0

    def progress(event):
        nonlocal last
        if cancel.is_set():
            raise UserError("Cancelado.")
        now = time.monotonic()
        if event["status"] != "downloading" or now - last < 0.2:
            return
        last = now
        total = event.get("total_bytes") or event.get("total_bytes_estimate")
        size = event.get("downloaded_bytes", 0)
        kind = "audio" if event["info_dict"].get("vcodec") == "none" else "vídeo"
        emit(status="working", text=f"Descargando {kind} · {size / 1048576:.1f} MB",
             percent=min(99, int(100 * size / total)) if total else None)

    def check(info, *, incomplete=False):
        if cancel.is_set():
            raise UserError("Cancelado.")
        if info.get("is_live") or info.get("live_status") == "is_upcoming":
            raise UserError("Los directos activos o programados no son compatibles.")

    emit(status="working", text="Analizando enlace…")
    with tempfile.TemporaryDirectory(prefix="media-downloader-") as directory:
        tmp = Path(directory)
        selector = "ba/b" if fmt == "mp3" else "bv*+ba/b/bv"
        if site == "tiktok.com":
            clean = "[format_id!^=download][format_note!*=?watermarked]"
            selector = ("b" + clean + "/ba") if fmt == "mp3" else ("b" + clean + "/bv" + clean + "+ba")
        options = {
            "allowed_extractors": list(SITES[site]), "noplaylist": True, "playlistend": 1,
            "quiet": True, "no_warnings": True, "noprogress": True, "logtostderr": True,
            "outtmpl": str(tmp / "source.%(ext)s"), "merge_output_format": "mkv",
            "format": selector, "format_sort": [f"res:{quality}", "vcodec:h264"] if fmt == "mp4" else [],
            "socket_timeout": 20, "retries": 2, "extractor_retries": 2, "fragment_retries": 2,
            "skip_unavailable_fragments": False, "match_filter": check, "progress_hooks": [progress],
            "ffmpeg_location": cfg["ffmpeg"], "js_runtimes": {"node": {"path": cfg["node"]}},
            "postprocessor_hooks": [lambda e: emit(status="working", text="Uniendo pistas…")
                                    if e["status"] == "started" else None],
        }
        with yt_dlp.YoutubeDL(options) as ydl:
            info = ydl.extract_info(request["url"], download=not fetch)
        if cancel.is_set():
            return
        if info and "entries" in info:
            info = next((entry for entry in info["entries"] if entry), None)
        if not info:
            raise UserError("No se encontró contenido multimedia.")
        title = str(info.get("title") or info.get("id") or "Media")[:200]
        if fetch:
            emit(status="ready", text=title, duration=info.get("duration"))
            return
        sources = [p for p in tmp.glob("source.*") if p.is_file() and p.name.count(".") == 1]
        if len(sources) != 1:
            raise UserError("No se pudo completar la descarga.")
        result = tmp / ("result." + fmt)
        convert(sources[0], result, fmt, quality, cfg, cancel, emit)
        if not cancel.is_set():
            hand_off(result, suggested_name(title, fmt), cancel, emit)


def main():
    if sys.platform == "win32":
        import msvcrt
        for stream in (sys.stdin, sys.stdout):
            msvcrt.setmode(stream.fileno(), os.O_BINARY)
    try:
        request = receive(sys.stdin.buffer)
        if request is None:
            return
        cancel = threading.Event()

        def listen():
            # Cancel, release after saving, or browser disconnect.
            try:
                os.read(sys.stdin.fileno(), 1)
            finally:
                cancel.set()

        threading.Thread(target=listen, daemon=True).start()
        cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
        run_job(request, cfg, cancel)
    except DownloadError as exc:
        detail = str(exc).lower()
        if "requested format" in detail:
            message = "Sin versión de reproducción compatible para este formato."
        elif any(word in detail for word in ("login", "sign in", "private", "cookies")):
            message = "La plataforma requiere iniciar sesión o bloqueó el acceso."
        elif any(word in detail for word in ("timeout", "timed out", "network", "resolve")):
            message = "Error de red. Revisa tu conexión e inténtalo de nuevo."
        else:
            message = "Contenido no disponible. Revisa el enlace o actualiza yt-dlp."
        send(status="error", text=message)
    except UserError as exc:
        send(status="error", text=str(exc))
    except (ValueError, TypeError):
        send(status="error", text="Datos incorrectos o formato no compatible.")
    except (OSError, subprocess.SubprocessError):
        send(status="error", text="Revisa FFmpeg y los permisos de la carpeta de destino.")
    except Exception:
        send(status="error", text="Error del asistente local. Prueba a actualizarlo.")


if __name__ == "__main__":
    main()
