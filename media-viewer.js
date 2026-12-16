/* Web Library media viewer. Design pass informed by heydamir/unslop (CC BY 4.0). */
(()=>{
  const selector="img[data-wl-media],video[data-wl-media],audio[data-wl-media],canvas[data-wl-media]";
  const triggerSelector="[data-wl-media-trigger],.wl-q-cover-button";
  let dialog,stage,closeButton,caption,origin,storedMedia,activeFrame=0;
  const simpleUrl=value=>{
    if(!value)return "";
    try{
      const url=new URL(value,location.href);
      return url.protocol==="https:"||(url.protocol==="http:"&&url.origin===location.origin)||url.protocol==="blob:"?url.href:"";
    }catch{return "";}
  };
  function describe(el){
    return String(el.dataset.mediaTitle||el.getAttribute("aria-label")||el.alt||el.title||"Media preview").slice(0,120);
  }
  function cleanup(){
    if(activeFrame)cancelAnimationFrame(activeFrame);
    activeFrame=0;
    if(storedMedia){
      const {old,view,playing}=storedMedia;
      view.pause();
      if(old.isConnected){
        if(Number.isFinite(view.currentTime)&&view.currentTime>0)try{old.currentTime=view.currentTime;}catch{}
        if(playing)old.play().catch(()=>{});
      }
    }
    storedMedia=null;
    stage.replaceChildren();
    if(origin?.isConnected)origin.focus({preventScroll:true});
    origin=null;
  }
  function setup(){
    if(dialog)return;
    dialog=document.createElement("dialog");dialog.id="wl-media-viewer";
    dialog.setAttribute("aria-labelledby","wl-media-title");
    const header=document.createElement("header");
    caption=document.createElement("p");caption.id="wl-media-title";
    closeButton=document.createElement("button");closeButton.type="button";
    closeButton.className="wl-media-close";closeButton.textContent="×";
    closeButton.setAttribute("aria-label","Close fullscreen");
    closeButton.addEventListener("click",()=>dialog.close());
    header.append(caption,closeButton);
    stage=document.createElement("div");stage.className="wl-media-stage";
    stage.addEventListener("click",e=>{if(e.target===stage)dialog.close();});
    dialog.addEventListener("close",cleanup);
    dialog.append(header,stage);document.body.append(dialog);
  }
  function canvasView(source){
    const el=document.createElement("canvas");
    el.setAttribute("role","img");el.setAttribute("aria-label",describe(source));
    if(source.id==="wallpaper-preview"){
      const full=document.querySelector("#wallpaper-canvas");
      if(full?.width>640&&full.height>300&&document.querySelector("#wallpaper")?.dataset.scene!=="plain")source=full;
    }
    const ctx=el.getContext("2d");
    const paint=()=>{
      if(!dialog?.open||!el.isConnected)return;
      const width=source.width,height=source.height;
      if(ctx&&width>0&&height>0){
        if(el.width!==width||el.height!==height){el.width=width;el.height=height;}
        try{ctx.drawImage(source,0,0);}catch{}
      }
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches)activeFrame=requestAnimationFrame(paint);
    };
    activeFrame=requestAnimationFrame(paint);return el;
  }
  function launch(el){
    if(!(el instanceof Element)||!el.matches(selector)||dialog?.open)return;
    const kind=el.tagName.toLowerCase();
    let src="";
    if(kind!=="canvas"){
      src=simpleUrl(el.currentSrc||el.getAttribute("src")||el.querySelector("source")?.src);
      if(!src)return;
    }
    setup();origin=el.closest(triggerSelector)||el.closest("button,a")||el;
    caption.textContent=describe(el);stage.replaceChildren();
    let view;
    if(kind==="canvas")view=canvasView(el);
    else{
      view=document.createElement(kind);
      view.src=src;
      if(kind==="img"){
        view.alt=describe(el);view.decoding="async";
        view.addEventListener("error",()=>{
          const p=document.createElement("p");p.textContent="This image couldn’t load.";stage.replaceChildren(p);
        },{once:true});
      }else{
        const time=Number(el.currentTime)||0,playing=!el.paused;
        el.pause();view.controls=true;view.playsInline=true;
        view.addEventListener("loadedmetadata",()=>{
          if(time>0)try{view.currentTime=time;}catch{}
          if(playing)view.play().catch(()=>{});
        },{once:true});
        storedMedia={old:el,view,playing};
      }
    }
    stage.append(view);dialog.showModal();closeButton.focus({preventScroll:true});
  }
  function find(target){
    if(!(target instanceof Element)||target.closest("#wl-media-viewer"))return null;
    const trigger=target.closest(triggerSelector);
    return target.closest(selector)||trigger?.querySelector(selector)||null;
  }
  document.addEventListener("click",e=>{
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    const el=find(e.target);
    if(el){e.preventDefault();e.stopImmediatePropagation();launch(el);}
  },true);
  document.addEventListener("keydown",e=>{
    if(!["Enter"," "].includes(e.key)||e.repeat||!(e.target instanceof Element))return;
    if(e.target.matches(selector)&&e.target.tabIndex>=0){
      e.preventDefault();e.stopImmediatePropagation();launch(e.target);
    }
  },true);
  function prepare(el){
    if(el.matches(selector)&&!el.closest("button,a,[role=button]")&&!el.hasAttribute("tabindex")){
      el.tabIndex=0;el.setAttribute("role","button");
      el.setAttribute("aria-label","View fullscreen: "+describe(el));
    }
  }
  function init(){
    document.querySelectorAll(selector).forEach(prepare);
    new MutationObserver(mutations=>{
      for(const m of mutations) for(const el of m.addedNodes) if(el instanceof Element){
        prepare(el);el.querySelectorAll(selector).forEach(prepare);
      }
    }).observe(document.body,{subtree:true,childList:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();