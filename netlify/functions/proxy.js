// Netlify Function - proxy HTTPS -> HTTP para canales HLS de Unified Field
// Uso: https://<proyecto>.netlify.app/.netlify/functions/proxy?url=http://45.166.93.156:9999/play/a0f3/index.m3u8
const ALLOWED = new Set([
  "138.121.15.230",
  "158.172.217.18",
  "168.196.127.137",
  "181.224.200.5",
  "181.78.106.127",
  "181.78.12.119",
  "181.78.14.26",
  "181.78.211.244",
  "181.78.79.131",
  "181.78.8.199",
  "186.33.57.100",
  "190.14.10.19",
  "190.61.42.218",
  "190.93.224.42",
  "200.115.120.1",
  "200.59.191.177",
  "23.237.104.106",
  "38.134.250.110",
  "38.194.226.190",
  "38.211.118.56",
  "38.224.231.176",
  "4.30.180.36",
  "45.166.93.156",
  "45.170.130.224",
  "45.171.64.30",
  "45.184.109.10",
  "45.185.163.75",
  "45.228.234.9",
  "45.70.168.162",
  "45.70.201.81",
  "90.163.85.113",
  "cdn2.ujjina.com",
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
