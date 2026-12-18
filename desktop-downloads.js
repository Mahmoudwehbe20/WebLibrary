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
  let cached=null,op=Promise.resolve(),timer=0,busy=false,screen=null,onPair=null;
  const availabilityCache=new Map();
  const availabilityTypes=new Set(["all","edition","translation","hack","revision","prototype","multi-disc","dlc","format-chd","format-iso","format-wua","format-zip","format-7z","format-rom"]);
  let availabilityGeneration=0;
  function clearAvailability(){
    availabilityGeneration++;
    availabilityCache.clear();
  }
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
    const url=new URL("/api/inventory",location.origin);url.searchParams.set("slot",slot==="pc-request"&&body?.byteLength>4096?"pc-upload":slot);if(id)url.searchParams.set("id",id);
    return fetch(url,{method:body?"PUT":"GET",body,headers:{Authorization:cx.auth},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(11000)});
  }
  async function send(command){
    const cx=await current(), id=hex(crypto.getRandomValues(new Uint8Array(16))), body=await pack(cx,command,id);
    const deadline=Date.now()+42000;
    while(true){
      const r=await relay(cx,"pc-request",id,body);
      if(r.status===204)break;
      if(r.status===413 || (r.status===400 && command.action==="upload-chunk" && body.byteLength>4096))throw Error("Upload chunk rejected by relay.");
      if(r.status===404)throw Error("PC offline or not paired. Open Web Library PC Downloads on your PC.");
      if(r.status!==409||Date.now()>deadline)throw Error("The PC is busy. Try again in a moment.");
      await wait(1100);
    }
    while(Date.now()<deadline){
      await wait(command.action.startsWith("upload-")?440:1100);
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
          localStorage.setItem(keyName,code);cached={code,cx};clearAvailability();lastProgress=null;legacyChecked=0;d.close();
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
  const rowsById=new Map(),jobGameCache=new Map();
  const gameKeyPattern=/^\d{1,6}:\d{1,6}$/;
  const stateLabels={queued:"Queued",starting:"Starting",active:"Waiting for data",downloading:"Downloading","waiting-peers":"Finding peers","waiting-data":"Waiting for data",stalled:"Stalled",paused:"Paused",done:"Complete",canceled:"Canceled",error:"Failed"};
  function retroApi(){return typeof Retro==="undefined"?window.Retro:Retro;}
  function resolveJobGame(key){
    if(!retroApi()?.resolveGame)return Promise.resolve(null);
    if(!jobGameCache.has(key)){
      if(jobGameCache.size>=180)jobGameCache.delete(jobGameCache.keys().next().value);
      const p=Promise.resolve().then(()=>retroApi().resolveGame(key)).catch(()=>null);
      jobGameCache.set(key,p);
      p.then(game=>{if(!game&&jobGameCache.get(key)===p)jobGameCache.delete(key);});
    }
    return jobGameCache.get(key);
  }
  function paintJobIdentity(view,key,filename){
    if(view.key===key&&view.filename===filename)return;
    view.key=key;view.filename=filename;
    view.title.replaceChildren();text(view.title,"strong",filename);
    view.art.replaceChildren();view.art.hidden=true;
    if(!gameKeyPattern.test(key))return;
    resolveJobGame(key).then(game=>{
      if(!game||view.key!==key||view.filename!==filename||rowsById.get(view.id)!==view)return;
      view.title.replaceChildren();
      if(retroApi()?.openGame){
        const link=button(view.title,game.name,async()=>{
          if(!retroApi()?.openGame)return;
          screen.close();
          try{
            const opened=await retroApi().openGame(key);
            if(opened===false)throw Error("Couldn't open this game.");
          }catch{
            show();
            $("wl-q-status").textContent="Couldn't open this game. Try again from Retro.";
          }
        },"wl-q-game-link");
        link.setAttribute("aria-label","Open "+game.name);
      }else text(view.title,"strong",game.name);
      if(game.name!==filename)text(view.title,"span",filename,"wl-q-filename");
      if(typeof coverBlocked!=="function"||coverBlocked(game)||!game.image)return;
      let src;try{src=new URL(game.image,location.href);}catch{return;}
      if(src.protocol!=="https:"&&src.origin!==location.origin)return;
      const cover=button(view.art,"",null,"wl-q-cover-button");
      cover.setAttribute("aria-label","View cover for "+game.name);
      const img=document.createElement("img");img.alt=game.name+" cover";img.loading="lazy";img.decoding="async";
      img.setAttribute("data-wl-media","");
      cover.onclick=event=>{if(event.target!==img)img.click();};
      img.onerror=()=>{view.art.replaceChildren();view.art.hidden=true;};
      cover.append(img);view.art.hidden=false;img.src=src.href;
    });
  }
  function createJob(id){
    const el=document.createElement("article");el.className="wl-q-row";
    const art=text(el,"div","","wl-q-art");art.hidden=true;
    const body=text(el,"div","","wl-q-body");
    const head=text(body,"div","","wl-q-jobhead");
    const title=text(head,"div","","wl-q-game");
    const status=text(head,"small","","wl-q-state");
    const progress=document.createElement("progress");body.append(progress);
    const amount=text(body,"p","","wl-q-help");
    const peers=text(body,"p","","wl-q-help");
    const note=text(body,"p","","wl-q-help");
    const controls=text(body,"div","","wl-q-controls wl-q-job-actions");
    return {id,el,art,title,status,progress,amount,peers,note,controls,key:null,filename:null,controlState:null};
  }
  function draw(data){
    $("wl-q-mode").value=String(data.parallel);
    const active=data.jobs.filter(j=>openStates.has(j.state)).length;
    $("wl-pc-badge").textContent=active?" ("+active+")":"";
    $("wl-q-clear").disabled=!data.jobs.some(j=>!openStates.has(j.state)&&!j.retry);
    $("wl-q-cancelall").disabled=!data.jobs.some(j=>openStates.has(j.state)||j.retry);
    const list=$("wl-q-rows");
    const live=new Set(data.jobs.map(j=>j.id));
    for(const [id,view] of rowsById){if(!live.has(id)){view.el.remove();rowsById.delete(id);}}
    const empty=$("wl-q-empty");empty.hidden=!!data.jobs.length;
    const ordered=[...data.jobs].sort((a,b)=>Number(openStates.has(b.state)||b.retry)-Number(openStates.has(a.state)||a.retry));
    for(let i=0;i<ordered.length;i++){
      const j=ordered[i];let view=rowsById.get(j.id);
      if(!view){view=createJob(j.id);rowsById.set(j.id,view);}
      if(list.children[i]!==view.el)list.insertBefore(view.el,list.children[i]||null);
      const filename=String(j.name||"Download");
      paintJobIdentity(view,typeof j.gameKey==="string"?j.gameKey:"",filename);
      const phase=j.phase||j.state;
      view.status.textContent=j.state==="active"&&!j.phase&&j.speed?"Downloading":stateLabels[phase]||stateLabels[j.state]||"";
      if(j.state==="done")view.status.textContent=j.preparation?.includes("Prepared")?"Prepared":j.preparation?.startsWith("Needs")?"Needs setup":"Downloaded";
      view.status.dataset.state=phase;
      const total=Math.max(0,Number(j.total)||0),received=Math.max(0,Number(j.received)||0),speed=Number(j.speed)||0;
      view.progress.max=total||1;view.progress.value=total?Math.min(received,total):0;
      view.progress.setAttribute("aria-label",filename+" progress");
      view.amount.textContent=bytes(received)+(total?" / "+bytes(total)+" · "+Math.floor(Math.min(received,total)*100/total)+"%":"")+(speed?" · "+bytes(speed)+"/s":"");
      view.peers.hidden=j.state!=="active";
      view.peers.textContent=j.state==="active"&&!j.directSource?(j.peers||0)+" peers · "+(j.seeders||0)+" seeders"+(phase==="stalled"?" · No new data for at least 45s.":""):"";
      if(j.state==="done"&&j.preparation)j.note=j.preparation;
      view.note.hidden=!j.note||phase==="stalled";
      view.note.textContent=view.note.hidden?"":j.note;
      const side=j.retry?"retry":openStates.has(j.state)?j.state==="paused"?"resume":j.state==="queued"||j.state==="starting"?"cancel":"pause":"none";
      if(view.controlState!==side){
        view.controlState=side;
        view.controls.replaceChildren();view.controls.hidden=side==="none";
        if(side==="retry")button(view.controls,"Retry",()=>action({action:"retry",job:j.id}));
        else if(side==="pause"||side==="resume")button(view.controls,side==="resume"?"Resume":"Pause",()=>action({action:side,job:j.id}));
        else if(side==="cancel")button(view.controls,"Pause",()=>action({action:"pause",job:j.id}));
        if(side!=="none")button(view.controls,side==="retry"?"Discard partial file":"Cancel",()=>{if(confirm("Discard this unfinished download?"))action({action:"cancel",job:j.id});});
      }
    }
  }
  let refreshing=false,lastProgress=null,legacyChecked=0,nextProgress=7500;
  function progressNotice(data,unreachable=false){
    const now=Date.now(),age=Math.max(0,Math.floor((now-data.sampledAt)/1000));
    const active=data.jobs.some(j=>["active","starting","queued"].includes(j.state));
    const stamp=age<=3?"just now":age+"s ago";
    const state=unreachable||data.stale||(active&&age>14)?"PC update delayed · ":"";
    $("wl-q-freshness").textContent=state+"Last PC update "+stamp+(data.totalJobs>data.jobs.length?" · Showing recent jobs":"");
  }
  async function refresh(){
    if(refreshing||!screen?.open||!stored()||document.visibilityState==="hidden")return;
    refreshing=true;
    try{
      const cx=await current(),response=await relay(cx,"pc-progress");
      if(!response.ok)throw Error("No fresh progress snapshot.");
      const data=await unpack(cx,await response.arrayBuffer(),"progress","progress");
      if(!Array.isArray(data.jobs)||!Number.isFinite(data.sampledAt))throw Error("Invalid progress snapshot.");
      if(!screen?.open)return;
      lastProgress=data;draw(data);progressNotice(data);$("wl-q-status").textContent="";
      nextProgress=data.jobs.some(j=>["active","starting","queued"].includes(j.state))?2500:7500;
    }catch(e){
      nextProgress=5000;
      if(!screen?.open)return;
      if(lastProgress){progressNotice(lastProgress,true);return;}
      if(Date.now()-legacyChecked<14000)return;
      legacyChecked=Date.now();
      try{draw(await call({action:"status"}));$("wl-q-status").textContent="";$("wl-q-freshness").textContent="Live feed connecting · status checked just now.";}
      catch(err){$("wl-q-status").textContent=err.message;}
    }finally{refreshing=false;}
  }
  async function watchProgress(){
    if(timer){clearTimeout(timer);timer=0;}
    await refresh();
    if(screen?.open&&!timer)timer=setTimeout(watchProgress,nextProgress);
  }
  function wakeProgress(){if(screen?.open&&document.visibilityState!=="hidden")watchProgress();}
  document.addEventListener("visibilitychange",wakeProgress);
  window.addEventListener("pageshow",wakeProgress);
  window.addEventListener("focus",wakeProgress);
  async function action(d){
    if(busy)return;busy=true;$("wl-q-status").textContent="Sending to your PC…";
    try{await call(d);$("wl-q-status").textContent="";}
    catch(e){$("wl-q-status").textContent=e.message;}
    finally{busy=false;refresh();}
  }
  function show(){
    if(!stored()){pair(show);return;}
    if(!screen){
      screen=document.createElement("dialog");screen.id="wl-q-screen";screen.setAttribute("aria-labelledby","wl-q-heading");
      screen.innerHTML='<div class="wl-q-inner"><div class="wl-q-title"><h2 id="wl-q-heading">Downloads</h2><button id="wl-q-back" type="button" class="wl-q-button">Back</button></div><div class="wl-q-controls wl-q-toolbar"><button id="wl-q-inbox" type="button" class="wl-q-button wl-q-primary">Add torrents</button><label class="wl-q-mode-label">Download mode <select id="wl-q-mode"><option value="1">One at a time</option><option value="2">Two at once</option></select></label></div><details class="wl-q-options"><summary>Queue options</summary><div class="wl-q-controls"><button id="wl-q-clear" type="button" class="wl-q-button" disabled>Clear history</button><button id="wl-q-cancelall" type="button" class="wl-q-button" disabled>Cancel all</button><button id="wl-q-pair" type="button" class="wl-q-button">Change PC</button></div><p class="wl-q-help">Files are saved on your PC in Web Library. Open RetroArch → Load Content → Downloads to find them.</p></details><p id="wl-q-status" class="wl-q-help" role="status"></p><p id="wl-q-freshness" class="wl-q-help"></p><p id="wl-q-empty" class="wl-q-empty" hidden>No downloads yet. Pick a game in Retro to get started.</p><div id="wl-q-rows"></div></div>';
      document.body.append(screen);
      $("wl-q-back").onclick=()=>screen.close();
      $("wl-q-inbox").onclick=()=>{screen.close();showInbox();};
      $("wl-q-pair").onclick=()=>{screen.close();pair(show);};
      $("wl-q-mode").onchange=e=>action({action:"mode",limit:Number(e.target.value)});
      $("wl-q-clear").onclick=()=>action({action:"clear-history"});
      $("wl-q-cancelall").onclick=()=>{if(confirm("Cancel all unfinished downloads? Completed files stay on the PC."))action({action:"cancel-all"});};
      screen.addEventListener("close",()=>{clearTimeout(timer);timer=0;});
    }
    if(!screen.open){
      for(const view of rowsById.values())view.filename=null;
      screen.showModal();
    }
    $("wl-q-status").textContent="Checking the PC queue…";
    watchProgress();
  }
  function showSavedLinks(container,game,versions,archived,refresh){
    const saved=versions.filter(v=>v.kind==="your link");
    if(!saved.length&&!archived.length)return;
    const panel=document.createElement("details");panel.className="wl-pc-versions";
    text(panel,"summary","Manage saved links ("+(saved.length+archived.length)+")");
    const status=text(panel,"p","","help");status.setAttribute("role","status");
    let busy=false;
    function entries(list,dead){
      if(!list.length)return;
      text(panel,"h3",dead?"Broken links (hidden)":"Saved links");
      if(dead)text(panel,"p","These links were removed from your download options. Restore a link to check it again.","help");
      const ul=document.createElement("ul");ul.className="wl-inbox-files";panel.append(ul);
      for(const v of list){
        const row=text(ul,"li",v.name||"Saved link");
        const action=button(row,dead?"Restore":"Delete link",async()=>{
          if(busy)return;
          if(!dead&&!confirm("Delete this saved link? Files already downloaded stay on your PC."))return;
          busy=true;action.disabled=true;
          status.textContent=dead?"Checking the link again.":"Deleting the saved link.";
          try{
            const result=await call({action:dead?"direct-restore":"direct-remove",key:game.previewKey,id:v.id});
            if(result?.ok===false||(dead&&result?.ready===false))throw Error();
            clearAvailability();
            status.textContent=dead?"Link restored.":"Link deleted.";
            await refresh();
          }catch{status.textContent=dead?"Couldn’t restore this link. It may still be broken.":"Couldn’t delete this link. Try again.";}
          finally{busy=false;action.disabled=false;}
        },"wl-q-button");
        action.setAttribute("aria-label",(dead?"Restore ":"Delete link for ")+(v.name||"saved link"));
      }
    }
    entries(saved,false);entries(archived,true);container.append(panel);
  }
  async function listVersions(container,game){
    if(!stored()){pair(()=>listVersions(container,game));return;}
    container.replaceChildren();
    const msg=text(container,"p","Checking versions on your PC.","help");
    msg.setAttribute("role","status");
    try{
      const result=await call({action:"versions",key:game.previewKey});
      if(!container.isConnected)return;
      if(result.title!==game.name){msg.textContent="No download available for this title.";return;}
      const archived=Array.isArray(result.archivedLinks)?result.archivedLinks:[];
      const versions=(Array.isArray(result.versions)?result.versions:[]).map(v=>{
        const grouped=v.kind==="disc set";
        const direct=(v.kind==="creator-authorized"||v.kind==="your link")&&v.source==="direct";
        const names=Array.isArray(v.files)?v.files:[];
        const files=names.filter(n=>typeof n==="string"&&n.trim());
        const complete=!grouped||(files.length>=2&&files.length===names.length&&new Set(files.map(n=>n.trim().toLowerCase())).size===files.length);
        const label=grouped&&complete&&!/\(\d+ discs?\)\s*$/i.test(v.name)?v.name+" ("+files.length+" discs)":v.name;
        return {...v,grouped,direct,files,label:direct?label+" (direct download)":label,ready:!!v.ready&&complete,reason:v.reason||(!complete?"This disc set is incomplete.":"This version is unavailable.")};
      });
      if(!versions.length){msg.textContent="No download available for this title.";showSavedLinks(container,game,versions,archived,()=>listVersions(container,game));return;}
      const byId=new Map(versions.map(v=>[String(v.id),v]));
      const select=document.createElement("select");
      select.setAttribute("aria-label","Download version");
      select.append(new Option("Choose a version",""));
      for(const v of versions)select.append(new Option(v.label+(v.ready?"":" (unavailable)"),v.id));
      select.value=result.default||"";container.insertBefore(select,msg);
      let busy=false;
      const download=button(container,"Add to Downloads",async ()=>{
        const v=byId.get(select.value);
        if(busy||!v?.ready)return;
        const action=v.grouped?"Queue all "+v.files.length+" discs for "+v.name:"Queue "+v.name;
        const warning=v.direct?"": " BitTorrent peers may see your IP.";
        if(!confirm(action+"? Continue only if you're authorized to download it."+(v.direct?warning:" Make sure you’re also authorized to share it."+warning)))return;
        busy=true;download.disabled=true;select.disabled=true;msg.textContent="Sending to your PC.";
        try{
          await call({action:"download",id:v.id,authorized:true});
          msg.textContent=v.grouped?"All "+v.files.length+" discs were added to Downloads.":"Added to Downloads.";
          show();
        }catch(e){msg.textContent=e.message;}
        finally{busy=false;download.disabled=!byId.get(select.value)?.ready;select.disabled=false;}
      });
      const selectedFiles=document.createElement("ol");
      selectedFiles.className="wl-inbox-files";
      container.insertBefore(selectedFiles,msg);
      const update=()=>{
        const v=byId.get(select.value);
        download.disabled=busy||!v?.ready;

        download.textContent=v?.grouped&&v.files.length>=2?"Queue "+v.files.length+" discs":"Add to Downloads";
        selectedFiles.replaceChildren();
        for(const name of v?.files||[])text(selectedFiles,"li",name);
        selectedFiles.hidden=!v?.files.length;
        msg.textContent=!v?"Choose an edition.":!v.ready?v.reason:v.grouped?v.files.length+" discs. "+bytes(v.bytes)+" total. Downloads go to your PC.":v.kind==="your link"?"Your HTTPS link. Size is checked when the download starts.":bytes(v.bytes)+(v.direct?" · Direct download to your PC.":" · Downloads go to your PC.");
        if(v?.compatibility)msg.textContent+=" · "+v.compatibility;
      };
      select.onchange=update;update();
      showSavedLinks(container,game,versions,archived,()=>listVersions(container,game));
    }catch(e){msg.textContent=e.message;button(container,"Try again",()=>listVersions(container,game));}
  }

  function addMetadataLink(anchor,game){
    if(!game.previewKey)return;
    const section=document.createElement("section");
    section.className="wl-pc-metadata";
    anchor.after(section);
    const out=document.createElement("div");
    const status=document.createElement("p");
    status.setAttribute("role","status");
    const labels={year:"Year",genre:"Genre",developer:"Developer",publisher:"Publisher",players:"Players",rating:"Rating",region:"Region"};
    function draw(data){
      if(!section.isConnected||data.title!==game.name)return;
      out.replaceChildren();
      if(typeof data.cover==="string" && (data.cover.startsWith("https://raw.githubusercontent.com/libretro-thumbnails/") || /^https:\/\/art\.gametdb\.com\/wiiu\/cover3D\/(US|EN|AU|JA)\/[A-Z0-9]{4,6}\.png$/.test(data.cover)) && data.cover!==game.image && !(typeof coverBlocked==="function"&&coverBlocked(game))){
        const img=document.createElement("img");img.src=data.cover;img.alt=game.name+" cover";img.width=112;img.loading="lazy";img.dataset.wlMedia="";img.dataset.mediaTitle=game.name;out.append(img);
      }
      const fieldNames=Object.keys(labels).filter(k=>data.details?.[k]);
      if(fieldNames.length)text(out,"p",fieldNames.map(k=>labels[k]+": "+data.details[k]).join(" · "),"wl-q-help");
      if(data.details?.description)text(out,"p",data.details.description,"wl-q-help");
      if(data.detailsAdded?.length)text(out,"p","Additional details from the local Libretro database.","wl-q-help");
      const coverText=data.coverStatus==="verified"?"Cover verified":data.coverStatus==="missing"?"No exact cover found in the checked sources":"Cover not verified yet";
      status.textContent=coverText+(data.missingDetails?.length?" · Some details still missing.":".");
    }
    const lookup=async(force)=>{
      if(!section.isConnected)return;
      if(!stored()){if(force)pair(()=>lookup(true));return;}
      refresh.disabled=true;
      status.textContent=force?"Rechecking cover and details on your PC…":"";
      try{
        let data=await call({action:force?"metadata-refresh":"metadata-status",key:game.previewKey});
        if(force){
          for(let i=0;data.pending&&i<6&&section.isConnected;i++){
            await wait(800);data=await call({action:"metadata-status",key:game.previewKey});
          }
        }
        if(data.pending){status.textContent="Still checking on your PC. Reopen this game to see the result.";return;}
        draw(data);
      }catch(e){if(force)status.textContent=e.message;}
      finally{refresh.disabled=false;}
    };
    const refresh=button(section,"Recheck cover & details",()=>lookup(true),"wl-q-button");
    section.append(status,out);
    if(stored())lookup(false);
  }
  function addDirectSourceForm(parent,game){
    const title=game.name;
    const consoleName=game.platforms?.[0]||"console "+game.previewKey.split(":")[0];
    if(!stored()){pair(()=>{if(parent.isConnected)addDirectSourceForm(parent,game);});return;}
    const form=document.createElement("form");
    const field=(label,type,max,required=false)=>{
      const wrap=text(form,"label",label,"help");
      const input=document.createElement("input");
      input.type=type;input.maxLength=max;input.required=required;
      input.autocomplete="off";input.spellcheck=false;wrap.append(input);return input;
    };
    const intro=text(form,"p","Add a public HTTPS link you’re authorized to use for "+title+" ("+consoleName+"). This saves the source, but doesn’t start a download.","help");
    const url=field("Public HTTPS download link","url",2048,true);
    const filename=field("File name, with extension","text",128,true);
    const sha=field("SHA-256 (optional)","text",64);
    const formatHelp=text(form,"p","Use a file format supported by "+consoleName+".","help");
    let formats=[];
    const suffix=name=>name.toLowerCase().match(/\.[a-z0-9]{1,10}$/)?.[0];
    function suggest(){
      if(filename.value||!formats.length)return;
      let parsed,name;try{parsed=new URL(url.value.trim());name=decodeURIComponent(parsed.pathname.split("/").pop());}catch{return;}
      if(parsed.protocol==="https:"&&!parsed.username&&!parsed.password&&!parsed.hash&&name.length<=180&&
        !/[<>:"/\\|?*\x00-\x1f]/.test(name)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)&&formats.includes(suffix(name))){
        filename.value=name;
      }
    }
    url.addEventListener("change",suggest);
    url.addEventListener("input",suggest);
    void Promise.resolve().then(()=>call({action:"versions",key:game.previewKey})).then(data=>{
      const values=data?.title===title&&Array.isArray(data.directFormats)?data.directFormats:[];
      formats=[...new Set(values.filter(v=>typeof v==="string").map(v=>"."+v.toLowerCase().trim().replace(/^\./,"")).filter(v=>/^\.[a-z0-9]{1,10}$/.test(v)))];
      if(formats.length)formatHelp.textContent="Supported for "+consoleName+": "+formats.join(", ")+".";
      suggest();
    }).catch(()=>{});
    const status=text(form,"p","","help");status.setAttribute("role","status");
    text(form,"p","ZIP, RAR and 7z must contain one supported game file. Raw formats include NES, N64, CHD and ISO.","help");
    const save=button(form,"Add download link",()=>{},"wl-q-button");save.type="submit";
    button(form,"Cancel",()=>form.remove(),"wl-q-button");
    let busy=false;
    form.onsubmit=async e=>{
      e.preventDefault();if(busy)return;
      const raw=url.value.trim(),name=filename.value.trim(),sha256=sha.value.trim().toLowerCase();
      let link;try{link=new URL(raw);}catch{}
      if(!link||link.protocol!=="https:"||link.username||link.password||link.hash){status.textContent="Use a public HTTPS file link without a password or fragment.";return;}
      if(!name||name.length>128||/[<>:"/\\|?*\x00-\x1f]/.test(name)||! /\.[a-z0-9]{1,10}$/i.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)){
        status.textContent="Enter a file name with its extension, not a folder path.";return;
      }
      if(sha256&&!/^[a-f0-9]{64}$/.test(sha256)){status.textContent="The SHA-256 must be 64 hexadecimal characters.";return;}
      if(!confirm("Add "+name+" as a download source for "+title+" ("+consoleName+")? Continue only if you are authorized to use this link and the file is the right game for that console."))return;
      busy=true;save.disabled=true;status.textContent="Checking the link on your PC.";
      try{
        const result=await call({action:"direct-add",key:game.previewKey,url:link.href,filename:name,sha256});
        if(result?.ready===false||result?.ok===false){status.textContent="The PC couldn’t verify this source. Check that it’s an allowed public file link for this console.";return;}
        url.value="";clearAvailability();
        status.textContent="Link saved. Open Download versions to see it. Nothing started downloading.";
        const region=parent.previousElementSibling;
        if(region?.classList.contains("wl-pc-versions"))await listVersions(region,game);
      }catch(e){status.textContent=typeof e?.message==="string"&&e.message.length<=220?e.message:"Could not save the link. Check your PC connection.";}
      finally{busy=false;save.disabled=false;}
    };
    parent.replaceChildren(parent.firstElementChild,form);
    url.focus();
  }
  function addConsoleFormats(region,game){
    const panel=document.createElement("details");
    panel.className="wl-pc-versions";
    const label=game.platforms?.[0]||"this console";
    text(panel,"summary","File formats for "+label);
    const content=document.createElement("div");panel.append(content);
    const formatList=rows=>Array.isArray(rows)?[...new Set(rows.filter(s=>typeof s==="string").map(s=>s.trim().toLowerCase().replace(/^\./,"")).filter(s=>/^[a-z0-9]{1,12}$/.test(s)))].map(s=>"."+s):[];
    let pending=false,loaded=false;
    async function load(){
      if(loaded||pending||!panel.open)return;
      content.replaceChildren();
      pending=true;
      const status=text(content,"p","Checking formats with your PC.","help");
      status.setAttribute("role","status");
      try{
        let result;if(stored()){try{result=await call({action:"versions",key:game.previewKey});}catch{}}
        const actual=result?.title===game.name&&result.consoleFormats;
        let data=actual;
        if(!data){
          const response=await fetch("./retro-console-formats.json");
          if(!response.ok)throw Error();
          const references=await response.json(),system=game.previewKey.split(":")[0];
          data=Object.hasOwn(references,system)?references[system]:null;
        }
        if(!data)throw Error();
        const directValues=actual?result.directFormats:data.autoInstallFormats;
        const formats=formatList(data.formats),direct=formatList(directValues);
        content.replaceChildren();
        text(content,"h3","Console and emulator formats");
        text(content,"p",formats.length?formats.join(", "):"No console formats listed.","help");
        const cores=Array.isArray(data.cores)?data.cores.filter(c=>c&&typeof c.name==="string"&&c.name.trim()):[];
        if(cores.length){
          text(content,"p","Core reference. These cores aren’t necessarily installed on your PC.","help");
          const list=document.createElement("ul");list.className="wl-inbox-files";content.append(list);
          for(const c of cores)text(list,"li",c.name+(formatList(c.formats).length?": "+formatList(c.formats).join(", "):""));
        }
        if(typeof data.note==="string"&&data.note.trim())text(content,"p",data.note,"help");
        text(content,"h3","WebLibrary auto-install formats");
        text(content,"p",direct.length?direct.join(", "):Array.isArray(directValues)?"No auto-install formats listed for this console.":"Auto-install formats aren’t available yet.","help");
        if(!actual)text(content,"p","Reference only. Your paired PC confirms which formats it can install.","help");
        loaded=true;
      }catch{
        status.textContent="Formats aren’t available from this PC yet.";
        button(content,"Try again",load,"wl-q-button");
      }finally{pending=false;}
    }
    panel.addEventListener("toggle",load);
    region.after(panel);
  }
  function addGameLink(anchor,game){
    if(!game.previewKey)return;
    addMetadataLink(anchor,game);
    const region=document.createElement("div");region.className="wl-pc-versions";
    anchor.after(region);
    button(region,"Download versions",()=>listVersions(region,game),"wl-q-button");
    const direct=document.createElement("div");direct.className="wl-pc-versions";region.after(direct);
    button(direct,"Paste download link",()=>addDirectSourceForm(direct,game),"wl-q-button");
    addConsoleFormats(direct,game);
  }
  async function availability(type="all",system=""){
    system=String(system||"");
    if(system&&!/^\d{1,6}$/.test(system))throw Error("Unknown console.");
    const cacheKey=type+":"+system;
    if(!availabilityTypes.has(type))throw Error("Unknown download version type.");
    if(!stored())throw Error("Pair your PC to filter downloads.");
    const now=Date.now(),cachedType=availabilityCache.get(cacheKey);
    if(cachedType&&cachedType.until>now)return cachedType.result;
    const generation=availabilityGeneration;
    const entry={until:Infinity,result:null};
    entry.result=(async()=>{
      const merged=Object.create(null);let offset=0;
      do{
        const page=await call(system?{action:"availability",offset,type,system}:type==="all"?{action:"availability",offset}:{action:"availability",offset,type});
        if(!page||typeof page!=="object"||Array.isArray(page))throw Error("Invalid download availability.");
        if(!page.items){
          if(type!=="all")throw Error("Update your paired PC to use version filters.");
          Object.assign(merged,page);break;
        }
        Object.assign(merged,page.items);
        if(page.next!==null&&(!Number.isSafeInteger(page.next)||page.next<=offset))throw Error("Invalid download page.");
        offset=page.next;
      }while(offset!==null);
      if(generation!==availabilityGeneration)return availability(type,system);
      entry.until=Date.now()+30000;
      return merged;
    })().catch(error=>{
      if(availabilityCache.get(cacheKey)===entry)availabilityCache.delete(cacheKey);
      throw error;
    });
    availabilityCache.set(cacheKey,entry);
    return entry.result;
  }
  let uploading=false,uploadCanceled=false;
  function encodeChunk(bytes){
    let s="";
    for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(s);
  }
  async function waitForImport(){
    for(let i=0;i<14;i++){
      const state=await call({action:"inbox-status",offset:inboxOffset});
      if(!state.running)return state;
      await wait(1100);
    }
    throw Error("The PC is still indexing the last file. Check Add Torrents shortly.");
  }
  async function uploadFiles(){
    if(uploading)return;
    const input=$("wl-inbox-files"), label=$("wl-inbox-upload-status"),bar=$("wl-inbox-upload-progress");
    const selected=[...input.files];
    if(!selected.length||selected.length>8){label.textContent="Choose one to eight .torrent files.";return;}
    if(selected.some(f=>!f.name.toLowerCase().endsWith(".torrent")||f.name.length>200||f.size<20||f.size>32*1024*1024)){
      label.textContent="Choose .torrent metadata files only, up to 32 MiB each.";return;
    }
    uploading=true;uploadCanceled=false;
    $("wl-inbox-upload").disabled=true;$("wl-inbox-upload-stop").hidden=false;input.disabled=true;bar.hidden=false;
    let upload=null,completed=0;
    try{
      for(const f of selected){
        if(uploadCanceled)break;
        upload=hex(crypto.getRandomValues(new Uint8Array(16)));
        label.textContent="Checking "+f.name+"…";
        const body=new Uint8Array(await f.arrayBuffer());
        const fingerprint=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",body)));
        if(uploadCanceled)break;
        let begin=await call({action:"upload-begin",upload,name:f.name,size:f.size,sha:fingerprint});
        let offset=begin.received;
        if(!Number.isInteger(offset)||offset<0||offset>f.size)throw Error("Invalid upload progress from the PC.");
        bar.max=f.size;bar.value=offset;
        let chunkSize=72*1024;
        while(offset<f.size&&!uploadCanceled){
          const end=Math.min(offset+chunkSize,f.size),chunk=encodeChunk(body.subarray(offset,end));
          let reply;
          try{reply=await call({action:"upload-chunk",upload,offset,chunk});}
          catch(e){if(chunkSize>2800&&e.message==="Upload chunk rejected by relay."){chunkSize=2800;continue;}throw e;}
          if(!Number.isInteger(reply.received)||reply.received<end||reply.received>f.size)throw Error("The PC did not acknowledge this file chunk.");
          offset=reply.received;bar.value=offset;
          label.textContent="Sending "+f.name+" · "+bytes(offset)+" / "+bytes(f.size);
        }
        if(uploadCanceled)break;
        label.textContent="Indexing "+f.name+" on your PC…";
        await call({action:"upload-finish",upload});
        upload=null;clearAvailability();
        const result=await waitForImport();
        if(result.message!=="Uploaded torrent indexed. No games were queued.")throw Error(result.message);
        completed++;drawInbox(result);
      }
      label.textContent=uploadCanceled?"Upload stopped. "+completed+" already indexed.":completed+" torrent "+(completed===1?"file":"files")+" indexed. No games were queued.";
    }catch(e){label.textContent=e.message;}
    finally{
      if(upload)try{await call({action:"upload-abort",upload});}catch{}
      uploading=false;
      bar.hidden=true;$("wl-inbox-upload").disabled=false;$("wl-inbox-upload-stop").hidden=true;input.disabled=false;input.value="";
      refreshInbox();
    }
  }
  let inbox=null,inboxTick=0,inboxOffset=0,inboxBusy=false,inboxChanged=false;
  const approvedTrackers=new Set(["udp://tracker.opentrackr.org:1337/announce","udp://open.stealth.si:80/announce","udp://tracker.torrent.eu.org:451/announce"]);
  function normalizeMagnets(value){
    const rows=value.trim().split(/\n+/).map(s=>s.trim()).filter(Boolean);
    if(!rows.length||rows.length>8)throw Error("Paste one to eight magnet links, one per line.");
    const found=new Map();
    for(const raw of rows){
      if(!raw.toLowerCase().startsWith("magnet:?")||raw.length>3000)throw Error("Each line must be a magnet link, not a website URL.");
      const p=new URLSearchParams(raw.slice(8).replaceAll("&amp;","&"));
      const hashes=[...new Set(p.getAll("xt").filter(v=>/^urn:btih:[a-f0-9]{40}$/i.test(v)).map(v=>v.toLowerCase()))];
      if(hashes.length!==1)throw Error("This inbox needs v1 magnets with a 40-character torrent hash.");
      const value=new URLSearchParams([["xt",hashes[0]],...[...new Set(p.getAll("tr").filter(v=>approvedTrackers.has(v)))].map(t=>["tr",t])]);
      found.set(hashes[0],"magnet:?"+value);
    }
    return [...found.values()];
  }
  const inboxOutcomeLabels={"indexed":"Indexed","blocked":"Blocked","already-indexed":"Already indexed"};
  function importReportLabel(raw){
    const clean=String(raw??"").split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g,"").trim().replace(/\.torrent$/i,"");
    return !clean||/^(?:magnet:|[a-f0-9]{32,64}$)/i.test(clean)?"Torrent source":clean.slice(0,120);
  }
  function drawImportReports(data){
    const list=$("wl-inbox-reports");
    const reports=Array.isArray(data.history)?data.history.slice(0,8):null;
    const signature=JSON.stringify(reports??data.recent??[]);
    if(list.dataset.signature===signature)return;
    list.dataset.signature=signature;list.replaceChildren();
    if(!reports){
      for(const report of (data.recent||[]).slice(0,8))text(list,"li",report);
      return;
    }
    if(!reports.length){text(list,"li","No import results yet.");return;}
    for(const report of reports){
      if(!report||!Object.hasOwn(inboxOutcomeLabels,report.status))continue;
      const entry=text(list,"li","","wl-inbox-report");
      const headline=text(entry,"div","","wl-inbox-report-top");
      text(headline,"strong",importReportLabel(report.label));
      const badge=text(headline,"span",inboxOutcomeLabels[report.status],"wl-inbox-report-badge");
      badge.dataset.status=report.status;
      const metrics=[["files",report.total],["linked",report.linked],["to review",report.review],["skipped",report.skipped]];
      const known=metrics.filter(([,n])=>Number.isSafeInteger(n)&&n>=0);
      if(known.length)text(entry,"div",known.map(([label,n])=>n.toLocaleString()+" "+(label==="files"&&n===1?"file":label)).join(" · "),"wl-inbox-report-counts");
      if(report.status==="blocked"){
        const raw=typeof report.reason==="string"?report.reason.trim():"";
        const safe=raw&&!/(?:[\\\/]|magnet:|[a-f0-9]{32,64}|\x00)/i.test(raw);
        text(entry,"div",safe?raw.slice(0,250):"The PC could not index this source.","wl-inbox-report-reason");
      }
      const checked=new Date(report.checkedAt??NaN);
      if(Number.isFinite(checked.valueOf())){
        const time=text(entry,"time",checked.toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}),"wl-inbox-report-time");
        time.dateTime=checked.toISOString();
      }
    }
  }
  function drawInbox(data){
    $("wl-inbox-path").textContent=data.folder;
    $("wl-inbox-summary").textContent=data.sources+" imported · "+data.linked+" files linked · "+data.reviewCount+" to review";
    if(data.reviewTypes){
      const n=k=>Number(data.reviewTypes[k]||0).toLocaleString();
      $("wl-inbox-summary").textContent=data.sources+" imported · "+Number(data.linked).toLocaleString()+" files linked · "+n("identity-review")+" identity checks · "+n("format-review")+" disc / format checks · "+n("catalog-gap")+" catalog gaps · "+n("auxiliary")+" supplemental files";
    }
    $("wl-inbox-message").textContent=data.message;
    $("wl-inbox-scan").disabled=data.running;
    $("wl-inbox-add").disabled=data.running;
    $("wl-inbox-prev").disabled=!inboxOffset;
    $("wl-inbox-next").disabled=inboxOffset+15>=(data.filtered??data.reviewCount);
    $("wl-review-total").textContent=(data.filtered??data.reviewCount).toLocaleString()+" results · "+(data.personal||0)+" private games";
    drawImportReports(data);
    const list=$("wl-inbox-review");
    if(list.dataset.signature===JSON.stringify(data.review))return;
    list.dataset.signature=JSON.stringify(data.review);list.replaceChildren();
    if(!data.review.length)text(list,"p","Nothing needs review.","wl-q-help");
    for(const row of data.review){
      const card=document.createElement("article");card.className="wl-q-row";list.append(card);
      if(row.privateGame){
        text(card,"strong",row.name);text(card,"p",row.console,"wl-q-help");
        const region=document.createElement("div");region.className="wl-pc-versions";card.append(region);
        button(region,"Download versions",()=>listVersions(region,{name:row.name,previewKey:row.id}));
        continue;
      }
      text(card,"strong",row.name);text(card,"p",row.path+" · "+bytes(row.bytes),"wl-q-help");
      text(card,"p",row.why,"wl-q-help");
      const controls=document.createElement("div");controls.className="wl-q-controls";card.append(controls);
      button(controls,"Find game",()=>{
        if(card.querySelector("form"))return;
        const form=document.createElement("form");form.className="wl-q-controls";card.append(form);
        const field=document.createElement("input");field.type="search";field.maxLength=100;field.placeholder="Search by title";field.setAttribute("aria-label","Search catalog by title");form.append(field);
        const send=document.createElement("button");send.type="submit";send.textContent="Search";send.className="wl-q-button";form.append(send);
        const results=document.createElement("div");card.append(results);
        form.onsubmit=async e=>{
          e.preventDefault();results.textContent="Searching…";
          try{
            const matches=await call({action:"inbox-search",title:field.value.trim()});
            results.replaceChildren();
            if(!matches.games.length)text(results,"p","No matches. Try a shorter name.","wl-q-help");
            for(const g of matches.games)button(results,g.title+" · "+g.console,()=>{if(confirm("Link "+row.name+" to "+g.title+" on "+g.console+"?"))inboxAction({action:"inbox-link",member:row.id,game:g.id});});
          }catch(e){results.textContent=e.message;}
        };
        field.focus();
      });
      if(row.canSave)button(controls,"Save as new game",async()=>{
        if(card.querySelector("select"))return;
        const picker=document.createElement("select");picker.setAttribute("aria-label","Console for "+row.name);
        picker.add(new Option("Choose console…",""));
        try{
          const options=await (await fetch("systems.json")).json();
          for(const s of options)if(!row.systems.length||row.systems.includes(String(s.id)))picker.add(new Option(s.name,s.id));
        }catch{ $("wl-inbox-message").textContent="Could not load console names.";return; }
        if(picker.length===2)picker.selectedIndex=1;
        card.append(picker);
        button(card,"Add to My imports",async()=>{
          if(!picker.value||!confirm("Add "+row.name+" for "+picker.selectedOptions[0].text+"?"))return;
          await inboxAction({action:"inbox-link",member:row.id,game:picker.value+":999999"});
        });
      });
      button(controls,"Hide",()=>inboxAction({action:"inbox-hide",member:row.id}));
    }
  }
  async function refreshInbox(){
    if(inboxBusy||uploading||!inbox?.open)return;
    inboxBusy=true;
    try{
      const key=()=>"review:"+inboxOffset+":"+$("wl-kind").value+":"+$("wl-term").value.trim().slice(0,60);
      const title=key();
      const data=await call({action:"inbox-search",title});
      if(title!==key()){setTimeout(refreshInbox,0);return;}
      if(!data.review)throw Error("Update the PC queue to search imports.");
      if(inboxOffset && inboxOffset>=data.filtered){inboxOffset=0;setTimeout(refreshInbox,0);return;}
      if(inboxChanged&&!data.running){clearAvailability();inboxChanged=false;}
      drawInbox(data);
    }catch(e){$("wl-inbox-message").textContent=e.message;}
    finally{inboxBusy=false;}
  }
  async function inboxAction(command){
    $("wl-inbox-message").textContent="Sending to your PC…";
    try{await call(command);inboxChanged=true;clearAvailability();
      if(command.game?.endsWith(":999999")){$("wl-kind").value="personal";$("wl-term").value="";inboxOffset=0;}
    }
    catch(e){$("wl-inbox-message").textContent=e.message;return;}
    refreshInbox();
  }
  function showInbox(){
    if(!stored()){pair(showInbox);return;}
    if(!inbox){
      inbox=document.createElement("dialog");inbox.id="wl-inbox-screen";inbox.setAttribute("aria-labelledby","wl-inbox-heading");document.body.append(inbox);
      inbox.innerHTML='<div class="wl-q-inner"><div class="wl-q-title"><h2 id="wl-inbox-heading">Add Torrents</h2><button type="button" id="wl-inbox-back" class="wl-q-button">Back</button></div><p class="wl-q-help">Import file lists, not payloads. Games only start downloading after you choose a version.</p><h3>Upload torrent files</h3><label for="wl-inbox-files">Choose .torrent files from this device</label><input id="wl-inbox-files" type="file" multiple><div class="wl-q-controls"><button id="wl-inbox-upload" class="wl-q-button" type="button">Upload files</button><button id="wl-inbox-upload-stop" class="wl-q-button" type="button" hidden>Stop upload</button></div><progress id="wl-inbox-upload-progress" aria-label="Torrent metadata upload progress" hidden></progress><p id="wl-inbox-upload-status" class="wl-q-help" role="status">Up to eight files, 32 MiB each. Keep this page open while they upload.</p><h3>From your PC</h3><p class="wl-q-help">Drop .torrent files into <strong>Torrent Inbox</strong>, then scan.</p><p id="wl-inbox-path" class="wl-q-help"></p><div class="wl-q-controls"><button id="wl-inbox-scan" class="wl-q-button" type="button">Scan PC inbox</button><button id="wl-inbox-copy" class="wl-q-button" type="button">Copy folder path</button></div><h3>Magnet links</h3><label for="wl-inbox-magnets">Up to eight links, one per line</label><textarea id="wl-inbox-magnets" rows="3" maxlength="24000" spellcheck="false"></textarea><button id="wl-inbox-add" class="wl-q-button" type="button">Read magnet file lists</button><p id="wl-inbox-message" class="wl-q-help" role="status"></p><p id="wl-inbox-summary" class="wl-q-help"></p><h3>Recent imports</h3><ul id="wl-inbox-reports" class="wl-q-help"></ul><h3>Review matches</h3><form id="wl-review-form" class="wl-q-controls"><select id="wl-kind" aria-label="File group"><option value="">All unmatched files</option><option value="personal">My imports</option><option value="catalog-gap">Missing from catalog</option><option value="identity-review">Check title</option><option value="format-review">Disc or format</option><option value="auxiliary">Extras</option></select><input id="wl-term" type="search" placeholder="Search file or folder" aria-label="Search file or folder" maxlength="60"><button class="wl-q-button">Search</button></form><p id="wl-review-total" class="wl-q-help" aria-live="polite"></p><div id="wl-inbox-review"></div><div class="wl-q-controls"><button id="wl-inbox-prev" class="wl-q-button" type="button">Previous</button><button id="wl-inbox-next" class="wl-q-button" type="button">Next</button></div></div>';
      $("wl-inbox-back").onclick=()=>{if(uploading&&!confirm("Stop the current upload and go back?"))return;if(uploading)uploadCanceled=true;inbox.close();show();};
      $("wl-inbox-upload").onclick=uploadFiles;
      $("wl-inbox-upload-stop").onclick=()=>{uploadCanceled=true;};
      $("wl-inbox-scan").onclick=()=>inboxAction({action:"inbox-scan"});
      $("wl-inbox-copy").onclick=async()=>{try{await navigator.clipboard.writeText($("wl-inbox-path").textContent);$("wl-inbox-message").textContent="Folder path copied.";}catch{$("wl-inbox-message").textContent="Select and copy the path shown above.";}}; 
      $("wl-inbox-add").onclick=()=>{
        try{
          const magnets=normalizeMagnets($("wl-inbox-magnets").value);
          if(confirm("The PC will contact BitTorrent peers for these file lists only. Your IP may be visible to peers. Continue?"))
            inboxAction({action:"inbox-magnets",magnets});
        }catch(e){$("wl-inbox-message").textContent=e.message;}
      };
      $("wl-kind").onchange=$("wl-review-form").onsubmit=e=>{e.preventDefault();inboxOffset=0;refreshInbox()};
      $("wl-inbox-prev").onclick=()=>{inboxOffset=Math.max(0,inboxOffset-15);refreshInbox();};
      $("wl-inbox-next").onclick=()=>{inboxOffset+=15;refreshInbox();};
      inbox.addEventListener("close",()=>{clearInterval(inboxTick);inboxTick=0;});
    }
    if(!inbox.open)inbox.showModal();
    refreshInbox();
    if(!inboxTick)inboxTick=setInterval(()=>{if(document.visibilityState==="visible")refreshInbox();},8500);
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
