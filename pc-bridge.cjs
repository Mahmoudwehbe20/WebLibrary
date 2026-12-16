// Web Library's outbound-only PC bridge. No unauthenticated LAN listener.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const APP='https://weblibraryy.awesomemahbvc.workers.dev';
const LOCAL='http://127.0.0.1:8764';
const base=path.join(process.env.LOCALAPPDATA||__dirname,'WebLibrary');
const secretFile=path.join(base,'web-download-pair.txt');
function readCode(){
 fs.mkdirSync(base,{recursive:true});
 let code;
 try{code=fs.readFileSync(secretFile,'utf8').trim();}
 catch(e){
  if(e.code!=='ENOENT')throw e;
  code=crypto.randomBytes(16).toString('hex');
  fs.writeFileSync(secretFile,code+'\n',{flag:'wx',mode:0o600});
 }
 if(!/^[a-f0-9]{32}$/.test(code))throw Error('Invalid pairing code file.');
 return code;
}
const hash=(s)=>crypto.createHash('sha256').update(s).digest();
function codec(code){
 const key=hash('wl-pc-key-v1:'+code);
 const auth='Bearer '+hash('wl-pc-auth-v1:'+code).toString('hex');
 const aad=(role,id)=>Buffer.from('wl-pc-v1:'+role+':'+id);
 return {auth,
  pack(value,role,id){
   const iv=crypto.randomBytes(12);
   const enc=crypto.createCipheriv('aes-256-gcm',key,iv);enc.setAAD(aad(role,id));
   return Buffer.concat([iv,enc.update(JSON.stringify(value),'utf8'),enc.final(),enc.getAuthTag()]);
  },
  unpack(blob,role,id){
   const b=Buffer.from(blob);if(b.length<29)throw Error('Incomplete encrypted message');
   const dec=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12));dec.setAAD(aad(role,id));dec.setAuthTag(b.subarray(b.length-16));
   return JSON.parse(Buffer.concat([dec.update(b.subarray(12,b.length-16)),dec.final()]).toString('utf8'));
  }};
}
const actionKeys={
 mode:['action','limit'],pause:['action','job'],resume:['action','job'],cancel:['action','job'],retry:['action','job'],
 'cancel-all':['action'],'clear-history':['action']
};
function validate(command){
 if(!command||typeof command!=='object'||Array.isArray(command))throw Error('Invalid PC request');
 const exact=(keys)=>Object.keys(command).sort().join(',')===keys.slice().sort().join(',');
 const action=command.action;
 if (action==='status'&&exact(['action']))return {url:'/preview/status'};
 if (action==='availability'&&exact(['action']))return {url:'/retro/downloadable.json'};
 if (action==='availability'&&exact(['action','offset'])&&Number.isInteger(command.offset)&&command.offset>=0&&command.offset<=200000)
  return {url:'/retro/downloadable.json?offset='+command.offset};
 if(action==='availability'&&exact(['action','offset','type'])&&Number.isInteger(command.offset)&&command.offset>=0&&command.offset<=200000&&
    ['all','edition','translation','hack','revision','prototype','dlc','multi-disc','format-chd','format-iso','format-wua','format-zip','format-7z','format-rom'].includes(command.type))
  return {url:'/retro/downloadable.json?offset='+command.offset+'&type='+encodeURIComponent(command.type)};
 if(action==='availability'&&exact(['action','offset','type','system'])&&Number.isInteger(command.offset)&&command.offset>=0&&command.offset<=200000&&typeof command.system==='string'&&/^\d{1,6}$/.test(command.system)&&['all','edition','translation','hack','revision','prototype','dlc','multi-disc','format-chd','format-iso','format-wua','format-zip','format-7z','format-rom'].includes(command.type))
  return {url:'/retro/downloadable.json?offset='+command.offset+'&type='+encodeURIComponent(command.type)+'&system='+command.system};
 if(action==='inbox-status'&&exact(['action','offset'])&&Number.isInteger(command.offset)&&command.offset>=0&&command.offset<=120000)
  return {url:'/preview/inbox?offset='+command.offset};
 if(action==='inbox-search'&&exact(['action','title'])&&typeof command.title==='string'&&command.title.length<=100)
  return {url:'/preview/inbox-search?title='+encodeURIComponent(command.title)};
 if(action==='inbox-scan'&&exact(['action']))return {url:'/preview/inbox',payload:command};
 if(typeof action==='string'&&action.startsWith('upload-')&&typeof command.upload==='string'&&/^[a-f0-9]{32}$/.test(command.upload)){
  if(action==='upload-begin'&&exact(['action','upload','name','size','sha'])&&typeof command.name==='string'&&/^[^\\/:*?"<>|\x00-\x1f]{1,192}\.torrent$/i.test(command.name)&&Number.isInteger(command.size)&&command.size>=20&&command.size<=32*1024*1024&&typeof command.sha==='string'&&/^[a-f0-9]{64}$/.test(command.sha))
   return {url:'/preview/inbox',payload:command};
  if(action==='upload-chunk'&&exact(['action','upload','offset','chunk'])&&Number.isInteger(command.offset)&&command.offset>=0&&command.offset<32*1024*1024&&typeof command.chunk==='string'&&command.chunk.length<=98304&&/^[A-Za-z0-9+/]+={0,2}$/.test(command.chunk))
   return {url:'/preview/inbox',payload:command};
  if((action==='upload-finish'||action==='upload-abort')&&exact(['action','upload']))
   return {url:'/preview/inbox',payload:command};
 }
 if(action==='inbox-magnets'&&exact(['action','magnets'])&&Array.isArray(command.magnets)&&command.magnets.length>=1&&command.magnets.length<=8
    &&command.magnets.every(s=>typeof s==='string'&&s.length<=300&&s.startsWith('magnet:?xt=urn%3Abtih%3A')))
  return {url:'/preview/inbox',payload:command};
 if(action==='inbox-link'&&exact(['action','member','game'])&&typeof command.member==='string'&&/^[a-f0-9]{32}$/.test(command.member)&&typeof command.game==='string'&&/^\d{1,6}:\d{1,6}$/.test(command.game))
  return {url:'/preview/inbox',payload:command};
 if(action==='inbox-hide'&&exact(['action','member'])&&typeof command.member==='string'&&/^[a-f0-9]{32}$/.test(command.member))
  return {url:'/preview/inbox',payload:command};
 if((action==='metadata-status'||action==='metadata-refresh')&&exact(['action','key'])&&typeof command.key==='string'&&/^\d{1,6}:\d{1,6}$/.test(command.key))
  return action==='metadata-status'?{url:'/preview/metadata?key='+command.key}:{url:'/preview/metadata',payload:command};
 if(action==='direct-add'&&exact(['action','key','url','filename','sha256'])&&typeof command.key==='string'&&/^\d{1,6}:\d{1,6}$/.test(command.key)&&typeof command.url==='string'&&command.url.length<=2048&&command.url.startsWith('https://')&&typeof command.filename==='string'&&command.filename.length<=128&&typeof command.sha256==='string'&&/^(?:[a-fA-F0-9]{64})?$/.test(command.sha256))
  return {url:'/preview/direct-link',payload:command};
 if((action==='direct-remove'||action==='direct-restore')&&exact(['action','key','id'])&&typeof command.key==='string'&&/^\d{1,6}:\d{1,6}$/.test(command.key)&&typeof command.id==='string'&&/^[a-f0-9]{32}$/.test(command.id))
  return {url:'/preview/direct-link',payload:command};
 if(action==='versions'&&exact(['action','key'])&&/^\d{1,6}:\d{1,6}$/.test(command.key))return {url:'/preview/versions?key='+command.key};
 if(action==='download'&&exact(['action','id','authorized'])&&/^[a-f0-9]{32}$/.test(command.id)&&command.authorized===true)return {url:'/preview/download',payload:{id:command.id,authorized:true}};
 if(Object.hasOwn(actionKeys,action)&&exact(actionKeys[action])&&
    (action==='mode'?[1,2].includes(command.limit):('job' in command)?/^[a-f0-9]{24}$/.test(command.job):true))
  return {url:'/preview/download',payload:command};
 throw Error('That request is not a permitted download action.');
}
const delay=(ms)=>new Promise(r=>setTimeout(r,ms));

function progressSnapshot(data, memory, now){
 const jobs=data.jobs.slice(-90).map(j=>{
  const prev=memory.get(j.id);
  const moved=!prev||prev.state!==j.state||j.received>prev.bytes||j.speed>0;
  const lastData=moved?now:prev.lastData;
  memory.set(j.id,{bytes:j.received,state:j.state,lastData});
  const phase=j.state==='active' ?
   (j.speed>0||(prev&&j.received>prev.bytes))?'downloading':
   now-lastData>=45000&&!j.directSource?'stalled':j.peers>0||j.directSource?'waiting-data':'waiting-peers':j.state;
  return {...j,phase,note:j.state==='done'?'Saved to the PC.':String(j.note||'').slice(0,220)};
 });
 const live=new Set(jobs.map(j=>j.id));
 for(const id of memory.keys())if(!live.has(id))memory.delete(id);
 return {parallel:data.parallel,jobs,totalJobs:data.jobs.length};
}
async function progressLoop(cx){
 const memory=new Map();let last=null,sampledAt=0,lastHash='',lastWrite=0;
 for(;;){
  let ok=false;
  try{
   const r=await fetch(LOCAL+'/preview/status',{redirect:'error',signal:AbortSignal.timeout(2600)});
   const raw=await r.json();
   if(r.ok&&Array.isArray(raw.jobs)){sampledAt=Date.now();last=progressSnapshot(raw,memory,sampledAt);ok=true;}
  }catch{}
  if(last){
   const now=Date.now(),stale=!ok&&now-sampledAt>5200;
   const active=last.jobs.some(j=>['queued','starting','active'].includes(j.state));
   const digest=JSON.stringify([last,stale]);
   if(digest!==lastHash||now-lastWrite>=(active?7500:40000)){
    try{
     const body=cx.pack({...last,sampledAt,stale},'progress','progress');
     const response=await fetch(url('pc-progress'),{method:'PUT',body,headers:{Authorization:cx.auth},signal:AbortSignal.timeout(7500),redirect:'error'});
     if(response.status===204){lastHash=digest;lastWrite=Date.now();}
    }catch{}
   }
  }
  await delay(last?.jobs.some(j=>['queued','starting','active'].includes(j.state))?2200:4200);
 }
}

function responseError(error){return {ok:false,error:String(error||'PC request failed.').slice(0,220)};}
async function local(command){
 const v=validate(command);let options={signal:AbortSignal.timeout(15000),redirect:'error'};
 if(v.payload){
  const session=await fetch(LOCAL+'/preview/session',{signal:AbortSignal.timeout(5000),redirect:'error'});
  const {token}=await session.json();if(!session.ok||!/^[a-f0-9]{64}$/.test(token))throw Error('The PC queue is not running.');
  options={...options,method:'POST',headers:{Origin:LOCAL,'Content-Type':'application/json','X-Preview-Token':token},body:JSON.stringify(v.payload)};
 }
 const res=await fetch(LOCAL+v.url,options);const body=await res.json();
 if(!res.ok)return responseError(body.error);
 const safe=v.url==='/preview/status'?{
  ...body,jobs:body.jobs.map(j=>({...j,note:j.state==='done'?'Saved to RetroArch’s Downloads folder.':j.note})),destination:"RetroArch → Downloads → Web Library"
 }:body;
 return {ok:true,value:safe};
}
function url(slot,id){return APP+'/api/inventory?slot='+slot+(id?'&id='+id:'');}
async function loop(){
 const code=readCode(),cx=codec(code);
 void progressLoop(cx);
 console.log('Web Library PC pairing code: '+code.match(/.{8}/g).join('-'));
 const sent=new Map();let beat=0,lastWork=Date.now(),lastError=0,uploadUntil=0;
 for(;;){
  try{
   if(Date.now()-beat>50000){
    const status=await fetch(LOCAL+'/preview/session',{redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!status.ok) throw Error('The PC download queue is not responding.');
    const r=await fetch(url('pc-online'),{method:'PUT',body:cx.pack({label:'Windows PC'},'hello','hello'),headers:{Authorization:cx.auth},signal:AbortSignal.timeout(7000),redirect:'error'});
    if(r.status!==204)throw Error('Pairing relay returned '+r.status);
    beat=Date.now();
   }
   const r=await fetch(url('pc-request'),{headers:{Authorization:cx.auth},signal:AbortSignal.timeout(7000),redirect:'error'});
   if(r.ok){
    const id=r.headers.get('X-WebLibrary-Job')||'';
    if(/^[a-f0-9]{32}$/.test(id)){
     if(!sent.has(id)){
      let result;
      try{const req=cx.unpack(await r.arrayBuffer(),'request',id);if(typeof req.action==='string'&&req.action.startsWith('upload-'))uploadUntil=Date.now()+12000;result=await local(req);}
      catch(e){result=responseError(e instanceof TypeError?'The PC queue is not responding.':e.message);}
      let bytes=cx.pack(result,'reply',id);
      if(bytes.length>115000)bytes=cx.pack(responseError('Response exceeds the private relay limit.'),'reply',id);
      sent.set(id,bytes);
      if(sent.size>10)sent.delete(sent.keys().next().value);
     }
     await fetch(url('pc-reply',id),{method:'PUT',body:sent.get(id),headers:{Authorization:cx.auth},signal:AbortSignal.timeout(7000),redirect:'error'});
     lastWork=Date.now();
    }
   }
  }catch(e){if(Date.now()-lastError>60000){console.error('PC bridge waiting: '+e.message);lastError=Date.now();}}
  await delay(Date.now()<uploadUntil?300:Date.now()-lastWork<90000?1800:7500);
 }
}
function lock(){
 fs.mkdirSync(base,{recursive:true});
 const file=path.join(base,'web-download-bridge.lock');
 for(let attempt=0;attempt<2;attempt++){
  try{
   fs.writeFileSync(file,String(process.pid),{flag:'wx'});
   return ()=>{try{if(fs.readFileSync(file,'utf8')===String(process.pid))fs.unlinkSync(file);}catch{}};
  }catch(e){
   if(e.code!=='EEXIST')throw e;
   const pid=Number(fs.readFileSync(file,'utf8'));
   if(!Number.isSafeInteger(pid)||pid<1)throw Error('Invalid bridge lock.');
   try{process.kill(pid,0);return null;}catch(error){if(error.code!=='ESRCH')return null;}
   fs.unlinkSync(file);
  }
 }
 return null;
}
module.exports={codec,validate,progressSnapshot};
if(require.main===module){
 const release=lock();
 if(!release)console.log('Web Library PC bridge is already running.');
 else{
  process.on('exit',release);
  process.on('SIGINT',()=>process.exit(0));process.on('SIGTERM',()=>process.exit(0));
  loop().catch(e=>{console.error(e.message);process.exitCode=1;});
 }
}
