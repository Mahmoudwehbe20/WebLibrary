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
    const url = new URL(req.url);
    const kind = url.searchParams.get("slot");
    const msgId = url.searchParams.get("id") || "";
    if (kind?.startsWith("pc-")) {
      const now = Date.now();
      const no = (status) => new Response(null, {status,headers});
      const message = (row) => new Response(row.bytes, {headers: {...headers,"X-WebLibrary-Job":row.id}});
      if (kind === "pc-online") {
        if (req.method === "PUT") {
          const bytes = await req.arrayBuffer();
          if (bytes.byteLength < 29 || bytes.byteLength > 2048) return no(413);
          await this.db.put("pc-online",{id:"hello",bytes,expires:now+140000});
          if (!(await this.db.getAlarm())) await this.db.setAlarm(now+86400000);
          return no(204);
        }
        const row = await this.db.get("pc-online");
        return row && row.expires > now ? message(row) : no(404);
      }
      if (kind === "pc-request" || kind === "pc-upload") {
        if (req.method === "GET") {
          const row = await this.db.get("pc-request");
          return row && row.expires > now ? message(row) : no(404);
        }
        const bytes = await req.arrayBuffer();
        const max = kind === 'pc-upload' || req.headers.get('X-WL-PC-Bulk') === '1' || url.searchParams.get('bulk') === '1' ? 110000 : 4096;
        if (bytes.byteLength < 29 || bytes.byteLength > max) return no(413);
        return await this.db.transaction(async tx => {
          const online=await tx.get("pc-online");
          if (!online || online.expires <= now) return no(404);
          const row=await tx.get("pc-request");
          if (row && row.expires > now) return no(row.id===msgId?204:409);
          await tx.put("pc-request",{id:msgId,bytes,expires:now+50000});
          return no(204);
        });
      }
      if (kind === "pc-reply") {
        if (req.method === "GET") {
          const row = await this.db.get("pc-reply:"+msgId);
          return row && row.expires>now ? message(row) : no(404);
        }
        const bytes = await req.arrayBuffer();
        if (bytes.byteLength < 29 || bytes.byteLength > 115000) return no(413);
        return await this.db.transaction(async tx => {
          const task=await tx.get("pc-request");
          if (!task || task.id!==msgId || task.expires<=now) return no(409);
          const old=(await tx.get("pc-replies"))||[];
          const replies=old.filter(x=>x.expires>now&&x.id!==msgId).slice(-2);
          for(const r of old)if(!replies.some(k=>k.id===r.id))await tx.delete("pc-reply:"+r.id);
          replies.push({id:msgId,expires:now+55000});
          await tx.put("pc-reply:"+msgId,{id:msgId,bytes,expires:now+55000});
          await tx.put("pc-replies",replies);
          await tx.delete("pc-request");
          return no(204);
        });
      }
      return no(400);
    }
    if (kind === "install") {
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
export class ProgressFeed {
  constructor(state) { this.db=state.storage; }
  async fetch(req) {
    const headers={"Cache-Control":"private, no-store","Content-Type":"application/octet-stream"};
    const no=(status)=>new Response(null,{status,headers});
    if(req.method==="PUT"){
      const bytes=await req.arrayBuffer();
      if(bytes.byteLength<29||bytes.byteLength>48000)return no(413);
      await this.db.put("current",{bytes,expires:Date.now()+140000});
      if(!(await this.db.getAlarm()))await this.db.setAlarm(Date.now()+86400000);
      return no(204);
    }
    const row=await this.db.get("current");
    return row&&row.expires>Date.now()?new Response(row.bytes,{headers}):no(404);
  }
  async alarm(){await this.db.deleteAll();}
}
export async function sync(req, env) {
  const key = req.headers.get("Authorization") || "";
  if (
    !/^Bearer [a-f0-9]{64}$/.test(key) ||
    !["GET", "PUT"].includes(req.method)
  )
    return new Response(null, { status: 403 });
  const params = new URL(req.url).searchParams;
  const slot = params.get("slot");
  if (slot !== null && !["install","pc-online","pc-request","pc-reply","pc-upload","pc-progress"].includes(slot)) return new Response(null, {status:400});
  const idField = params.get("id");
  if ((slot === "pc-reply" || ((slot==="pc-request"||slot==="pc-upload") && req.method==="PUT")) && !/^[a-f0-9]{32}$/.test(idField || "")) return new Response(null,{status:400});
  if (slot?.startsWith("pc-") && (req.headers.get("Origin") || new URL(req.url).origin) !== new URL(req.url).origin) return new Response(null,{status:403});
  const bulk = params.get("bulk");
  if (slot==="pc-upload" && req.method!=="PUT") return new Response(null,{status:405});
  const larger = bulk==="1" || slot==="pc-upload";
  if (bulk !== null && !(slot === "pc-request" && req.method === "PUT" && bulk === "1")) return new Response(null,{status:400});
  const maxBytes = larger ? 110000 : slot === "pc-reply" ? 115000 : slot === "pc-online" ? 2048 : slot === "pc-progress" ? 48000 : slot ? 4096 : 1500000;
  if (
    req.method === "PUT" &&
    !(
      Number(req.headers.get("content-length")) <= maxBytes &&
      req.headers.has("content-length")
    )
  )
    return new Response(null, { status: 413 });
  // Start fresh PC mailboxes for the upload protocol; old inventory/install IDs stay unchanged.
  if(slot === "pc-progress"){
    if(!env.PROGRESS)return new Response(null,{status:503});
    return env.PROGRESS.get(env.PROGRESS.idFromName(key)).fetch(req);
  }
  const id = env.INVENTORY.idFromName(slot?.startsWith("pc-") ? "pc-upload-v2:"+key : key);
  if (larger) {
    const body = await req.arrayBuffer();
    if(body.byteLength<29||body.byteLength>110000)return new Response(null,{status:413});
    const headers=new Headers(req.headers);
    headers.set("X-WL-PC-Bulk","1");
    return env.INVENTORY.get(id).fetch(new Request(req.url,{method:"PUT",headers,body}));
  }
  // Do not trust a public request to declare itself an internal bulk handoff.
  if(req.headers.has("X-WL-PC-Bulk"))return new Response(null,{status:400});
  return env.INVENTORY.get(id).fetch(req);
}
