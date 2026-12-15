(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const keyName="weblib:pc-relay-v1";
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  const enc=s=>encoder.encode(s);
  const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  const sha=s=>crypto.subtle.digest("SHA-256",enc(s));
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const normalize=s=>String(s||"").trim().toLowerCase().replace(/[\s-]+/g,"");
  const openStates=new Set(["queued","starting","active","paused"]);
  let cached=null,op=Promise.resolve(),timer=0,busy=false,table=null,screen=null,onPair=null;
  function stored(){try{return localStorage.getItem(keyName)||"";}catch{return "";}}
  async function keys(code){
    if(!/^[a-f0-9]{32}$/.test(code))throw Error("Enter the new PC pairing code. The short code from the old preview won’t work here.");
    const [auth,raw]=await Promise.all([sha("wl-pc-auth-v1:"+code),sha("wl-pc-key-v1:"+code)]);
    return {auth:"Bearer "+hex(new Uint8Array(auth)),key:await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"])};
  }
  async function current(){
    const code=stored();if(!code)throw Error("Pair your PC to continue.");
    if(cached?.code===code)return cached.cx;
    const cx=await keys(code);cached={code,cx};return cx;
  }
  function meta(role,id,iv){return {name:"AES-GCM",iv,additionalData:enc("wl-pc-v1:"+role+":"+id),tagLength:128};}
  async function pack(cx,value,id){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=new Uint8Array(await crypto.subtle.encrypt(meta("request",id,iv),cx.key,enc(JSON.stringify(value))));
    const body=new Uint8Array(12+cipher.length);body.set(iv);body.set(cipher,12);return body;
  }
  async function unpack(cx,body,role,id){
    const bytes=new Uint8Array(body);if(bytes.length<29)throw Error("Incomplete PC response.");
    return JSON.parse(decoder.decode(await crypto.subtle.decrypt(meta(role,id,bytes.slice(0,12)),cx.key,bytes.slice(12))));
  }
  async function relay(cx,slot,id,body){
    const url=new URL("/api/inventory",location.origin);url.searchParams.set("slot",slot);if(id)url.searchParams.set("id",id);
    return fetch(url,{method:body?"PUT":"GET",body,headers:{Authorization:cx.auth},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(11000)});
  }
  async function send(command){
    const cx=await current(), id=hex(crypto.getRandomValues(new Uint8Array(16))), body=await pack(cx,command,id);
    const deadline=Date.now()+42000;
    while(true){
      const r=await relay(cx,"pc-request",id,body);
      if(r.status===204)break;
      if(r.status===404)throw Error("PC offline or not paired. Open Web Library PC Downloads on your PC.");
      if(r.status!==409||Date.now()>deadline)throw Error("The PC is busy. Try again in a moment.");
      await wait(1100);
    }
    while(Date.now()<deadline){
      await wait(1100);
      const r=await relay(cx,"pc-reply",id);
      if(r.status===404)continue;
      if(!r.ok)throw Error("Couldn’t read the PC response.");
      const result=await unpack(cx,await r.arrayBuffer(),"reply",id);
      if(!result.ok)throw Error(result.error||"The PC couldn’t finish that request.");
      return result.value;
    }
    throw Error("The PC didn’t reply in time. Check Downloads before retrying.");
  }
  function call(command){
    const task=op.catch(()=>{}).then(()=>send(command));
    op=task;return task;
  }
  function text(parent,tag,value,klass){
    const el=document.createElement(tag);if(klass)el.className=klass;el.textContent=value;parent.append(el);return el;
  }
  function button(parent,name,fn,klass){
    const b=text(parent,"button",name,klass||"wl-q-button");b.type="button";b.onclick=fn;return b;
  }
  function pair(next){
    onPair=next||null;
    let d=$("wl-pc-link");
    if(!d){
      d=document.createElement("dialog");d.id="wl-pc-link";d.setAttribute("aria-labelledby","wl-pc-heading");
      d.innerHTML='<form><h2 id="wl-pc-heading">Pair your PC</h2><p>Enter the code shown by Web Library PC Downloads on your Windows PC. Pairing doesn’t change your catalog or RetroAchievements.</p><label for="wl-pc-field">PC pairing code</label><input id="wl-pc-field" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required><p role="status"></p><div><button type="button" data-close>Cancel</button><button type="submit">Pair PC</button></div></form>';
      document.body.append(d);
      d.querySelector("[data-close]").onclick=()=>d.close();
      d.querySelector("form").onsubmit=async e=>{
        e.preventDefault();const status=d.querySelector("[role=status]"),submit=d.querySelector("[type=submit]");
        submit.disabled=true;status.textContent="Checking your PC…";
        try{
          const code=normalize(d.querySelector("input").value),cx=await keys(code),r=await relay(cx,"pc-online");
          if(r.status===404)throw Error("No PC found for that code. Check that the PC companion is open and enter its new code.");
          if(!r.ok)throw Error("Couldn’t reach the pairing service.");
          await unpack(cx,await r.arrayBuffer(),"hello","hello");
          localStorage.setItem(keyName,code);cached={code,cx};table=null;d.close();
          const next=onPair;onPair=null;
          if(next)next();else show();
        }catch(e){status.textContent=e.message;}
        finally{submit.disabled=false;}
      };
    }
    d.querySelector("input").value="";
    d.querySelector("[role=status]").textContent="";
    if(!d.open)d.showModal();
  }
  function bytes(n){
    return n>=1048576?(n/1048576).toFixed(1)+" MB":n>=1024?Math.floor(n/1024)+" KB":n+" B";
  }
  let previous="";
  function draw(data){
    $("wl-q-mode").value=String(data.parallel);
    const active=data.jobs.filter(j=>openStates.has(j.state)).length;
    $("wl-pc-badge").textContent=active?" ("+active+")":"";
    $("wl-q-clear").disabled=!data.jobs.some(j=>!openStates.has(j.state)&&!j.retry);
    $("wl-q-cancelall").disabled=!data.jobs.some(j=>openStates.has(j.state)||j.retry);
    const digest=JSON.stringify(data.jobs);
    if(previous===digest)return;
    previous=digest;
    const list=$("wl-q-rows");list.replaceChildren();
    if(!data.jobs.length)text(list,"p","No downloads yet. Pick a version in Retro.","wl-q-help");
    for(const j of [...data.jobs].sort((a,b)=>Number(openStates.has(b.state))-Number(openStates.has(a.state)))){
      const card=document.createElement("article");card.className="wl-q-row";list.append(card);
      const title=document.createElement("div");title.className="wl-q-title";card.append(title);
      text(title,"strong",j.name);
      const label={queued:"Queued",starting:"Starting",active:j.speed||j.received?"Downloading":"Finding peers",paused:"Paused",done:"Complete",canceled:"Canceled",error:"Failed"};
      text(title,"small",label[j.state]||j.state);
      const p=document.createElement("progress");p.value=j.received||0;p.max=j.total||1;p.setAttribute("aria-label",j.name+" progress");card.append(p);
      text(card,"p",bytes(j.received)+" / "+bytes(j.total)+" · "+Math.floor(j.received*100/(j.total||1))+"%"+(j.speed?" · "+bytes(j.speed)+"/s":""),"wl-q-help");
      if(j.note)text(card,"p",j.note,"wl-q-help");
      if(openStates.has(j.state)||j.retry){
        const row=document.createElement("div");row.className="wl-q-controls";card.append(row);
        if(j.retry)button(row,"Retry",()=>action({action:"retry",job:j.id}));
        else button(row,j.state==="paused"?"Resume":"Pause",()=>action({action:j.state==="paused"?"resume":"pause",job:j.id}));
        button(row,j.retry?"Discard partial file":"Cancel",()=>{if(confirm("Discard this unfinished download?"))action({action:"cancel",job:j.id});});
      }
    }
  }
  let refreshing=false;
  async function refresh(){
    if(refreshing||busy||!screen?.open||!stored())return;
    refreshing=true;
    try{draw(await call({action:"status"}));$("wl-q-status").textContent="";}
    catch(e){$("wl-q-status").textContent=e.message;}
    finally{refreshing=false;}
  }
  async function action(d){
    if(busy)return;busy=true;$("wl-q-status").textContent="Sending to your PC…";
    try{await call(d);$("wl-q-status").textContent="";}
    catch(e){$("wl-q-status").textContent=e.message;}
    finally{busy=false;previous="";refresh();}
  }
  function show(){
    if(!stored()){pair(show);return;}
    if(!screen){
      screen=document.createElement("dialog");screen.id="wl-q-screen";screen.setAttribute("aria-labelledby","wl-q-heading");
      screen.innerHTML='<div class="wl-q-inner"><div class="wl-q-title"><h2 id="wl-q-heading">Downloads</h2><button id="wl-q-back" type="button" class="wl-q-button">Back</button></div><p class="wl-q-help">Files go to RetroArch → Load Content → Downloads → Web Library on your PC.</p><div class="wl-q-controls"><label>Download mode <select id="wl-q-mode"><option value="1">One at a time</option><option value="2">Two at once</option></select></label><button id="wl-q-clear" type="button" class="wl-q-button" disabled>Clear history</button><button id="wl-q-cancelall" type="button" class="wl-q-button" disabled>Cancel all</button><button id="wl-q-pair" type="button" class="wl-q-button">Change PC</button></div><p id="wl-q-status" class="wl-q-help" role="status"></p><div id="wl-q-rows"></div></div>';
      document.body.append(screen);
      $("wl-q-back").onclick=()=>screen.close();
      $("wl-q-pair").onclick=()=>{screen.close();pair(show);};
      $("wl-q-mode").onchange=e=>action({action:"mode",limit:Number(e.target.value)});
      $("wl-q-clear").onclick=()=>action({action:"clear-history"});
      $("wl-q-cancelall").onclick=()=>{if(confirm("Cancel all unfinished downloads? Completed files stay on the PC."))action({action:"cancel-all"});};
      screen.addEventListener("close",()=>{clearInterval(timer);timer=0;});
    }
    if(!screen.open)screen.showModal();
    $("wl-q-status").textContent="Checking the PC queue…";
    refresh();
    if(!timer)timer=setInterval(()=>{if(document.visibilityState==="visible")refresh();},8000);
  }
  async function listVersions(container,game){
    if(!stored()){pair(()=>listVersions(container,game));return;}
    container.replaceChildren();const msg=text(container,"p","Checking versions on your PC…","help");
    try{
      const result=await call({action:"versions",key:game.previewKey});
      if(!container.isConnected)return;
      if(!result.versions?.length||result.title!==game.name){msg.textContent="No download available for this title.";return;}
      const select=document.createElement("select");
      select.setAttribute("aria-label","Download version");select.append(new Option("Choose a version",""));
      for(const v of result.versions)select.append(new Option(v.name+(v.ready?"":" · unavailable"),v.id));
      select.value=result.default||"";container.insertBefore(select,msg);
      const download=button(container,"Add to Downloads",async ()=>{
        const v=result.versions.find(x=>x.id===select.value);
        if(!v?.ready||!confirm("Queue "+v.name+"? Continue only if you’re authorized to download and share it. BitTorrent peers may see your IP."))return;
        download.disabled=true;msg.textContent="Sending to your PC…";
        try{await call({action:"download",id:v.id,authorized:true});msg.textContent="Added to Downloads.";show();}
        catch(e){msg.textContent=e.message;}
        finally{download.disabled=false;}
      });
      const update=()=>{const v=result.versions.find(x=>x.id===select.value);download.disabled=!v?.ready;msg.textContent=!v?"Choose an edition.":v.ready?bytes(v.bytes)+" · Downloads go to your PC.":v.reason;};
      select.onchange=update;update();
    }catch(e){msg.textContent=e.message;button(container,"Try again",()=>listVersions(container,game));}
  }
  function addGameLink(anchor,game){
    if(!game.previewKey)return;
    const region=document.createElement("div");region.className="wl-pc-versions";
    anchor.after(region);
    button(region,"Download versions",()=>listVersions(region,game),"wl-q-button");
  }
  async function availability(){
    if(table)return table;
    if(!stored())throw Error("Pair your PC to use Downloadable only.");
    table=await call({action:"availability"});return table;
  }
  window.PCDownloads={show,pair,availability,addGameLink,paired:()=>!!stored()};
  function init(){
    const gear=document.querySelector("#app header .gear");
    if(gear){
      const b=document.createElement("button");b.id="wl-pc-shortcut";b.type="button";
      b.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/></svg><span>Downloads<span id="wl-pc-badge"></span></span>';
      b.onclick=show;gear.before(b);
    }
    const cat=$("dsinput")?.closest("details");
    if(cat){
      const row=document.createElement("details");row.className="fold";
      text(row,"summary","PC pairing");text(row,"p","The PC connection is independent of your custom catalog.","help");
      button(row,"Pair or change PC",()=>pair());cat.after(row);
    }
    if(location.hash==="#pair-pc")pair();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
