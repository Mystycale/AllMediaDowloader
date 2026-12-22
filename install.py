"""Prepare the three browser folders and register the local download helper."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import venv

from asistente.dependencies import resolve_tools

ROOT = Path(__file__).resolve().parent
WIN = sys.platform == "win32"
REGISTRY = ("Microsoft\\Edge", "Google\\Chrome", "Mozilla")
CONFIG = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config")
LINUX = [CONFIG / app / "NativeMessagingHosts" for app in (
    "google-chrome", "google-chrome-for-testing", "chromium", "microsoft-edge"
)] + [Path.home() / ".mozilla/native-messaging-hosts"]
DEST = ROOT / "asistente"
KEY = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAnfS+8hbKgrqjEe96vSgPJTMc4yzeasxI9TCdgDPeQerk2hGp25GnuT4nNBgmD4/PHYIVJL/3J4KPWw1GYEMv8xaW9aKdP4O7OOAPvjw1y+5PQcF8DvLnlg2eEMSGkJh2AStibNu3nQUtRFsgRMPmIfbQ8fMwnXItlB9wvkZBRDEQ+pBHjqikKqyUx6YYl6VDOBWs1reEoRxfid376rNmHuAJrkpaKckdRhNz+D3qLmmlBiV1TbQuLQANGLw9a1/ndM5o+t7OJ1e+DMlncWXQyhlpEadbwJ71fNhUKlDJDe2lyEz0MxYtnI2a4aHdOTtKIvLU8XddpU4RMojPwIB+ZwIDAQAB"
CHROME_ID = "".join(chr(97 + int(c, 16)) for c in hashlib.sha256(base64.b64decode(KEY)).hexdigest()[:32])
FIREFOX_ID = "allmedia@mystycale.github.io"
HOST = "io.github.mystycale.allmedia"


def build():
    for target in ("edge", "chrome", "firefox"):
        manifest = {
            "manifest_version": 3, "name": "Media Downloader", "version": "1.2.0",
            "description": "Descarga vídeos MP4 o audio MP3 de YouTube, TikTok, Instagram y X con el asistente local de Mystycale.",
            "permissions": ["nativeMessaging", "storage", "downloads", "activeTab", "scripting"],
            "icons": {"128": "icon.png"},
            "action": {"default_popup": "popup.html", "default_title": "Media Downloader"},
        }
        if target == "firefox":
            manifest["background"] = {"scripts": ["background.js"]}
            manifest["browser_specific_settings"] = {"gecko": {
                "id": FIREFOX_ID, "strict_min_version": "140.0",
                "data_collection_permissions": {"required": ["none"]},
            }}
        else:
            manifest.update(key=KEY, background={"service_worker": "background.js"})
        dest = ROOT / "dist" / target
        dest.mkdir(parents=True, exist_ok=True)
        for src in (ROOT / "extension").iterdir():
            if src.is_file() and src.suffix in (".js", ".html", ".css", ".svg", ".png"):
                shutil.copyfile(src, dest / src.name)
        (dest / "manifest.json").write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        print(dest)


def register(launcher, remove=False):
    for browser in REGISTRY if WIN else LINUX:
        firefox = browser == ("Mozilla" if WIN else LINUX[-1])
        if WIN:
            import winreg
            key = rf"Software\{browser}\NativeMessagingHosts\{HOST}"
            path = DEST / ("firefox.json" if firefox else "edge-chrome.json")
        else:
            path = browser / (HOST + ".json")
        if remove:
            try:
                if WIN:
                    if winreg.QueryValue(winreg.HKEY_CURRENT_USER, key) == str(path):
                        winreg.DeleteKey(winreg.HKEY_CURRENT_USER, key)
                elif json.loads(path.read_text(encoding="utf-8"))["path"] == str(launcher):
                    path.unlink()
            except FileNotFoundError:
                pass
            continue
        data = dict(name=HOST, description="Media Downloader", type="stdio", path=str(launcher))
        if firefox:
            data["allowed_extensions"] = [FIREFOX_ID]
        else:
            data["allowed_origins"] = [f"chrome-extension://{CHROME_ID}/"]
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, indent=2), encoding="utf-8")
        if WIN:
            winreg.SetValue(winreg.HKEY_CURRENT_USER, key, winreg.REG_SZ, str(path))


def setup():
    parser = argparse.ArgumentParser()
    parser.add_argument("--uninstall", action="store_true", help="Desregistrar el asistente")
    parser.add_argument("--system", action="store_true", help="Usar este Python con dependencias ya instaladas")
    parser.add_argument("--prepare-only", action="store_true", help="Preparar sin registrar el asistente")
    args = parser.parse_args()
    launcher = DEST / ("start.bat" if WIN else "start.sh")
    if args.uninstall:
        register(launcher, remove=True)
        print("Asistente desregistrado.")
        return
    if not WIN and sys.platform != "linux":
        sys.exit("Se necesita Windows o Linux.")
    if sys.version_info < (3, 10):
        sys.exit("Se necesita Python 3.10 o posterior.")
    print("[2/4] Comprobando Node.js, FFmpeg y FFprobe...", flush=True)
    paths = resolve_tools()
    print("[3/4] Preparando yt-dlp...", flush=True)
    python = Path(sys.executable)
    if not args.system:
        env = ROOT / ".venv"
        python = env / ("Scripts/python.exe" if WIN else "bin/python")
        if not python.exists():
            venv.create(env, with_pip=True)
        subprocess.run([python, "-m", "pip", "install", "--disable-pip-version-check", "-q",
                        "-U", "-r", ROOT / "requirements.txt"], check=True)
    subprocess.run([python, "-c", "import yt_dlp, yt_dlp_ejs"], check=True)
    print("[4/4] Preparando las extensiones...")
    build()
    DEST.mkdir(parents=True, exist_ok=True)
    (DEST / "config.json").write_text(json.dumps(paths), encoding="utf-8")
    host = DEST / "host.py"
    if WIN:
        # A batch wrapper gives the browser a single executable path with no arguments.
        script = f'@echo off\nchcp 65001 >nul\n"{python}" -u "{host}"\n'
        launcher.write_text(script.replace("%", "%%"), encoding="utf-8")
    else:
        launcher.write_text("#!/bin/sh\nexec " + shlex.join([str(python), "-u", str(host)]) + "\n", encoding="utf-8")
        launcher.chmod(0o700)
    if args.prepare_only:
        print("Preparación completada sin registrar el asistente.")
        return
    register(launcher)
    print("\nAsistente registrado. Para terminar, elige tu navegador:")
    print("Edge     edge://extensions/      -> Cargar desempaquetado: dist/edge")
    print("Chrome   chrome://extensions/    -> Cargar descomprimida: dist/chrome")
    print("Firefox  about:debugging#/runtime/this-firefox -> Cargar complemento temporal: dist/firefox/manifest.json")
    print("Conserva la carpeta del proyecto. Si ya cargaste la extensión, pulsa Recargar.")


if __name__ == "__main__":
    try:
        setup()
    except (OSError, RuntimeError, subprocess.SubprocessError, ValueError) as error:
        sys.exit(f"Error de instalación: {error}\nRevisa la conexión, los permisos y el espacio disponible.")
