const J = (o, s = 200) =>
  new Response(JSON.stringify(o), {
    status: s,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
const S = (v, n) =>
  String(v == null ? "" : v)
    .replace(/[\u0000-\u001f]/g, " ")
    .trim()
    .slice(0, n);
function eq(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname === "/api/order")
      return req.method === "POST"
        ? newOrder(req, env, ctx)
        : J({ error: "method" }, 405);
    if (u.pathname === "/api/orders") return admin(req, env);
    return env.ASSETS.fetch(req);
  },
};
async function newOrder(req, env, ctx) {
  if (!env.ORDERS) return J({ error: "KV ORDERS belum dipasang" }, 500);
  const rk = "rl:" + (req.headers.get("cf-connecting-ip") || "x");
  const n = parseInt((await env.ORDERS.get(rk)) || "0", 10);
  if (n >= 5)
    return J(
      { error: "Terlalu banyak percobaan, coba lagi 1 menit lagi" },
      429
    );
  await env.ORDERS.put(rk, String(n + 1), { expirationTtl: 60 });
  let b;
  try {
    const t = await req.text();
    if (t.length > 600000) return J({ error: "Data terlalu besar" }, 413);
    b = JSON.parse(t);
  } catch (e) {
    return J({ error: "Data tidak valid" }, 400);
  }
  const o = {
    produk: S(b.produk, 80),
    kategori: S(b.kategori, 40),
    harga: Math.max(0, parseInt(b.harga, 10) || 0),
    growid: S(b.growid, 40),
    kontak: S(b.kontak, 60),
    bayar: S(b.bayar, 10),
    extra: S(b.extra, 200),
    catatan: S(b.catatan, 300),
  };
  if (!o.produk || !o.growid || !o.kontak || !o.harga)
    return J({ error: "Data pesanan belum lengkap" }, 400);
  if (!["QRIS", "DANA", "GoPay"].includes(o.bayar))
    return J({ error: "Metode bayar tidak valid" }, 400);
  const p = String(b.proof || "");
  if (
    !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(p) ||
    p.length > 500000
  )
    return J({ error: "Bukti bayar tidak valid" }, 400);
  o.proof = p;
  o.status = "baru";
  o.createdAt = Date.now();
  const id =
    "FT-" +
    Date.now().toString(36).toUpperCase().slice(-5) +
    Math.random().toString(36).slice(2, 5).toUpperCase();
  o.id = id;
  const key =
    "order:" + String(9999999999999 - o.createdAt).padStart(13, "0") + ":" + id;
  await env.ORDERS.put(key, JSON.stringify(o));
  if (env.DISCORD_WEBHOOK) {
    ctx.waitUntil(
      fetch(env.DISCORD_WEBHOOK, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          content:
            "ðŸ›’ Pesanan baru **" +
            id +
            "**\n" +
            o.produk +
            " Â· Rp " +
            o.harga.toLocaleString("id-ID") +
            "\nGrowID: " +
            o.growid +
            " Â· Bayar: " +
            o.bayar,
          allowed_mentions: { parse: [] },
        }),
      }).catch(() => {})
    );
  }
  return J({ ok: true, id });
}
async function admin(req, env) {
  if (!env.ADMIN_KEY || !env.ORDERS)
    return J({ error: "ADMIN_KEY atau ORDERS belum diatur" }, 500);
  if (!eq(req.headers.get("x-admin-key") || "", env.ADMIN_KEY))
    return J({ error: "unauthorized" }, 401);
  if (req.method === "GET") {
    const l = await env.ORDERS.list({ prefix: "order:", limit: 200 });
    const items = await Promise.all(
      l.keys.map(async (x) => {
        const v = await env.ORDERS.get(x.name, "json");
        if (v) v.key = x.name;
        return v;
      })
    );
    return J({ orders: items.filter(Boolean) });
  }
  let b;
  try {
    b = await req.json();
  } catch (e) {
    return J({ error: "bad" }, 400);
  }
  const key = S(b.key, 80);
  if (!key.startsWith("order:")) return J({ error: "bad key" }, 400);
  if (req.method === "PATCH") {
    if (!["baru", "diproses", "selesai", "ditolak"].includes(b.status))
      return J({ error: "status" }, 400);
    const v = await env.ORDERS.get(key, "json");
    if (!v) return J({ error: "tidak ada" }, 404);
    v.status = b.status;
    await env.ORDERS.put(key, JSON.stringify(v));
    return J({ ok: true });
  }
  if (req.method === "DELETE") {
    await env.ORDERS.delete(key);
    return J({ ok: true });
  }
  return J({ error: "method" }, 405);
}
