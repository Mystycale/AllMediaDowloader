#!/usr/bin/env bash
set -eu
cd -- "$(dirname -- "$0")"
unset PYTHONPATH PYTHONHOME
echo "Media Downloader - Linux"
echo "[1/4] Comprobando Python..."
if [ "$(id -u)" = 0 ]; then
    echo "Ejecuta el instalador desde tu cuenta de escritorio, sin sudo." >&2
    exit 1
fi
if .venv/bin/python -c 'import pip, sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
    exec .venv/bin/python -B install.py "$@"
fi
if python3 -c 'import ensurepip, venv, sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
    exec python3 -B install.py "$@"
fi
if [ "${1:-}" = "--uninstall" ]; then
    echo "Falta Python. Ejecuta primero el instalador para reparar el entorno." >&2
    exit 1
fi
case "$(uname -m)" in
    x86_64) digest=5ef099434875a9c9178db4c6d058b829f9b0619aaf9258ee38dec848acc216b9 ;;
    aarch64) digest=8c02faed8eca1fba99194a9ee56c4795ff78d894bb28559cc2898257d7a88fef ;;
    *) echo "Se necesita Linux x86_64 o ARM64." >&2; exit 1 ;;
esac
echo "Preparando Python local mediante uv..."
mkdir -p .tools
export UV_PYTHON_INSTALL_DIR="$PWD/.tools/python" UV_CACHE_DIR="$PWD/.tools/cache"
archive="uv-$(uname -m)-unknown-linux-gnu"
url="https://github.com/astral-sh/uv/releases/download/0.14.0/$archive.tar.gz"
if command -v curl >/dev/null; then
    curl -fL --retry 2 --proto '=https' -o .tools/uv.tar.gz "$url"
elif command -v wget >/dev/null; then
    wget --https-only -O .tools/uv.tar.gz "$url"
else
    echo "Instala curl o wget y vuelve a ejecutar el instalador." >&2
    exit 1
fi
echo "$digest  .tools/uv.tar.gz" | sha256sum -c -
tar -xzf .tools/uv.tar.gz -C .tools --strip-components=1 "$archive/uv"
.tools/uv --no-config venv --managed-python --python 3.12 --seed .venv
exec .venv/bin/python -B install.py "$@"
