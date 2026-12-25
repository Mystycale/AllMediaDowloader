# Media Downloader

**Español** · [English](README-en.md)

Extensión para descargar vídeos en MP4 y audio en MP3 desde YouTube, Shorts, TikTok, Instagram Reels y X/Twitter. Funciona en Windows y Linux con un asistente local que realiza la descarga y la conversión.

**Si ya ejecutaste el instalador en este equipo y ves las tres carpetas en `dist`, ve directamente al [paso 3](#3-cargar-la-extensión-en-el-navegador).**

## 1. Descargar desde GitHub

En GitHub, pulsa **Code → Download ZIP** y descomprime el archivo completo. También puedes clonar el repositorio. Guarda la carpeta en una ubicación permanente donde tengas permisos de escritura. El navegador y el asistente seguirán usándola después de la instalación.

## 2. Ejecutar el instalador

Necesitas conexión a Internet. Ejecuta el instalador con tu usuario habitual. El mismo instalador prepara los tres navegadores.

### Windows 10 y 11

Haz doble clic en **`Instalar-Windows.cmd`** dentro de la carpeta descomprimida. Espera a que aparezca **Asistente registrado** y continúa con el paso 3.

### Linux

Abre una terminal en la carpeta descomprimida y ejecuta este comando sin `sudo`.

```bash
bash Instalar-Linux.sh
```

Cuando veas **Asistente registrado**, continúa con el paso 3. En Linux se recomienda un navegador de escritorio instalado con su paquete habitual. Snap y Flatpak pueden limitar la comunicación con el asistente.

### Qué hace el instalador

- Detecta Python 3.10 o posterior, Node.js 24 o posterior y FFmpeg con FFprobe y los codificadores necesarios.
- Si falta Python con soporte para entornos virtuales, prepara Python 3.12 mediante [uv](https://github.com/astral-sh/uv). Si faltan herramientas multimedia, obtiene las versiones portátiles de [Node.js](https://nodejs.org/) y [FFmpeg y FFprobe](https://github.com/yt-dlp/FFmpeg-Builds/releases).
- Instala yt-dlp y sus dependencias en `.venv`. Las herramientas portátiles quedan en `.tools`. La primera instalación puede descargar varios cientos de MB.
- Genera `dist/edge`, `dist/chrome` y `dist/firefox`, y registra el asistente para tu cuenta. **Tú eliges qué navegador utilizar** en el paso 3.

Las descargas automáticas están previstas para equipos x64 y ARM64. En Linux se necesita una distribución moderna con glibc, Bash, tar, sha256sum y curl o wget. Windows utiliza curl, tar y PowerShell. Las pruebas de instalación se hicieron en x64.

**Para actualizar**, descarga los cambios del proyecto y vuelve a ejecutar el instalador. Recarga la extensión y acepta el permiso de descargas si se solicita. En Firefox, vuelve a cargar el complemento temporal.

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

Puedes pegar el enlace de YouTube directamente desde la barra del navegador, incluso si estás escuchando una radio o viendo una lista. La extensión descarga solo el vídeo seleccionado, completo desde el principio. Los enlaces a listas sin un vídeo seleccionado no son compatibles.

La calidad depende de la fuente. En TikTok se priorizan las pistas de reproducción sin marca ni cierre añadido. Las marcas ya integradas en el vídeo pueden permanecer. La descarga directa solo admite contenido público. Los directos activos y el contenido con DRM no son compatibles.

### Audio de TikTok sin reproducir el vídeo

Pega el enlace, elige **Audio MP3** y pulsa **Descargar MP3**. El asistente intenta descargar el vídeo directamente. Lo convierte con FFmpeg y borra el vídeo temporal antes de pedir al navegador que guarde el MP3. Puedes cerrar el panel mientras trabaja.

Si TikTok limita la descarga directa y tienes acceso al vídeo, abre el enlace en TikTok. Puedes dejarlo **en pausa**.

1. Abre la extensión desde esa pestaña y usa el enlace directo de la barra del navegador.
2. Pulsa **Descargar MP3** o **Descargar MP3 desde la pestaña**. Si la descarga directa falla por restricciones de acceso, la extensión intenta obtener el MP4 de esa misma publicación.
3. Puedes cambiar de pestaña. Mantén el vídeo abierto hasta que aparezca **Convirtiendo a MP3**. Si cancelas, el asistente elimina los archivos temporales.

La extensión usa `activeTab` y `scripting` para transferir el vídeo por bloques al asistente local, sin grabar la reproducción ni exportar cookies. Esta vía admite MP4 de hasta 512 MB y requiere que el navegador pueda leer el archivo. Si TikTok exige iniciar sesión o no ofrece un archivo accesible, la extensión respeta esa limitación.

## Solución de problemas

- **Falta la carpeta o el manifiesto.** Ejecuta el paso 2 y selecciona la ruta exacta de la tabla del paso 3.
- **No se pudo conectar.** Comprueba que conservas la carpeta completa, incluidas las carpetas ocultas `.venv` y `.tools` si existe. Si has cambiado la ubicación, instala desde una copia recién descomprimida y vuelve a seleccionar la carpeta del navegador.
- **Falla una descarga o la verificación SHA256.** Comprueba la conexión, el espacio en disco y el acceso a GitHub, nodejs.org y PyPI. Vuelve a ejecutar el instalador. Si la red bloquea las descargas, también puedes usar versiones compatibles de Python, Node.js y FFmpeg ya instaladas.
- **Una plataforma dejó de responder.** Vuelve a ejecutar el instalador para actualizar yt-dlp y recarga la extensión en el navegador.

## Desinstalar

Quita **Media Downloader** desde el administrador de extensiones del navegador. Si ya no lo utilizas en ningún navegador, abre la terminal en la carpeta del proyecto y ejecuta el comando de tu sistema antes de eliminarla.

| Sistema | Comando |
| --- | --- |
| Windows (PowerShell) | `.\Instalar-Windows.cmd --uninstall` |
| Linux | `bash Instalar-Linux.sh --uninstall` |

Se elimina el registro del asistente para tu usuario. Los archivos multimedia que descargaste se conservan.
