"""Locate compatible tools or download verified portable builds for this project."""
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile

WIN = sys.platform == "win32"
BIN = Path(__file__).resolve().parents[1] / ".tools" / "bin"
ARCH = {"amd64": "x64", "x86_64": "x64", "aarch64": "arm64", "arm64": "arm64"}.get(
    platform.machine().lower())
NODE_BASE = "https://nodejs.org/dist/latest-v24.x/"
FF_REPO = "yt-dlp/FFmpeg-Builds"


def executable(name):
    return name + ".exe" if WIN else name


def valid(path, tool):
    try:
        flag = "--version" if tool == "node" else "-version"
        version = subprocess.check_output([path, flag], stderr=subprocess.DEVNULL,
                                          timeout=15, text=True, errors="replace")
        if tool == "node":
            return int(version.lstrip("v").split(".")[0]) >= 24
        if tool == "ffmpeg":
            codecs = subprocess.check_output([path, "-hide_banner", "-encoders"],
                                            stderr=subprocess.DEVNULL, timeout=15)
            return all(codec in codecs for codec in (b"libx264 ", b"libmp3lame "))
        return version.startswith("ffprobe version")
    except (OSError, ValueError, subprocess.SubprocessError):
        return False


def locate(name):
    for candidate in (shutil.which(name), BIN / executable(name)):
        if candidate and valid(candidate, name):
            return os.path.abspath(candidate)
    return None


def open_url(url):
    req = urllib.request.Request(url, headers={"User-Agent": "MediaDownloader-Installer"})
    return urllib.request.urlopen(req, timeout=90)


def download(url, checksum, dest):
    digest = hashlib.sha256()
    with open_url(url) as response, dest.open("wb") as out:
        total = int(response.headers.get("Content-Length", 0))
        size = 0
        next_update = 0
        while chunk := response.read(1024 * 1024):
            digest.update(chunk)
            out.write(chunk)
            size += len(chunk)
            if size >= next_update:
                progress = f"{100 * size // total}%" if total else f"{size // 1048576} MiB"
                print(f"\r  Descargando {progress}  ", end="", flush=True)
                next_update = size + 2 * 1048576
    print()
    if digest.hexdigest() != checksum:
        raise RuntimeError(f"SHA256 incorrecto para {dest.name}. Vuelve a ejecutar el instalador.")


def unpack(archive, names):
    # Copy only the requested regular files. Never extract paths supplied by an archive.
    remaining = {executable(n) for n in names}
    reader = zipfile.ZipFile(archive) if WIN else tarfile.open(archive, "r|xz")
    with reader:
        for entry in (reader.infolist() if WIN else reader):
            name = Path(entry.filename if WIN else entry.name).name
            if name not in remaining or (not WIN and not entry.isfile()):
                continue
            dest = archive.parent / name
            with (reader.open(entry) if WIN else reader.extractfile(entry)) as src, dest.open("wb") as out:
                shutil.copyfileobj(src, out)
            remaining.remove(name)
            if not remaining:
                return
    raise RuntimeError("Faltan archivos en el paquete descargado.")


def node(folder):
    print("Instalando Node.js 24 desde nodejs.org...")
    with open_url(NODE_BASE + "SHASUMS256.txt") as response:
        sums = dict(line.split()[::-1] for line in response.read().decode().splitlines() if line.strip())
    pattern = rf"win-{ARCH}/node\.exe" if WIN else rf"node-v24\.\d+\.\d+-linux-{ARCH}\.tar\.xz"
    for name, checksum in sums.items():
        if re.fullmatch(pattern, name):
            archive = folder / ("node.exe" if WIN else "node.tar.xz")
            download(NODE_BASE + name, checksum, archive)
            if not WIN:
                unpack(archive, ["node"])
            return
    raise RuntimeError("No se encontró una versión compatible de Node.js 24.")


def ffmpeg(folder):
    print("Instalando FFmpeg y FFprobe desde GitHub (yt-dlp/FFmpeg-Builds)...")
    system = "win" if WIN else "linux"
    machine = "64" if ARCH == "x64" else "arm64"
    suffix = "zip" if WIN else "tar.xz"
    name = f"ffmpeg-master-latest-{system}{machine}-gpl.{suffix}"
    with open_url(f"https://api.github.com/repos/{FF_REPO}/releases/latest") as response:
        release = json.load(response)
    for asset in release["assets"]:
        if asset["name"] == name and (asset.get("digest") or "").startswith("sha256:"):
            archive = folder / name
            download(f"https://github.com/{FF_REPO}/releases/download/latest/{name}",
                     asset["digest"].split(":")[1], archive)
            unpack(archive, ["ffmpeg", "ffprobe"])
            return
    raise RuntimeError("No se encontró un paquete verificable de FFmpeg.")


def resolve_tools():
    paths = {name: locate(name) for name in ("node", "ffmpeg", "ffprobe")}
    for names, prepare in ((["node"], node), (["ffmpeg", "ffprobe"], ffmpeg)):
        if all(paths[name] for name in names):
            continue
        if not ARCH:
            raise RuntimeError("Instala manualmente en esta arquitectura: " + ", ".join(names))
        BIN.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=BIN.parent) as temp:
            folder = Path(temp)
            prepare(folder)
            for name in names:
                path = folder / executable(name)
                path.chmod(0o755)
                if not valid(path, name):
                    raise RuntimeError(f"No se pudo ejecutar {name}. Comprueba la compatibilidad del sistema.")
            for name in names:
                target = BIN / executable(name)
                (folder / target.name).replace(target)
                paths[name] = str(target)
    for key, path in paths.items():
        print(f"  {key}: {path}")
    return paths
