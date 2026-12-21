function detect(input) {
  const value = input.trim().replace(/\\&/g, "&");
  if (!value || value.length > 2048 || /[\s\\]/.test(value)) return null;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
  } catch { return null; }
  if (url.port || url.username || url.password) return null;
  const domain = url.hostname.replace(/^(www|m|mobile|music)\./, "");
  const path = url.pathname;
  let platform;
  if (domain === "youtube.com" || domain === "youtu.be") {
    const id = domain === "youtu.be" ? path.split("/")[1] :
      /^\/watch\/?$/.test(path) ? url.searchParams.get("v") :
      path.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    if (!/^[\w-]{11}$/.test(id || "")) return null;
    // A list parameter routes yt-dlp to the playlist extractor even in single-video mode.
    const shorts = path.startsWith("/shorts/");
    return {
      platform: shorts ? "Shorts" : "YouTube",
      url: shorts ? "https://www.youtube.com/shorts/" + id : "https://www.youtube.com/watch?v=" + id
    };
  } else if ((domain === "tiktok.com" && /^\/(?:@[^/]+\/video\/\d+|t\/[\w-]+)/.test(path)) ||
    (["vm.tiktok.com", "vt.tiktok.com"].includes(domain) && /^\/[\w-]+/.test(path))) {
    platform = "TikTok";
  } else if (domain === "instagram.com" && /^\/(?:[\w.]+\/)?(?:p|reels?|tv)\/[\w-]+/.test(path)) {
    platform = "Instagram";
  } else if (["twitter.com", "x.com"].includes(domain) && /^\/(?:\w+|i\/web)\/status\/\d+/.test(path)) {
    platform = "X";
  } else return null;
  // Mobile and bare TikTok links must reach the web extractor with www.
  if (domain === "tiktok.com" || domain === "instagram.com") url.hostname = "www." + domain;
  if (platform === "X") url.hostname = domain;
  url.protocol = "https:";
  url.hash = "";
  return {platform, url: url.href};
}
if (typeof module !== "undefined") module.exports = detect;
