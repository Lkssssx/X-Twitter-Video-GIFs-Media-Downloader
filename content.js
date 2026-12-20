(() => {
  "use strict";

  const GIF_SRC_RE = /^https:\/\/video\.twimg\.com\/tweet_video\//;
  const STATUS_RE = /\/status\/(\d+)/;

  let lastCtx = null;
  document.addEventListener(
    "contextmenu",
    (e) => {
      lastCtx = { x: e.clientX, y: e.clientY, target: e.target };
    },
    true
  );

  function findVideoAt({ x, y, target }) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el instanceof HTMLVideoElement) return el;
    }
    const box = target?.closest?.(
      '[data-testid="videoPlayer"], [data-testid="videoComponent"], [data-testid="previewInterstitial"]'
    );
    return box ? box.querySelector("video") : null;
  }

  function thumbId(url) {
    const m = /_thumb\/([^/.?]+)/.exec(url || "");
    return m ? m[1] : null;
  }

  // Id of the tweet that owns this video. The quoted tweet has no link of its own,
  // so we return the outer tweet's id and let the resolver pick the right media.
  function statusId(a) {
    const m = STATUS_RE.exec(a.getAttribute("href") || "");
    return m ? m[1] : null;
  }

  function tweetIdFor(video) {
    // 1. the media itself is usually wrapped in a link to its tweet
    const own = video.closest('a[href*="/status/"]');
    if (own && statusId(own)) return statusId(own);

    // 2. walk up from the video; the nearest container holding a tweet link wins.
    //    Links inside a quoted tweet are skipped unless the video is in that quote.
    const inQuote = Boolean(video.closest('div[role="link"]'));
    for (const needTime of [true, false]) {
      let el = video.parentElement;
      for (let depth = 0; el && depth < 20; depth++, el = el.parentElement) {
        for (const a of el.querySelectorAll('a[href*="/status/"]')) {
          if (needTime && !a.querySelector("time")) continue;
          if (!inQuote && a.closest('div[role="link"]')) continue;
          const id = statusId(a);
          if (id) return id;
        }
        if (el.tagName === "ARTICLE") break;
      }
    }

    // 3. a tweet's own page
    const m = STATUS_RE.exec(location.pathname);
    return m ? m[1] : null;
  }

  // MP4 URLs sent by the background script (poster id -> best MP4), read from X's own API responses.
  const captured = new Map(); // poster id -> { url, isGif, tweetId }
  const byTweet = new Map(); // tweet id -> [poster ids]
  function remember(items) {
    for (const d of items || []) {
      if (typeof d.id !== "string") continue;
      const ok = typeof d.url === "string" && /^https:\/\/video\.twimg\.com\//.test(d.url);
      if (ok || (d.url === null && !captured.get(d.id)?.url)) {
        captured.set(d.id, { url: ok ? d.url : null, isGif: Boolean(d.isGif) });
        if (d.tweetId) {
          const list = byTweet.get(d.tweetId) || [];
          if (!list.includes(d.id)) list.push(d.id);
          byTweet.set(d.tweetId, list);
        }
      }
    }
  }

  // Poster id first; if the video has no usable poster, fall back to its tweet's media.
  function lookup(video, tweetId) {
    const byPoster = captured.get(thumbId(video.poster));
    if (byPoster) return byPoster;
    const ids = byTweet.get(tweetId) || [];
    const pick = ids.map((id) => captured.get(id)).find((c) => c && c.url) || captured.get(ids[0]);
    return pick || null;
  }

  function describe(video) {
    const src = video.currentSrc || video.src || "";
    if (GIF_SRC_RE.test(src)) return { kind: "gif", mp4: src };
    const tweetId = tweetIdFor(video);
    const hit = lookup(video, tweetId);
    if (hit && hit.url) return { kind: hit.isGif ? "gif" : "video", mp4: hit.url };
    if (hit) return { kind: "video", streamingOnly: true };
    return {
      kind: "video",
      tweetId,
      posterId: thumbId(video.poster),
      inQuote: Boolean(video.closest('div[role="link"]')),
      diag: `poster ${thumbId(video.poster) || "none"}, tweet ${tweetId || "none"}, captured ${captured.size}`,
    };
  }

  // ---------- toast ----------
  function toast(text) {
    const el = document.createElement("div");
    el.textContent = text;
    el.style.cssText =
      "position:fixed;left:50%;bottom:32px;transform:translateX(-50%);z-index:2147483647;" +
      "background:#1d9bf0;color:#fff;padding:10px 16px;border-radius:999px;" +
      "font:600 14px system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35);max-width:90vw;";
    document.documentElement.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  browser.runtime.onMessage.addListener((msg) => {
    switch (msg?.type) {
      case "has-media":
        return Promise.resolve(Boolean(lastCtx && findVideoAt(lastCtx)));
      case "get-media": {
        const v = lastCtx && findVideoAt(lastCtx);
        return Promise.resolve(v ? describe(v) : null);
      }
      case "captured":
        remember(msg.items);
        return;
      case "toast":
        toast(msg.text);
        return;
    }
  });

  // ---------- download button over each video (top-right, shown on hover) ----------
  // X replaces the browser's context menu on videos with its own, so a visible
  // button is the reliable way to trigger a download on desktop and mobile.

  const style = document.createElement("style");
  style.textContent =
    ".xmd-btn{position:absolute;top:10px;right:10px;z-index:50;width:32px;height:32px;" +
    "padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;" +
    "display:flex;align-items:center;justify-content:center;cursor:pointer;" +
    "opacity:0;pointer-events:none;transition:opacity .15s ease,background .15s ease;}" +
    "[data-xmd-host]:hover>.xmd-btn{opacity:.65;pointer-events:auto;}" +
    "[data-xmd-host]>.xmd-btn:hover{opacity:1;background:rgba(0,0,0,.8);}" +
    "@media (hover:none){.xmd-btn{opacity:.65;pointer-events:auto;}}" +
    ".xmd-btn.xmd-busy{opacity:1!important;pointer-events:none!important;" +
    "animation:xmd-pulse .9s ease-in-out infinite;}" +
    "@keyframes xmd-pulse{50%{transform:scale(.82);background:rgba(29,155,240,.9);}}";
  document.documentElement.appendChild(style);

  function arrowIcon() {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", "M12 4v13M6 12l6 6 6-6");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2.6");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    return svg;
  }

  // The background page may still be waking up on the first click; retry briefly.
  async function send(msg) {
    for (let i = 0; ; i++) {
      try {
        return await browser.runtime.sendMessage(msg);
      } catch (err) {
        const retryable = /receiving end|could not establish/i.test(String(err?.message));
        if (!retryable || i >= 3) throw err;
        await new Promise((r) => setTimeout(r, 250 * (i + 1)));
      }
    }
  }

  // Wake the (possibly suspended) background page as soon as the pointer reaches a video,
  // so the first click does not pay the startup cost. Local only: nothing is sent anywhere.
  let lastPing = 0;
  function wakeBackground() {
    const now = Date.now();
    if (now - lastPing < 10000) return;
    lastPing = now;
    browser.runtime.sendMessage({ type: "ping" }).catch(() => {});
  }

  function addButton(video) {
    const host =
      video.closest('[data-testid="videoPlayer"]') || video.parentElement;
    if (!host) return;
    // X moves <video> elements between containers when navigating, so the check is on the
    // container, not on the video.
    if (host.querySelector(":scope > .xmd-btn")) return;
    host.dataset.xmdHost = "1";
    host.addEventListener("mouseenter", wakeBackground, { passive: true });
    host.addEventListener("touchstart", wakeBackground, { passive: true });
    if (getComputedStyle(host).position === "static") host.style.position = "relative";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "xmd-btn";
    btn.title = "Download";
    btn.setAttribute("aria-label", "Download");
    btn.appendChild(arrowIcon());
    const stop = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "contextmenu"]) {
      btn.addEventListener(type, (e) => e.stopPropagation());
    }
    btn.addEventListener("click", async (e) => {
      stop(e);
      if (btn.classList.contains("xmd-busy")) return;
      btn.classList.add("xmd-busy");
      try {
        const current = host.querySelector("video") || video;
        const res = await send({
          type: "download",
          media: describe(current),
        });
        if (res && !res.ok) toast(res.error);
      } catch (err) {
        toast(String(err?.message || err));
      } finally {
        btn.classList.remove("xmd-busy");
      }
    });
    host.appendChild(btn);
  }

  const scan = () => document.querySelectorAll("video").forEach(addButton);
  let scanQueued = false;
  new MutationObserver(() => {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(() => {
      scanQueued = false;
      scan();
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
