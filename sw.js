// keeps the site working without a connection
const CACHE = "postmortem-v1";
const PIECES = ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"];
const SHELL = [
  "./",
  "manifest.webmanifest",
  "icon-192.png",
  "https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm",
  "https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js",
  ...PIECES.map(p => `https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/chessnut/${p}.svg`)
];
// these never change, so the saved copy is used first
const FIXED = ["cdn.jsdelivr.net", "cdnjs.cloudflare.com", "raw.githubusercontent.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("postmortem-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  const fixed = FIXED.includes(url.hostname);
  // the site and your Chess.com games: newest first, saved copy when offline
  const fresh = url.origin === location.origin || url.hostname === "api.chess.com";
  if (!fixed && !fresh) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const saved = () => cache.match(req, { ignoreVary:true });
    if (fixed) {
      const hit = await saved();
      if (hit) return hit;
    }
    try {
      const res = await fetch(fixed ? new Request(req.url, { mode:"cors", credentials:"omit" }) : req);
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await saved();
      if (hit) return hit;
      throw err;
    }
  }));
});
