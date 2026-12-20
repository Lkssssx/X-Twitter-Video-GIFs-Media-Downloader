// Classic (non-module) background script: listeners are registered synchronously when the
// event page wakes up, so no message or request is missed on a cold start.
// resolve() and extractMedia() come from resolver.js, loaded before this file (see manifest).

// Reads (without altering) the API responses X loads to render tweets, collects the MP4
// variants of every video and hands them to the tab's content script.
browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    // never attach to long-lived streams (live updates, analytics)
    if (/live_pipeline|\/stream|\/events|\/jot\b|\/graphql\/[^/]+\/(?:Dm|Notification|Badge)/i.test(details.url)) return;
    const filter = browser.webRequest.filterResponseData(details.requestId);
    const chunks = [];
    let size = 0;
    filter.ondata = (e) => {
      if ((size += e.data.byteLength) <= 30e6) chunks.push(e.data);
      filter.write(e.data);
    };
    filter.onstop = () => {
      filter.close();
      try {
        const decoder = new TextDecoder();
        let text = "";
        for (const c of chunks) text += decoder.decode(c, { stream: true });
        text += decoder.decode();
        if (!text.includes("video_info")) return;
        const items = extractMedia(JSON.parse(text));
        if (items.length) {
          browser.tabs.sendMessage(details.tabId, { type: "captured", items }).catch(() => {});
        }
      } catch {
        // not JSON or unexpected shape: ignore
      }
    };
    filter.onerror = () => {};
  },
  {
    urls: [
      "https://x.com/i/api/*",
      "https://twitter.com/i/api/*",
      "https://api.x.com/*",
      "https://api.twitter.com/*",
    ],
    types: ["xmlhttprequest"],
  },
  ["blocking"]
);

const MENU_ID = "download-x-media";
const PAGE_RE = /^https:\/\/(x\.com|twitter\.com|mobile\.twitter\.com)\//;

// Firefox for Android has no menus API; there the content script injects a button instead.
if (browser.menus) {
  browser.runtime.onInstalled.addListener(() => {
    browser.menus.create({
      id: MENU_ID,
      title: "Download",
      contexts: ["all"],
      visible: false,
      documentUrlPatterns: [
        "https://x.com/*",
        "https://twitter.com/*",
        "https://mobile.twitter.com/*",
      ],
    });
  });

  // Show the item only when the right-click happened over a video/GIF.
  browser.menus.onShown.addListener(async (info, tab) => {
    if (!tab || !PAGE_RE.test(info.pageUrl || "")) return;
    let hasMedia = false;
    try {
      hasMedia = await browser.tabs.sendMessage(
        tab.id,
        { type: "has-media" },
        { frameId: info.frameId }
      );
    } catch {
      // content script not available in this frame
    }
    await browser.menus.update(MENU_ID, { visible: Boolean(hasMedia) });
    browser.menus.refresh();
  });

  browser.menus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== MENU_ID || !tab) return;
    try {
      const media = await browser.tabs.sendMessage(
        tab.id,
        { type: "get-media" },
        { frameId: info.frameId }
      );
      if (!media) throw new Error("No video found under the cursor.");
      await download(media, tab);
    } catch (err) {
      notify(tab.id, err);
    }
  });
}

// Used by the injected button (mobile).
browser.runtime.onMessage.addListener((msg, sender) => {
  // sent when the pointer enters a video, only to wake this page up before the click
  if (msg?.type === "ping") return Promise.resolve(true);
  if (msg?.type !== "download" || !sender.tab) return;
  return download(msg.media, sender.tab).then(
    () => ({ ok: true }),
    (err) => ({ ok: false, error: String(err?.message || err) })
  );
});

async function download(media, tab) {
  if (media.streamingOnly) {
    throw new Error(
      "X did not provide a direct MP4 for this video (streaming only). It may be restricted to Premium accounts."
    );
  }
  let mp4 = media.mp4;
  let isGif = media.kind === "gif";

  if (!mp4) {
    try {
      const r = await resolve(media);
      mp4 = r.url;
      isGif = r.isGif;
    } catch (err) {
      throw new Error(`${err.message} [${media.diag || "no diagnostics"}]`);
    }
  }

  // Videos: open the raw MP4 so Firefox's native player / "Save Video As" is used.
  // GIFs: X only stores them as MP4, so convert to a real .gif in the viewer page.
  const url = isGif
    ? browser.runtime.getURL("viewer.html") + "?src=" + encodeURIComponent(mp4)
    : mp4;

  await browser.tabs.create({
    url,
    active: true,
    index: tab.index + 1,
    openerTabId: tab.id,
  });
}

function notify(tabId, err) {
  browser.tabs
    .sendMessage(tabId, { type: "toast", text: String(err?.message || err) })
    .catch(() => {});
}
