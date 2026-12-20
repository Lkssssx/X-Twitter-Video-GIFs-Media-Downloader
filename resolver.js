// Resolves the best direct MP4 URL for a video that lives in a tweet.
// The primary source is X's own API traffic (extractMedia, used by background.js).
// resolve() below is the fallback: it asks the public FixTweet API about the tweet.
// It is the only part that depends on an external service, so if that changes,
// this is the only file that needs a fix.

const FIXTWEET = "https://api.fxtwitter.com/status/";

// "https://pbs.twimg.com/ext_tw_video_thumb/123/pu/img/x.jpg" -> "123"
function thumbId(url) {
  const m = /_thumb\/([^/.?]+)/.exec(url || "");
  return m ? m[1] : null;
}

function pixels(url) {
  const m = /\/(\d+)x(\d+)\//.exec(url);
  return m ? Number(m[1]) * Number(m[2]) : 0;
}

// Highest bitrate MP4 among a list of { content_type, url, bitrate } variants.
function bestOf(variants) {
  const mp4 = (variants || []).filter((v) => v && v.content_type === "video/mp4" && v.url);
  if (!mp4.length) return null;
  mp4.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0) || pixels(b.url) - pixels(a.url));
  return mp4[0].url;
}

// Same, for an X API media object ({ video_info: { variants } }).
function bestMp4(media) {
  return bestOf(media?.video_info?.variants);
}

// Walks a parsed X API response and returns every video/GIF it contains as
// { id, url, isGif, tweetId }. url is null when X listed the video without any direct MP4.
function extractMedia(json) {
  const found = new Map();
  (function walk(node, depth, tweetId) {
    if (!node || typeof node !== "object" || depth > 40) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1, tweetId);
      return;
    }
    // the closest enclosing tweet object tells us which tweet owns the media below it
    if (typeof node.rest_id === "string" && /^\d+$/.test(node.rest_id) && node.legacy) {
      tweetId = node.rest_id;
    }
    if (Array.isArray(node.video_info?.variants) && node.media_url_https) {
      const id = thumbId(node.media_url_https);
      if (id) {
        const url = bestMp4(node);
        if (url || !found.get(id)?.url) {
          found.set(id, { id, url, isGif: node.type === "animated_gif", tweetId: tweetId || null });
        }
      }
    }
    for (const key in node) walk(node[key], depth + 1, tweetId);
  })(json, 0, null);
  return [...found.values()];
}

// FixTweet returns media.videos[] = { type: "video" | "gif", url, thumbnail_url, variants? }
function fixTweetVideos(tweet) {
  return (tweet?.media?.videos || []).map((v) => ({
    id: thumbId(v.thumbnail_url),
    url: bestOf(v.variants) || v.url || null,
    isGif: v.type === "gif",
  }));
}

async function fetchTweet(id, fetchImpl = fetch) {
  let res;
  try {
    res = await fetchImpl(FIXTWEET + encodeURIComponent(id), { headers: { Accept: "application/json" } });
  } catch {
    throw new Error("Could not reach the lookup service. Check your connection and try again.");
  }
  if (!res.ok) {
    throw new Error(
      `Could not find this video's data (lookup service answered HTTP ${res.status}). Reload the page (F5) and try again.`
    );
  }
  const data = await res.json();
  if (!data || !data.tweet) throw new Error("This tweet is not publicly available.");
  return data.tweet;
}

// media = { tweetId, posterId, inQuote }
// returns { url, isGif }
async function resolve(media, fetchImpl = fetch) {
  if (!media.tweetId) throw new Error("Could not find the tweet for this video.");
  const tweet = await fetchTweet(media.tweetId, fetchImpl);

  const main = fixTweetVideos(tweet);
  const quoted = fixTweetVideos(tweet.quote);
  const candidates = media.inQuote ? [...quoted, ...main] : [...main, ...quoted];
  if (!candidates.length) throw new Error("No video found in this tweet.");

  const match =
    (media.posterId && candidates.find((c) => c.id === media.posterId)) || candidates[0];
  if (!match.url) throw new Error("No downloadable MP4 found for this video.");
  return { url: match.url, isGif: match.isGif };
}

// Lets the Node tests load this file; ignored by the browser.
if (typeof module !== "undefined") {
  module.exports = { thumbId, bestMp4, extractMedia, fetchTweet, resolve };
}
