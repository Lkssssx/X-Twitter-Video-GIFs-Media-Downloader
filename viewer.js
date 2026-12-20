// Converts the MP4 that X uses for GIFs into a real .gif and shows only that image,
// so Firefox's native "Save Image As…" works on it.
import { GIFEncoder, quantize, applyPalette } from "./vendor/gifenc.esm.js";

const FPS = 25; // 4 centiseconds per frame, exact in the GIF format
const statusEl = document.getElementById("status");

function once(target, ok, fail = "error") {
  return new Promise((resolve, reject) => {
    target.addEventListener(ok, resolve, { once: true });
    target.addEventListener(fail, () => reject(new Error("Could not decode the video.")), { once: true });
  });
}

async function seek(video, t) {
  if (Math.abs(video.currentTime - t) < 1e-4) return;
  const done = once(video, "seeked");
  video.currentTime = t;
  await done;
}

async function main() {
  const src = new URLSearchParams(location.search).get("src");
  if (!/^https:\/\/video\.twimg\.com\//.test(src || "")) {
    throw new Error("Invalid source.");
  }

  statusEl.textContent = "Downloading…";
  const res = await fetch(src);
  if (!res.ok) throw new Error(`Download failed (HTTP ${res.status}).`);
  const blobUrl = URL.createObjectURL(await res.blob());

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = blobUrl;
  await once(video, "loadeddata");

  const w = video.videoWidth;
  const h = video.videoHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const total = Math.max(1, Math.round(video.duration * FPS));
  const gif = GIFEncoder();

  for (let i = 0; i < total; i++) {
    await seek(video, Math.min(i / FPS, Math.max(0, video.duration - 0.001)));
    ctx.drawImage(video, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const palette = quantize(data, 256); // per-frame palette = best quality
    const index = applyPalette(data, palette);
    gif.writeFrame(index, w, h, { palette, delay: 1000 / FPS });
    statusEl.textContent = `Converting to GIF… ${Math.round(((i + 1) / total) * 100)}%`;
  }
  gif.finish();
  URL.revokeObjectURL(blobUrl);

  const gifUrl = URL.createObjectURL(new Blob([gif.bytes()], { type: "image/gif" }));
  const img = new Image();
  img.alt = "GIF";
  img.src = gifUrl;
  await img.decode();
  document.body.replaceChildren(img);
}

main().catch((err) => {
  statusEl.textContent = String(err?.message || err);
});
