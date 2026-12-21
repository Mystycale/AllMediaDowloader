# Media Downloader

**Español** · [English](README-en.md)

Extensión para descargar vídeos en MP4 y audio en MP3 desde YouTube, Shorts, TikTok, Instagram Reels y X/Twitter. Funciona en Windows y Linux con un asistente local que realiza la descarga y la conversión.

**Si ya ejecutaste el instalador en este equipo y ves las tres carpetas en `dist`, ve directamente al [paso 3](#3-cargar-la-extensión-en-el-navegador).**

## 1. Preparar el equipo

Descarga el proyecto desde GitHub con **Code → Download ZIP** y descomprímelo, o clona el repositorio. Guarda la carpeta en una ubicación permanente. Tanto el navegador como el asistente usarán esa ruta.

Se necesitan Python 3.10 o posterior con pip y venv, Node.js 24 o posterior y FFmpeg con FFprobe. Omite las herramientas que ya tengas instaladas.

### Windows

En PowerShell, instala los componentes que te falten.

```powershell
winget install --id Python.Python.3.12 -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Gyan.FFmpeg -e
```

Cierra PowerShell y abre una terminal nueva en la carpeta que contiene `install.py`.

### Linux

En Debian o Ubuntu, instala Python y FFmpeg.

```bash
sudo apt update
sudo apt install python3 python3-venv python3-pip ffmpeg
```

Instala también [Node.js](https://nodejs.org/es/download). Comprueba la versión con `node --version`. Usa preferentemente un navegador de escritorio instalado desde su paquete habitual. Los paquetes Snap o Flatpak pueden limitar la comunicación con el asistente.

## 2. Ejecutar el instalador

Abre la terminal en la carpeta de `install.py`. Ejecuta **solo el comando de tu sistema** con el usuario que utiliza el navegador, sin sudo.

| Sistema | Comando |
| --- | --- |
| Windows | `py -3 install.py` |
| Linux | `python3 install.py` |

El instalador descarga yt-dlp en un entorno local, registra el asistente para tu usuario y genera las carpetas de los tres navegadores. Necesitas conexión a Internet. Cuando aparezca **Asistente registrado**, continúa con el navegador que uses. Basta ejecutar el instalador una vez por equipo.

**Si actualizas desde la versión 1.0**, ejecuta el instalador tras actualizar el proyecto y recarga Media Downloader desde el administrador de extensiones. Acepta el permiso de descargas si el navegador lo solicita. En Firefox, vuelve a cargar el complemento temporal.

## 3. Cargar la extensión en el navegador

| Navegador | Dirección para copiar en la barra | Qué seleccionar |
| --- | --- | --- |
| Microsoft Edge | `edge://extensions/` | Carpeta `dist/edge` |
| Google Chrome | `chrome://extensions/` | Carpeta `dist/chrome` |
| Mozilla Firefox | `about:debugging#/runtime/this-firefox` | Archivo `dist/firefox/manifest.json` |

### Microsoft Edge

1. Abre `edge://extensions/` y activa **Modo de desarrollador**.
2. Pulsa **Cargar desempaquetado** y selecciona la carpeta **`dist/edge`**.
3. En el menú **Extensiones**, busca **Media Downloader** y elige mostrarlo en la barra de herramientas.

[Guía de Microsoft Edge](https://learn.microsoft.com/es-es/microsoft-edge/extensions/getting-started/extension-sideloading)

### Google Chrome

1. Abre `chrome://extensions/` y activa **Modo de desarrollador**.
2. Pulsa **Cargar descomprimida** o **Load unpacked** y selecciona la carpeta **`dist/chrome`**.
3. Abre el menú **Extensiones** y pulsa la chincheta de **Media Downloader** para fijarlo.

[Guía de Google Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world?hl=es-419)

### Mozilla Firefox 140 o posterior

1. Abre `about:debugging#/runtime/this-firefox`.
2. Pulsa **Cargar complemento temporal**.
3. Abre la carpeta `dist/firefox` y selecciona el archivo **`manifest.json`**.
4. Abre **Media Downloader** desde el menú **Extensiones**.

La [carga temporal](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/) termina al reiniciar Firefox. En ese caso, repite únicamente estos pasos. Para una instalación permanente en Firefox estándar se necesita una [versión firmada por Mozilla](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).

## 4. Comprobar la instalación

1. Pega el enlace público de un vídeo que tengas permiso para descargar. El icono de su plataforma se resaltará automáticamente.
2. Pulsa **Analizar** para comprobar que aparece el título. Este paso es opcional en las siguientes descargas.
3. Elige **Vídeo MP4** (1080p, 720p, 480p o 360p) o **Audio MP3** (320, 256, 192 o 128 kbps) y pulsa **Descargar**.
4. La barra sobre el botón muestra el progreso de cada fase. Puedes cerrar el panel y volver a abrirlo mientras el navegador siga en marcha. Al finalizar, pasa el cursor sobre el nombre del archivo para ver su ruta.

### Dónde se guarda el archivo

La extensión entrega el MP4 o MP3 al navegador cuando termina la conversión. Si tienes activada la selección de ubicación, el aviso aparece en ese momento. El panel indica **Guardado** cuando el navegador confirma que terminó.

- Con **Mostrar siempre «Guardar como…»** desmarcado, se usa la configuración de descargas del navegador. Si el guardado es automático, se utiliza su carpeta predeterminada.
- Marca **Mostrar siempre «Guardar como…»** para elegir el nombre y la ubicación en cada descarga, incluso si Edge omite el aviso. La extensión recuerda tu elección en ese perfil.
- Si cancelas la selección, se descarta el archivo temporal. El asistente ya no crea una copia en `Downloads/Media Downloader`. La opción anterior `--output` dejó de utilizarse.

Para cambiar las preferencias generales, abre `edge://settings/downloads` en Edge, `chrome://settings/downloads` en Chrome o `about:preferences#general` en Firefox y busca **Descargas**.

El asistente prepara el archivo en la carpeta temporal del sistema. Después lo transmite al navegador mediante una dirección temporal de un solo uso en `127.0.0.1`, accesible únicamente desde este equipo. El enlace deja de funcionar al completar la transferencia o cancelarla. La extensión utiliza el permiso `downloads` para iniciar el guardado y comprobar su resultado.

### Compatibilidad del contenido

La calidad depende de la fuente. En TikTok se priorizan las pistas de reproducción sin marca ni cierre añadido. Las marcas ya integradas en el vídeo pueden permanecer. Los vídeos privados, con DRM, los directos activos y los enlaces que requieren iniciar sesión quedan fuera del alcance de la extensión.

## Solución de problemas

- **Falta la carpeta o el manifiesto.** Ejecuta el paso 2 y selecciona la ruta exacta de la tabla del paso 3.
- **No se pudo conectar.** Comprueba que conservas el proyecto completo, incluidas las carpetas `asistente` y `.venv`. Si lo moviste, ejecuta otra vez el instalador desde su ubicación actual y carga la extensión desde la nueva ruta.
- **Faltan herramientas.** Comprueba que `node --version`, `ffmpeg -version` y `ffprobe -version` funcionan desde una terminal nueva.
- **Una plataforma dejó de responder.** Vuelve a ejecutar el instalador para actualizar yt-dlp y recarga la extensión en el navegador.

## Desinstalar

Quita **Media Downloader** desde el administrador de extensiones del navegador. Si ya no lo utilizas en ningún navegador, ejecuta `py -3 install.py --uninstall` en Windows o `python3 install.py --uninstall` en Linux antes de borrar el proyecto. Tus descargas se conservan.
