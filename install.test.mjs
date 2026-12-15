import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import p from "node:path";
import { createHash, webcrypto } from "node:crypto";
import { Inventory, sync } from "./vault.mjs";
import companion from "./companion.cjs";

test("owned inbox install copies one allowlisted game and adds a pinned core without changing old playlists", (t) => {
  const root = fs.mkdtempSync(p.join(os.tmpdir(), "weblib-install-"));
  t.after(() => fs.rmSync(root, { recursive:true, force:true }));
  for (const dir of ["cores","playlists"]) fs.mkdirSync(p.join(root, dir));
  fs.writeFileSync(p.join(root,"retroarch.cfg"), "");
  const previous = p.join(root,"playlists","Existing.lpl");
  fs.writeFileSync(previous, "not a playlist we should touch");
  const dirs = companion.importDirs(root);
  companion.pendingImports(dirs);
  const nes = p.join(dirs.inbox,"NES");
  const bytes = Buffer.from("fixture");
  fs.writeFileSync(p.join(nes,"Owned Game.nes"), bytes);
  fs.writeFileSync(p.join(nes,"ignore.exe"), bytes);
  if (process.platform !== "win32") fs.symlinkSync(previous,p.join(nes,"redirect.nes"));
  let pending = companion.pendingImports(dirs);
  assert.deepEqual(pending.map(x => x.file), ["Owned Game.nes"]);
  assert.throws(() => companion.importGame(dirs,pending[0].id), /core/);
  fs.writeFileSync(p.join(dirs.cores,"fceumm_libretro.dll"), bytes);
  pending = companion.pendingImports(dirs);
  assert.throws(() => companion.importGame(dirs,"../../Existing.lpl"), /inbox/);
  companion.importGame(dirs,pending[0].id);
  companion.importGame(dirs,pending[0].id);
  assert.deepEqual(fs.readFileSync(p.join(dirs.output,"NES","Owned Game.nes")),bytes);
  const actual = JSON.parse(fs.readFileSync(p.join(dirs.playlists,"Web Library - NES.lpl"),"utf8"));
  assert.equal(actual.items.length,1);
  assert.equal(actual.items[0].path,p.join(dirs.output,"NES","Owned Game.nes"));
  assert.equal(actual.items[0].core_path,p.join(dirs.cores,"fceumm_libretro.dll"));
  assert.equal(fs.readFileSync(previous,"utf8"),"not a playlist we should touch");
  assert.ok(fs.existsSync(p.join(nes,"Owned Game.nes")));
  fs.writeFileSync(p.join(nes,"Owned Game.nes"), "changed");
  assert.throws(() => companion.importGame(dirs,pending[0].id), /inbox/);
  assert.throws(() => companion.importGame(dirs,companion.pendingImports(dirs)[0].id), /already installed/);
});

test("paired install mailbox preserves inventory, accepts encrypted requests only at the companion, and expires", async () => {
  const repo = new Map();
  const store = { put:(k,v)=>repo.set(k,v), get:k=>repo.get(k), setAlarm:()=>{}, deleteAll:()=>repo.clear() };
  const durable = new Inventory({ storage:store });
  const env = { INVENTORY:{idFromName:k=>k,get:()=>durable} };
  const code = "a".repeat(24), key = createHash("sha256").update("auth:"+code).digest("hex");
  const api = "https://test.invalid/api/inventory";
  const req = (suffix="", method="GET", body, token=key) => new Request(api+suffix, {
    method, body, headers: {Authorization:"Bearer "+token, ...(body ? {"Content-Length":String(body.length)} : {})},
  });
  const data = { id:"b".repeat(32), game:"c".repeat(64), until:Date.now()+600000 };
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const aes = await webcrypto.subtle.importKey("raw",createHash("sha256").update("install:"+code).digest(),"AES-GCM",false,["encrypt"]);
  const ct = await webcrypto.subtle.encrypt({name:"AES-GCM",iv},aes,Buffer.from(JSON.stringify(data)));
  const bytes = Buffer.concat([iv,Buffer.from(ct)]);
  assert.equal((await sync(req("?slot=install","PUT",bytes,"bad"),env)).status,403);
  assert.equal((await sync(req("?slot=install","PUT",bytes),env)).status,404);
  const old = companion.seal(code,{games:[]});
  assert.equal((await sync(req("","PUT",old),env)).status,204);
  assert.equal((await sync(req("?slot=install","PUT",bytes),env)).status,204);
  const downloaded = Buffer.from(await (await sync(req("?slot=install"),env)).arrayBuffer());
  assert.deepEqual(companion.openInstall(code,downloaded),data);
  assert.throws(() => companion.openInstall("b".repeat(24),downloaded));
  assert.deepEqual(Buffer.from(await (await sync(req(),env)).arrayBuffer()),old);
  repo.get("install").expires = 0;
  assert.equal((await sync(req("?slot=install"),env)).status,404);
});

test("phone encrypts an inbox ID a paired PC can read, without sending a path", async () => {
  const { runInNewContext } = await import("node:vm");
  const code = "d".repeat(24);
  let request;
  const queueInstall = runInNewContext(
    fs.readFileSync("retro.js","utf8").replace(/return\s*\{\s*open,/, "return {queueInstall,open,") + ";Retro.queueInstall",
    { document:{addEventListener(){}}, crypto:webcrypto, TextEncoder, AbortSignal,
      fetch:async (url, opts) => { request = {url, opts}; return new Response(null,{status:204}); } },
  );
  const game = "e".repeat(64);
  const pending = await queueInstall(code,game);
  assert.equal(request.url,"/api/inventory?slot=install");
  assert.equal(request.opts.method,"PUT");
  assert.match(request.opts.headers.Authorization,/^Bearer [a-f0-9]{64}$/);
  assert.ok(!Buffer.from(request.opts.body).includes(Buffer.from(game)));
  assert.deepEqual(companion.openInstall(code,Buffer.from(request.opts.body)),{id:pending.id,game,until:pending.until});
  await assert.rejects(queueInstall(code,"C:/Windows/file"));
});

test("publisher downloads reject arbitrary IDs and changed files before writing", async (t) => {
  const root = fs.mkdtempSync(p.join(os.tmpdir(),"weblib-publisher-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  for (const dir of ["cores","playlists"]) fs.mkdirSync(p.join(root,dir));
  fs.writeFileSync(p.join(root,"retroarch.cfg"),"");
  fs.writeFileSync(p.join(root,"cores","fceumm_libretro.dll"),"sample core");
  const dirs = companion.importDirs(root), game = companion.published[0];
  let count = 0;
  const bad = async () => { count++; return new Response(Buffer.from("not a rom")); };
  await assert.rejects(companion.downloadPublished(dirs,"https://example.test/game.nes",bad), /approved/);
  assert.equal(count,0);
  await assert.rejects(companion.downloadPublished(dirs,game.id,bad), /file changed/);
  assert.equal(count,1);
  assert.deepEqual(fs.readdirSync(dirs.inbox),[]);
  await assert.rejects(companion.downloadPublished(dirs,game.id,async()=>Response.redirect("https://example.test/")),/link changed/);
  assert.deepEqual(fs.readdirSync(dirs.playlists),[]);
});
