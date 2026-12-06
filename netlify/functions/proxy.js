// Netlify Function - proxy HTTPS -> HTTP para canales HLS de Unified Field
// Uso: https://<proyecto>.netlify.app/.netlify/functions/proxy?url=http://45.166.93.156:9999/play/a0f3/index.m3u8
const ALLOWED = new Set([
  "45.166.93.156", "138.121.15.230", "190.14.10.19", "181.78.14.26",
  "168.196.127.137", "38.194.226.190", "186.33.57.100",
  "45.228.234.9", "200.115.120.1", "45.184.109.10",
]);

exports.handler = async (event) => {
  const target = event.queryStringParameters && event.queryStringParameters.url;
  if (!target || !/^https?:\/\//i.test(target)) {
    return { statusCode: 400, body: "Falta ?url=http://..." };
  }
  let t;
  try { t = new URL(target); } catch { return { statusCode: 400, body: "URL invalida" }; }
  if (!ALLOWED.has(t.hostname)) {
    return { statusCode: 403, body: "Origen no permitido" };
  }
  const upstream = await fetch(target, { headers: { "User-Agent": "Mozilla/5.0" } });
  const ct = (upstream.headers.get("content-type") || "").toLowerCase();
  const isPlaylist = target.includes(".m3u8") || ct.includes("mpegurl") || ct.includes("x-mpegurl");
  const host = event.headers.host;
  const proto = "https";
  const selfBase = `${proto}://${host}/.netlify/functions/proxy?url=`;
  if (!isPlaylist) {
    const buf = Buffer.from(await upstream.arrayBuffer());
    return {
      statusCode: upstream.status,
      headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache", "Content-Type": ct || "application/octet-stream" },
      body: buf.toString("base64"),
      isBase64Encoded: true,
    };
  }
  let text = await upstream.text();
  text = text.replace(/https?:\/\/[^\s"'\\]+/g, (m) => {
    if (m.startsWith(selfBase)) return m;
    return selfBase + encodeURIComponent(m);
  });
  text = text.split("\n").map((line) => {
    const l = line.trim();
    if (!l || l.startsWith("#")) return line;
    if (l.startsWith(selfBase) || l.startsWith("http")) return line;
    const abs = new URL(l, target).toString();
    return selfBase + encodeURIComponent(abs);
  }).join("\n");
  return {
    statusCode: upstream.status,
    headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache", "Content-Type": "application/vnd.apple.mpegurl" },
    body: text,
  };
};
