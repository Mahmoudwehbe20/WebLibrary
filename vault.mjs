// Only encrypted device inventories and short-lived install requests reach storage.
export class Inventory {
  constructor(state) {
    this.db = state.storage;
  }
  async fetch(req) {
    const headers = {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/octet-stream",
    };
    if (new URL(req.url).searchParams.get("slot") === "install") {
      if (req.method === "PUT") {
        if (!(await this.db.get("inventory"))) return new Response(null, {status:404, headers});
        const bytes = await req.arrayBuffer();
        if (bytes.byteLength < 29 || bytes.byteLength > 4096)
          return new Response(null, {status:413, headers});
        await this.db.put("install", { bytes, expires: Date.now() + 600000 });
        return new Response(null, {status:204, headers});
      }
      const slot = await this.db.get("install");
      return slot && slot.expires >= Date.now()
        ? new Response(slot.bytes, {headers})
        : new Response(null, {status:404, headers});
    }
    if (req.method === "PUT") {
      const data = await req.arrayBuffer();
      if (data.byteLength < 29 || data.byteLength > 1500000)
        return new Response(null, { status: 413 });
      await this.db.put("inventory", data);
      await this.db.setAlarm(Date.now() + 30 * 86400000);
      return new Response(null, { status: 204, headers });
    }
    const data = await this.db.get("inventory");
    return new Response(data || null, { status: data ? 200 : 404, headers });
  }
  async alarm() {
    await this.db.deleteAll();
  }
}
export async function sync(req, env) {
  const key = req.headers.get("Authorization") || "";
  if (
    !/^Bearer [a-f0-9]{64}$/.test(key) ||
    !["GET", "PUT"].includes(req.method)
  )
    return new Response(null, { status: 403 });
  const slot = new URL(req.url).searchParams.get("slot");
  if (slot !== null && slot !== "install") return new Response(null, {status:400});
  if (
    req.method === "PUT" &&
    !(
      Number(req.headers.get("content-length")) <= (slot ? 4096 : 1500000) &&
      req.headers.has("content-length")
    )
  )
    return new Response(null, { status: 413 });
  const id = env.INVENTORY.idFromName(key);
  return env.INVENTORY.get(id).fetch(req);
}
