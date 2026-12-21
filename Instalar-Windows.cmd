@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "PYTHONUTF8=1"
set "PYTHONPATH="
set "PYTHONHOME="
set "UV_PYTHON_INSTALL_DIR=%CD%\.tools\python"
set "UV_CACHE_DIR=%CD%\.tools\cache"
echo Media Downloader - Windows
echo [1/4] Comprobando Python...
call :setup %*
set "result=%errorlevel%"
if not "%result%"=="0" echo No se pudo completar la operacion. Revisa el mensaje anterior.
popd
if not defined MEDIA_DOWNLOADER_NO_PAUSE pause
exit /b %result%

:setup
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" -B -c "import pip,sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
    if not errorlevel 1 goto local
)
py -3 -c "import ensurepip,venv,sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 (
    py -3 -B install.py %*
    exit /b
)
for /f "delims=" %%P in ('where.exe python.exe 2^>nul ^| findstr.exe /i /v /l /c:"WindowsApps"') do (
    "%%P" -c "import ensurepip,venv,sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
    if not errorlevel 1 (
        "%%P" -B install.py %*
        exit /b
    )
)
if /i "%~1"=="--uninstall" (
    echo No se encontro Python. Ejecuta primero el instalador para reparar el entorno.
    exit /b 1
)
set "arch=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "arch=%PROCESSOR_ARCHITEW6432%"
set "target="
if /i "%arch%"=="AMD64" (
    set "target=x86_64"
    set "digest=4599e5fcab7f4eb1c1524c2ead0a95f825971b5d32015cdc22477193b4b7e27f"
)
if /i "%arch%"=="ARM64" (
    set "target=aarch64"
    set "digest=8499027486706f43a068b484e8ff22cc2eafe84d9207da46de848832544ff404"
)
if not defined target (
    echo Se necesita Windows x64 o ARM64.
    exit /b 1
)
echo Preparando Python local mediante uv...
if not exist ".tools" mkdir ".tools" || exit /b 1
curl.exe --fail --location --retry 2 --proto "=https" -o ".tools\uv.zip" "https://github.com/astral-sh/uv/releases/download/0.14.0/uv-%target%-pc-windows-msvc.zip" || exit /b 1
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $hash=[Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes('.tools\uv.zip')); if ([BitConverter]::ToString($hash).Replace('-','') -ne $env:digest) {throw 'SHA256 incorrecto para uv'}" || exit /b 1
tar.exe -xf ".tools\uv.zip" -C ".tools" uv.exe || exit /b 1
".tools\uv.exe" --no-config venv --managed-python --python 3.12 --seed .venv || exit /b 1

:local
".venv\Scripts\python.exe" -B install.py %*
exit /b
