# Media Downloader

[Español](README-es.md) · **English**

Download MP4 videos and MP3 audio from YouTube, YouTube Shorts, TikTok, Instagram Reels, and X/Twitter. Media Downloader runs on Windows and Linux and uses a local helper to download and convert files.

**If you’ve already run the installer on this computer and can see all three browser folders in `dist`, skip to [step 3](#3-load-the-extension-in-your-browser).**

The installer and extension currently display messages in Spanish. This guide includes the Spanish labels so you can find the right controls.

## 1. Prepare your computer

On GitHub, choose **Code → Download ZIP** and extract the archive, or clone the repository. Keep the project in a permanent location. Both the browser and the helper use that path.

You’ll need Python 3.10 or later with pip and venv, Node.js 24 or later, and FFmpeg with FFprobe. Skip any tools you already have.

### Windows

Run the commands for the tools you need in PowerShell.

```powershell
winget install --id Python.Python.3.12 -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Gyan.FFmpeg -e
```

Close PowerShell and open a new terminal in the folder containing `install.py`.

### Linux

On Debian or Ubuntu, install Python and FFmpeg.

```bash
sudo apt update
sudo apt install python3 python3-venv python3-pip ffmpeg
```

Install [Node.js](https://nodejs.org/en/download) and check the version with `node --version`. Use your browser’s standard desktop package if possible. Snap and Flatpak packages may restrict communication with the helper.

## 2. Run the installer

Open a terminal in the folder containing `install.py`. Run **only the command for your system** from the same user account you use for browsing, without sudo.

| System | Command |
| --- | --- |
| Windows | `py -3 install.py` |
| Linux | `python3 install.py` |

The installer downloads yt-dlp into a local environment, registers the helper for your user account, and creates the folders for all three browsers. You’ll need an internet connection. Once you see **Asistente registrado** (Helper registered), continue with your browser below. Run the installer once per computer.

**Upgrading from version 1.0?** After updating the project, run the installer again and reload Media Downloader in your browser’s extension manager. Grant the downloads permission if prompted. In Firefox, load the temporary add-on again.

## 3. Load the extension in your browser

| Browser | Paste into the address bar | Select |
| --- | --- | --- |
| Microsoft Edge | `edge://extensions/` | The `dist/edge` folder |
| Google Chrome | `chrome://extensions/` | The `dist/chrome` folder |
| Mozilla Firefox | `about:debugging#/runtime/this-firefox` | The `dist/firefox/manifest.json` file |

### Microsoft Edge

1. Open `edge://extensions/` and turn on **Developer mode**.
2. Click **Load unpacked** and select the **`dist/edge`** folder.
3. Open the **Extensions** menu, find **Media Downloader**, and select **Show in toolbar**.

[Microsoft Edge installation guide](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading)

### Google Chrome

1. Open `chrome://extensions/` and turn on **Developer mode**.
2. Click **Load unpacked** and select the **`dist/chrome`** folder.
3. Open the **Extensions** menu and click the pin next to **Media Downloader**.

[Google Chrome installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world)

### Mozilla Firefox 140 or later

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on**.
3. Open the `dist/firefox` folder and select **`manifest.json`**.
4. Open **Media Downloader** from the **Extensions** menu.

Firefox removes [temporary add-ons](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/) when you restart the browser. To load the extension again, repeat just these four steps. A permanent installation in the standard release of Firefox requires a [version signed by Mozilla](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).

## 4. Check the installation

1. Paste a public link to a video you have permission to download. The extension automatically highlights the platform’s icon.
2. Click **Analizar** (Analyze) and check that the video title appears. You can skip this step on future downloads.
3. Choose **Vídeo MP4** (1080p, 720p, 480p, or 360p) or **Audio MP3** (320, 256, 192, or 128 kbps), then click **Descargar** (Download).
4. The bar above the button shows progress for each stage. You can close and reopen the panel while the browser is running. Once the download finishes, hover over the file name to see its full path.

### Where files are saved

Once conversion finishes, the extension hands the MP4 or MP3 file to your browser. If you’ve enabled the file chooser, it appears at this point. The panel shows **Guardado** (Saved) when the browser confirms that it has finished saving the file.

- Leave **Mostrar siempre «Guardar como…»** (Always show “Save As”) unchecked to use the browser’s download settings. If your browser saves files automatically, it uses its default download folder.
- Check **Mostrar siempre «Guardar como…»** to choose a name and location for every download, even if Edge skips the prompt. The extension remembers your choice for that browser profile.
- If you cancel the dialog, the helper discards the temporary file. It no longer saves a copy in `Downloads/Media Downloader`. The installer no longer uses the `--output` option.

To change your browser’s download settings, open `edge://settings/downloads` in Edge, `chrome://settings/downloads` in Chrome, or `about:preferences#general` in Firefox and look for **Downloads**.

The helper prepares the file in your system’s temporary folder. It then transfers the file to the browser using a single-use link on `127.0.0.1`, accessible only from your computer. The link expires when the transfer finishes or you cancel it. The extension uses the `downloads` permission to start the download and check its outcome.

### Supported content

Quality depends on the source. For TikTok, the helper prefers playback streams without a watermark or an added outro. Watermarks embedded in the original video may remain. The extension does not support private videos, DRM-protected content, ongoing live streams, or links that require you to sign in.

## Troubleshooting

- **Missing folder or manifest.** Run step 2 and select the exact path listed in the table in step 3.
- **No se pudo conectar (Could not connect).** Check that the complete project is still in place, including the `asistente` and `.venv` folders. If you moved the project, run the installer again from its new location and load the extension from the new path.
- **Missing tools.** Open a new terminal and check that `node --version`, `ffmpeg -version`, and `ffprobe -version` work.
- **A platform stopped working.** Run the installer again to update yt-dlp, then reload the extension in your browser.

## Uninstall

Remove **Media Downloader** from your browser’s extension manager. If you no longer use it in any browser, run `py -3 install.py --uninstall` on Windows or `python3 install.py --uninstall` on Linux before deleting the project folder. Your downloaded files will remain in place.
