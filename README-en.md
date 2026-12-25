# Media Downloader

[Español](README-es.md) · **English**

Download MP4 videos and MP3 audio from YouTube, YouTube Shorts, TikTok, Instagram Reels, and X/Twitter. Media Downloader runs on Windows and Linux and uses a local helper to download and convert files.

**If you’ve already run the installer on this computer and can see all three browser folders in `dist`, skip to [step 3](#3-load-the-extension-in-your-browser).**

The installer and extension currently display messages in Spanish. This guide includes the Spanish labels so you can find the right controls.

## 1. Download from GitHub

On GitHub, choose **Code → Download ZIP** and extract the entire archive. You can also clone the repository. Keep the folder in a permanent location where you have write access. The browser and the helper will keep using it after installation.

## 2. Run the installer

You’ll need an internet connection. Run the installer under your regular user account. One installer prepares all three browsers.

### Windows 10 and 11

Double-click **`Instalar-Windows.cmd`** in the extracted folder. Wait for **Asistente registrado** (Helper registered), then continue to step 3.

### Linux

Open a terminal in the extracted folder and run this command without `sudo`.

```bash
bash Instalar-Linux.sh
```

When you see **Asistente registrado** (Helper registered), continue to step 3. Use your browser’s standard desktop package if possible. Snap and Flatpak packages may restrict communication with the helper.

### What the installer does

- Checks for Python 3.10 or later, Node.js 24 or later, and FFmpeg with FFprobe and the required encoders.
- If Python with virtual environment support is missing, it sets up Python 3.12 using [uv](https://github.com/astral-sh/uv). It downloads portable builds of [Node.js](https://nodejs.org/) and [FFmpeg and FFprobe](https://github.com/yt-dlp/FFmpeg-Builds/releases) as needed.
- Installs yt-dlp and its dependencies in `.venv`. The portable tools stay in `.tools`. A first-time installation may download several hundred MB.
- Creates `dist/edge`, `dist/chrome`, and `dist/firefox` and registers the helper for your account. **You choose which browser to use** in step 3.

Automatic downloads target x64 and ARM64 computers. Linux requires a modern distribution with glibc, Bash, tar, sha256sum, and curl or wget. Windows uses curl, tar, and PowerShell. The installers have been tested on x64.

**To update**, get the latest project files and run the installer again. Reload the extension and grant the downloads permission if prompted. In Firefox, load the temporary add-on again.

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

You can paste a YouTube link directly from the address bar, even when playing a radio mix or playlist. The extension downloads only the selected video, from the beginning. Playlist links without a selected video are not supported.

Quality depends on the source. For TikTok, the helper prefers playback streams without a watermark or an added outro. Watermarks embedded in the original video may remain. Direct downloads support public content only. Live streams and DRM-protected content are unsupported.

### TikTok audio without playback

Paste the link, choose **Audio MP3**, and click **Descargar MP3**. The helper first tries a direct download. It converts the video with FFmpeg and deletes the temporary video before asking the browser to save the MP3. You can close the extension panel while it works.

If TikTok restricts the direct download and you have access to the video, open the post on TikTok. You can leave the video **paused**.

1. Open the extension from that tab and use the direct link from the address bar.
2. Click **Descargar MP3** or **Descargar MP3 desde la pestaña** (Download MP3 from this tab). If access restrictions prevent a direct download, the extension tries to retrieve the MP4 from that same post.
3. You can switch tabs. Keep the post open until **Convirtiendo a MP3** (Converting to MP3) appears. If you cancel, the helper deletes the temporary files.

The extension uses `activeTab` and `scripting` to transfer the video to the local helper in chunks without recording playback or exporting cookies. This method supports MP4 files up to 512 MB and requires the browser to have read access to the file. If TikTok requires sign-in or does not provide an accessible file, those restrictions still apply.

## Troubleshooting

- **Missing folder or manifest.** Run step 2 and select the exact path listed in the table in step 3.
- **No se pudo conectar (Could not connect).** Keep the complete project folder, including the hidden `.venv` folder and `.tools` if present. If you moved the project, install from a freshly extracted copy and select the new browser folder.
- **A download or SHA256 verification failed.** Check your connection, available disk space, and access to GitHub, nodejs.org, and PyPI. Run the installer again. If your network blocks these downloads, you can also use compatible versions of Python, Node.js, and FFmpeg already installed on your system.
- **A platform stopped working.** Run the installer again to update yt-dlp, then reload the extension in your browser.

## Uninstall

Remove **Media Downloader** from your browser’s extension manager. Once you’ve removed it from all browsers, open a terminal in the project folder and run the command for your system before deleting that folder.

| System | Command |
| --- | --- |
| Windows (PowerShell) | `.\Instalar-Windows.cmd --uninstall` |
| Linux | `bash Instalar-Linux.sh --uninstall` |

This unregisters the helper for your account. Your downloaded media files stay in place.
