// Vercel Serverless Function - proxy HTTPS -> HTTP para canales HLS de Unified Field
// Uso: https://<proyecto>.vercel.app/api/proxy?url=http://45.166.93.156:9999/play/a0f3/index.m3u8
const ALLOWED = new Set([
  "45.166.93.156", "138.121.15.230", "190.14.10.19", "181.78.14.26",
  "168.196.127.137", "38.194.226.190", "186.33.57.100",
  "45.228.234.9", "200.115.120.1", "45.184.109.10",
]);

export default async function handler(req, res) {
  const target = req.query.url;
  if (!target || !/^https?:\/\//i.test(target)) {
    return res.status(400).send("Falta ?url=http://...");
  }
  let t;
  try { t = new URL(target); } catch { return res.status(400).send("URL invalida"); }
  if (!ALLOWED.has(t.hostname)) {
    return res.status(403).send("Origen no permitido");
  }
  const upstream = await fetch(target, { headers: { "User-Agent": "Mozilla/5.0" } });
  const ct = (upstream.headers.get("content-type") || "").toLowerCase();
  const isPlaylist = target.includes(".m3u8") || ct.includes("mpegurl") || ct.includes("x-mpegurl");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-cache");
  if (!isPlaylist) {
    res.setHeader("Content-Type", ct || "application/octet-stream");
    const buf = Buffer.from(await upstream.arrayBuffer());
    return res.status(upstream.status).send(buf);
  }
  let text = await upstream.text();
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers.host;
  const selfBase = `${proto}://${host}/api/proxy?url=`;
  text = text.replace(/https?:\/\/[^\s"'\\]+/g, (m) => {
    if (m.startsWith(selfBase)) return m;
    return selfBase + encodeURIComponent(m);
  });
  text = text.split("\n").map((line) => {
    const l = line.trim();
    if (!l || l.startsWith("#")) return line;
    const abs = new URL(l, target).toString();
    return selfBase + encodeURIComponent(abs);
  }).join("\n");
  res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
  return res.status(upstream.status).send(text);
}
