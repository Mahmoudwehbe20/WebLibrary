import assert from "node:assert/strict";
import {test} from "node:test";
import {randomBytes, webcrypto,createHash} from "node:crypto";
import {Inventory,ProgressFeed,sync} from "./vault.mjs";
import bridge from "./pc-bridge.cjs";
const origin="https://weblibraryy.awesomemahbvc.workers.dev";
function harness(){
 const mem=new Map();
 const db={get:k=>mem.get(k),put:(k,v)=>{mem.set(k,v);},delete:k=>mem.delete(k),getAlarm:()=>0,setAlarm:()=>{},transaction:async fn=>fn(db)};
 const vault=new Inventory({storage:db});
 return {mem,env:{INVENTORY:{idFromName:()=>1,get:()=>vault},PROGRESS:{idFromName:()=>2,get:()=>new ProgressFeed({storage:db})}}};
}
const hash=s=>createHash("sha256").update(s).digest();
const hex=b=>Buffer.from(b).toString("hex");
test("encrypted PC pairing and single mailbox coexist with old inventory",async()=>{
 const {mem,env}=harness();
 const code=randomBytes(16).toString("hex");
 const client=bridge.codec(code);
 const id=randomBytes(16).toString("hex");
 const second=randomBytes(16).toString("hex");
 const go=(slot,token,body,hd={})=>{
  const url=new URL("/api/inventory",origin);
  if(slot)url.searchParams.set("slot",slot);
  if(token)url.searchParams.set("id",token);
  const headers={Authorization:client.auth,...hd};
  if(body)headers["Content-Length"]=String(body.length);
  return sync(new Request(url,{method:body?"PUT":"GET",headers,body}),env);
 };
 const legacy=Buffer.alloc(40);
 assert.equal((await go("",null,legacy)).status,204);
 assert.equal((await go("pc-online")).status,404);
 const online=client.pack({label:"Windows PC"},"hello","hello");
 assert.equal((await go("pc-online",null,online)).status,204);
 const response=await go("pc-online");
 assert.deepEqual(client.unpack(await response.arrayBuffer(),"hello","hello"),{label:"Windows PC"});
 assert.equal((await go("pc-online",null,undefined,{Origin:"https://unrelated.example"})).status,403);
 const request=client.pack({action:"versions",key:"83:51"},"request",id);
 assert.equal((await go("pc-request",id,request)).status,204);
 assert.equal((await go("pc-request",second,request)).status,409);
 const queued=await go("pc-request");
 assert.equal(queued.headers.get("X-WebLibrary-Job"),id);
 assert.deepEqual(client.unpack(await queued.arrayBuffer(),"request",id),{action:"versions",key:"83:51"});
 const reply=client.pack({ok:true,value:{versions:[]}},"reply",id);
 assert.equal((await go("pc-reply",second,reply)).status,409);
 assert.equal((await go("pc-reply",id,reply)).status,204);
 assert.equal((await go("pc-request")).status,404);
 assert.equal((await go("pc-reply",id)).status,200);
 assert.equal((await go("")).status,200);
 assert.equal(Object.keys(mem.get("pc-reply:"+id)).join(","),"id,bytes,expires");
});
test("browser Web Crypto and Windows companion use the same encrypted envelope",async()=>{
 const code=randomBytes(16).toString("hex"),id=randomBytes(16).toString("hex"),cx=bridge.codec(code);
 assert.equal(cx.auth,"Bearer "+hex(hash("wl-pc-auth-v1:"+code)));
 const bytes=cx.pack({action:"status"},"request",id);
 const key=await webcrypto.subtle.importKey("raw",hash("wl-pc-key-v1:"+code),"AES-GCM",false,["decrypt"]);
 const data=await webcrypto.subtle.decrypt({name:"AES-GCM",iv:bytes.subarray(0,12),additionalData:Buffer.from("wl-pc-v1:request:"+id)},key,bytes.subarray(12));
 assert.deepEqual(JSON.parse(Buffer.from(data)),{action:"status"});
 assert.throws(()=>cx.unpack(bytes,"reply",id));
});
test("PC bridge accepts only the fixed loopback queue operations",()=>{
 assert.deepEqual(bridge.validate({action:"versions",key:"83:51"}),{url:"/preview/versions?key=83:51"});
 assert.throws(()=>bridge.validate({action:"versions",key:"https://example.com"}));
 assert.throws(()=>bridge.validate({action:"download",id:"a".repeat(32),authorized:false}));
 assert.throws(()=>bridge.validate({action:"status",url:"http://127.0.0.1:80"}));
 assert.throws(()=>bridge.validate({action:"__proto__"}));
 assert.throws(()=>bridge.validate({action:"pause",job:"../../secrets"}));
});

test("progress uses a private independent mailbox and preserves the command slot",async()=>{
 const stores=new Map();
 const binding=type=>({
   idFromName:key=>type+":"+key,
   get:id=>{if(!stores.has(id)){const {env:e}=harness();stores.set(id,e[type].get(id));}return stores.get(id);}
 });
 const env={INVENTORY:binding("INVENTORY"),PROGRESS:binding("PROGRESS")};
 const seq=bridge.codec(randomBytes(16).toString("hex")),id=randomBytes(16).toString("hex");
 const doReq=(slot,body,params="",host=origin)=>{
  const headers={Authorization:seq.auth,Origin:host};
  if(body)headers["Content-Length"]=String(body.length);
  return sync(new Request(origin+"/api/inventory?slot="+slot+params,{method:body?"PUT":"GET",headers,body}),env);
 };
 assert.equal((await doReq("pc-progress")).status,404);
 assert.equal((await doReq("pc-online",seq.pack({label:"PC"},"hello","hello"))).status,204);
 const command=seq.pack({action:"status"},"request",id);
 assert.equal((await doReq("pc-request",command,"&id="+id)).status,204);
 const v={sampledAt:123,jobs:[{id:"job",name:"Test",state:"active",received:100}]};
 const msg=seq.pack(v,"progress","progress");
 assert.equal((await doReq("pc-progress",msg)).status,204);
 assert.equal((await doReq("pc-progress",msg,"","https://foreign.invalid")).status,403);
 assert.equal((await doReq("pc-progress",Buffer.alloc(48001))).status,413);
 assert.deepEqual(seq.unpack(await (await doReq("pc-progress")).arrayBuffer(),"progress","progress"),v);
 assert.equal((await doReq("pc-request")).headers.get("X-WebLibrary-Job"),id);
 assert.equal(stores.size,2);
});
test("progress distinguishes a peer wait, a stall, and resumed bytes",()=>{
 const m=new Map();
 const current={parallel:1,jobs:[{id:"a",state:"active",speed:0,peers:1,received:0}]};
 const take=t=>bridge.progressSnapshot(current,m,t).jobs[0].phase;
 assert.equal(take(1000),"waiting-data");
 assert.equal(take(47000),"stalled");
 current.jobs[0].received=200;
 assert.equal(take(49000),"downloading");
 current.jobs[0].state="done";
 assert.equal(take(49010),"done");
});
