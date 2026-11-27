// Searchable animated scenes rendered from shapes, color, and particle motion.
const WALLPAPER_SCENES = [
  { id:"grove", name:"Moonlit Grove", style:"forest", sky:"#101932", horizon:"#2d5559", land:"#102d30", light:"#cceac8", accent:"#a9dfb8", tags:"zelda majoras mask ocarina of time fantasy enchanted woods forest moon fireflies green" },
  { id:"twilight", name:"Twilight Ruins", style:"ruins", sky:"#25172d", horizon:"#966040", land:"#322335", light:"#ffd28b", accent:"#f1b795", tags:"zelda twilight princess majora majoras mask fantasy ruins temple castle golden dusk sunset" },
  { id:"highlands", name:"Golden Highlands", style:"mountains", sky:"#30364d", horizon:"#bd7d53", land:"#433b34", light:"#ffdfa4", accent:"#fed79d", tags:"zelda breath of the wild fantasy mountain sunset grass adventure orange" },
  { id:"moonlake", name:"Moonstone Lake", style:"water", sky:"#121731", horizon:"#3f537c", land:"#192842", light:"#f4dff6", accent:"#d3cbfa", tags:"zelda wind waker fantasy moon reflection lake night calm purple" },
  { id:"aurora", name:"Northern Lights", style:"mountains", sky:"#0e1930", horizon:"#26605c", land:"#142d35", light:"#a3eabf", accent:"#9ee8d4", tags:"aurora snow arctic night green mountains sky" },
  { id:"raincity", name:"Neon Rain", style:"city", sky:"#120f28", horizon:"#4c2c61", land:"#261937", light:"#e971ba", accent:"#ffa2d6", tags:"rain urban city neon cyberpunk synthwave pink nighttime" },
  { id:"stars", name:"Starfield", style:"space", sky:"#080d22", horizon:"#302555", land:"#151735", light:"#d1c0ff", accent:"#d5c6ff", tags:"space galaxy astronomy milky way stars planet purple night" },
  { id:"pixelgrove", name:"Pixel Pines", style:"forest", sky:"#18203b", horizon:"#477c70", land:"#203b39", light:"#f7e7b4", accent:"#bde5a0", tags:"pixel art retro game 8 bit 16 bit forest zelda fantasy pine fireflies", pixel:true },
  { id:"ocean", name:"Deep Sea", style:"water", sky:"#091628", horizon:"#1c5571", land:"#092634", light:"#65d5d6", accent:"#99eee8", tags:"ocean water sea blue aquarium lagoon calm underwater" },
  { id:"ember", name:"Ember Glow", style:"mountains", sky:"#2e1726", horizon:"#a7473a", land:"#3a2129", light:"#ffab73", accent:"#ffc19e", tags:"volcano fire red sunset ember orange mountain" },
  { id:"cloudtop", name:"Sky Islands", style:"ruins", sky:"#213653", horizon:"#53758a", land:"#273e55", light:"#f2d6aa", accent:"#d0e6f6", tags:"zelda tears of the kingdom sky islands floating fantasy clouds temple blue", floating:true },
  { id:"snow", name:"Winter Hollow", style:"forest", sky:"#19273f", horizon:"#597a93", land:"#293c50", light:"#e8f1fc", accent:"#cfe7fc", tags:"winter snow forest pines ice blue cozy white", weather:"snow" },
  { id:"rainforest", name:"Rain on Cedar", style:"forest", sky:"#121d24", horizon:"#365a52", land:"#18312c", light:"#92c0ae", accent:"#bae1cc", tags:"rain storm forest cozy fog moss dark green", weather:"rain" },
  { id:"saturn", name:"Ringed World", style:"space", sky:"#1b1029", horizon:"#552f56", land:"#21172f", light:"#fac5a3", accent:"#ffd1bb", tags:"space saturn galaxy planets astronomy rings sunset", rings:true },
  { id:"dunes", name:"Rose Dunes", style:"mountains", sky:"#37213a", horizon:"#ab635b", land:"#533345", light:"#ffbfb2", accent:"#ffd5c4", tags:"desert sand pink rose sunrise pastel mountains" },
  { id:"pixelsky", name:"Pixel Arcade", style:"city", sky:"#1e1232", horizon:"#50233d", land:"#281839", light:"#ff8fbd", accent:"#eac0ff", tags:"pixel art retro video game synthwave neon city arcade 8 bit 16 bit", pixel:true },
  { id:"garden", name:"Quiet Lanterns", style:"forest", sky:"#281c39", horizon:"#76495a", land:"#372d42", light:"#ecc0b7", accent:"#f5becb", tags:"cozy garden japan sakura pink spring blossom lantern forest" },
  { id:"coast", name:"Storm Coast", style:"water", sky:"#101a26", horizon:"#455a69", land:"#192936", light:"#c6dce8", accent:"#9ecfdf", tags:"rain storm windy thunder ocean sea cliffs cool gray grey", weather:"rain" },
  { id:"drift", name:"Gradient Drift", style:"abstract", sky:"#161227", horizon:"#563b76", land:"#27213f", light:"#b0a5ff", accent:"#e0c9ff", tags:"abstract gradient dreamy minimal purple wave smooth" },
  { id:"plain", name:"Plain Dark", style:"plain", sky:"#141820", horizon:"#242a35", land:"#141820", light:"#a2b8d6", accent:"#c6d8ef", tags:"plain solid dark minimal still static off no animation" }
];

const WALLPAPER_SPEEDS = { still:0, slow:0.55, normal:1, fast:1.6 };
const wallpaperPrefs = { scene:"grove", custom:"", dim:30, motion:"normal" };
const wallpaperMotion = matchMedia("(prefers-reduced-motion: reduce)");
let wallpaperScene = WALLPAPER_SCENES[0];
let wallpaperFrame = 0, wallpaperTime = 0, wallpaperLastDraw = 0;
let wallpaperCanvas, wallpaperContext, wallpaperBackdrop, wallpaperParticles;
let showAllWallpapers = false;

function wallpaperWords(value) {
  return [...new Set(normalize(value).split(" ").filter(word =>
    word && !["a","and","an","cool","for","like","one","ones","some","the","wallpaper","wallpapers","with","i","want","animated","inspired"].includes(word)
  ))];
}

function findWallpapers(query) {
  const words = wallpaperWords(query);
  return WALLPAPER_SCENES.filter(scene => words.every(word => wallpaperWords(`${scene.name} ${scene.tags}`).includes(word)));
}

function wallpaperSeed(text) {
  let seed = 2166136261;
  for (const char of text.toLowerCase()) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return seed >>> 0;
}

function wallpaperRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function wallpaperBlend(from, to, amount) {
  const start = Number.parseInt(from.slice(1), 16);
  const end = Number.parseInt(to.slice(1), 16);
  const channels = [16, 8, 0].map(shift => {
    const a = (start >> shift) & 255, b = (end >> shift) & 255;
    return Math.round(a + (b - a) * amount).toString(16).padStart(2, "0");
  });
  return "#" + channels.join("");
}

function customWallpaper(query) {
  const words = wallpaperWords(query);
  const candidates = WALLPAPER_SCENES.filter(scene => scene.style !== "plain").map(scene => ({
    scene, matches: words.filter(word => wallpaperWords(`${scene.name} ${scene.tags}`).includes(word)).length
  }));
  const best = Math.max(...candidates.map(candidate => candidate.matches));
  const matches = candidates.filter(candidate => candidate.matches === best);
  const seed = wallpaperSeed(query);
  const base = matches[seed % matches.length].scene;
  const colors = {
    blue:"#77caff", aqua:"#71d9cb", green:"#a1df9a", pink:"#ff9bd0",
    purple:"#c2a0ff", red:"#ff9b95", orange:"#ffbc7c", yellow:"#f5df9c", gold:"#f5df9c", white:"#e1edfc"
  };
  const color = colors[words.find(word => Object.hasOwn(colors, word))] || base.accent;
  return { ...base, id:"custom", name:query, accent:color,
    horizon:wallpaperBlend(base.horizon, color, .11 + (seed % 7) / 100), light:wallpaperBlend(base.light, color, .3) };
}

function applyWallpaperPalette(scene) {
  const root = document.documentElement.style;
  const bg = wallpaperBlend(scene.sky, scene.land, .45);
  const text = wallpaperBlend("#f8f9ff", scene.accent, .11);
  const muted = wallpaperBlend(text,bg,.32);
  const faint = wallpaperBlend(text,bg,.43);
  const values = {
    "--bg":bg, "--panel":wallpaperBlend(bg,"#e1e7f5",.065), "--elev":wallpaperBlend(bg,"#e1e7f5",.13),
    "--headtop":bg, "--nav":bg+"eb", "--line":scene.accent+"34", "--text":text, "--muted":muted, "--faint":faint,
    "--sage":scene.accent, "--moss":wallpaperBlend(scene.accent,bg,.3), "--stream":scene.accent,
    "--honey":scene.light, "--bark":scene.light, "--played":scene.light, "--accent-fg":"#10151c"
  };
  for (const [key,value] of Object.entries(values)) root.setProperty(key,value);
  document.querySelector('meta[name="theme-color"]').content = bg;
}

function drawWallpaperSky(ctx, width, height, scene, seed) {
  const rand = wallpaperRandom(seed);
  const sky = ctx.createLinearGradient(0,0,0,height);
  sky.addColorStop(0,scene.sky);
  sky.addColorStop(.63,scene.horizon);
  sky.addColorStop(1,scene.land);
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,width,height);

  const moonX = (.55 + rand() * .2) * width, moonY = (.22 + rand() * .09) * height;
  const radius = Math.min(width,height) * (scene.style === "space" ? .17 : .092);
  const glow = ctx.createRadialGradient(moonX,moonY,0,moonX,moonY,radius*3.7);
  glow.addColorStop(0,scene.light+"bf");glow.addColorStop(.36,scene.light+"50");glow.addColorStop(1,scene.light+"00");
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,width,height);
  if (scene.style !== "abstract" && !scene.weather) {
    ctx.fillStyle=scene.light;
    ctx.beginPath();ctx.arc(moonX,moonY,radius,0,Math.PI*2);ctx.fill();
  }
  if (scene.rings) {
    ctx.save();ctx.translate(moonX,moonY);ctx.rotate(-.25);
    [2.0,2.26,2.55].forEach(scale => {
      ctx.strokeStyle=scene.light+"77";ctx.lineWidth=radius*.04;
      ctx.beginPath();ctx.ellipse(0,0,radius*scale,radius*scale*.27,0,0,Math.PI*2);ctx.stroke();
    });
    ctx.restore();
  }
  const grain = scene.pixel ? 1.7 : 1;
  for (let i=0; i<(scene.style === "space" ? 190 : 58); i++) {
    const alpha = .1+rand()*.45, size=(.25+rand()*1.3)*grain;
    ctx.globalAlpha=alpha;ctx.fillStyle=i%4===0?scene.accent:"#f7f7ff";
    ctx.fillRect(rand()*width,rand()*height*.65,size,size);
  }
  ctx.globalAlpha=1;
}

function drawWallpaperHills(ctx, width, height, scene, rand) {
  for (let layer=0;layer<3;layer++) {
    const baseline=height*(.56+layer*.12), amplitude=height*(.12-layer*.025);
    const points=Array.from({length:11},(_,i)=>[i*width/10,baseline-(.12+rand()*.88)*amplitude]);
    ctx.fillStyle=wallpaperBlend(scene.horizon,scene.land,.5+layer*.21);
    ctx.beginPath();ctx.moveTo(0,height);ctx.lineTo(...points[0]);
    for (let i=1;i<points.length;i++) {
      const [x,y]=points[i];
      if (scene.style==="mountains")ctx.lineTo(x,y);
      else { const [lastX,lastY]=points[i-1];ctx.quadraticCurveTo(lastX,lastY,(lastX+x)/2,(lastY+y)/2); }
    }
    ctx.lineTo(width,points.at(-1)[1]);ctx.lineTo(width,height);ctx.closePath();ctx.fill();
  }
}

function drawWallpaperPines(ctx, width, height, scene, rand) {
  for (let layer=0;layer<2;layer++) {
    const count=layer===0?24:15;
    ctx.fillStyle=wallpaperBlend(scene.land,scene.sky,layer?.35:.08);
    for (let i=0;i<count;i++) {
      const x=(i+rand())*width/count;
      const y=(.88+layer*.14-rand()*.06)*height;
      const size=height*(.07+rand()*.17+layer*.035);
      ctx.fillRect(x-size*.022,y-size*.28,size*.044,size*.32);
      for(let tier=0;tier<3;tier++) {
        const apex=y-size+tier*size*.22, wing=size*(.10+tier*.066);
        ctx.beginPath();ctx.moveTo(x,apex);ctx.lineTo(x-wing,apex+size*.45);
        ctx.lineTo(x+wing,apex+size*.45);ctx.closePath();ctx.fill();
      }
    }
  }
}

function drawWallpaperRuins(ctx, width, height, scene) {
  const x=width*.54,y=height*(scene.floating?.61:.71), unit=Math.min(width,height)*.12;
  ctx.fillStyle=wallpaperBlend(scene.land,scene.sky,.15);
  ctx.beginPath();ctx.moveTo(x-unit*1.8,y);
  ctx.lineTo(x+unit*1.65,y);
  if(scene.floating) {ctx.lineTo(x+unit*.95,y+unit*.85);ctx.lineTo(x-unit*.35,y+unit*1.15);}
  else {ctx.lineTo(x+unit*2.3,y+unit*.58);ctx.lineTo(x-unit*2.14,y+unit*.58);}
  ctx.closePath();ctx.fill();
  ctx.fillRect(x-unit*1.23,y-unit*1.06,unit*.32,unit*1.17);
  ctx.fillRect(x+unit*.96,y-unit*1.16,unit*.27,unit*1.23);
  ctx.lineWidth=unit*.17;ctx.strokeStyle=ctx.fillStyle;
  ctx.beginPath();ctx.moveTo(x-unit*.58,y);ctx.lineTo(x-unit*.58,y-unit*.54);
  ctx.arc(x,y-unit*.54,unit*.58,Math.PI,0);ctx.lineTo(x+unit*.58,y);ctx.stroke();
  ctx.fillStyle=scene.light+"bd";
  for(const offset of [-1.42,-.74,.72,1.45])ctx.fillRect(x+unit*offset,y-unit*.1,unit*.029,unit*.066);
}

function drawWallpaperWater(ctx, width, height, scene, rand) {
  const horizon=height*.59;
  const water=ctx.createLinearGradient(0,horizon,0,height);
  water.addColorStop(0,wallpaperBlend(scene.horizon,scene.land,.42));water.addColorStop(1,scene.land);
  ctx.fillStyle=water;ctx.fillRect(0,horizon,width,height-horizon);
  for(let i=0;i<115;i++) {
    const progress=rand()**1.15, y=horizon+(height-horizon)*progress;
    const x=width*(.66+(rand()-.5)*(.27+progress*.68)), span=width*(.015+rand()*.10)*(.4+progress);
    ctx.fillStyle=scene.light+(i%4===0?"53":"28");ctx.fillRect(x,y,span,1+progress*1.8);
  }
}

function drawWallpaperCity(ctx, width, height, scene, rand) {
  for (let layer=0;layer<2;layer++) {
    const count=13-layer*3;
    for(let i=0;i<count;i++) {
      const x=i*width/count, w=width/count*(.73+rand()*.23);
      const y=height*(.59+layer*.10-rand()*.22);
      ctx.fillStyle=wallpaperBlend(scene.land,scene.sky,.16+layer*.56);
      ctx.fillRect(x,y,w,height-y);
      ctx.fillRect(x+w*.26,y-4,w*.43,5);
      ctx.fillStyle=scene.light+(layer?"80":"4a");
      const pitch=Math.max(4,width/81);
      for(let row=y+pitch;row<height;row+=pitch*1.3) {
        for(let col=x+pitch*.6;col<x+w-pitch*.35;col+=pitch) {
          if(rand()>.73)ctx.fillRect(col,row,pitch*.29,pitch*.19);
        }
      }
    }
  }
}

function drawWallpaperAbstract(ctx,width,height,scene,rand) {
  for(let i=0;i<6;i++) {
    const x=width*rand(),y=height*rand(),size=Math.max(width,height)*(.23+rand()*.2);
    const glow=ctx.createRadialGradient(x,y,0,x,y,size);
    glow.addColorStop(0,(i%2?scene.light:scene.accent)+"64");glow.addColorStop(1,scene.accent+"00");
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
  }
}

function buildWallpaperBackdrop() {
  const scene=wallpaperScene;
  if(!wallpaperContext||scene.style==="plain")return;
  const display=wallpaperCanvas.getBoundingClientRect();
  const ratio=scene.pixel?.52:Math.min(devicePixelRatio||1,1.5,1400/Math.max(display.width,display.height,1));
  const width=Math.max(1,Math.round(display.width*ratio));
  const height=Math.max(1,Math.round(display.height*ratio));
  wallpaperCanvas.width=width;wallpaperCanvas.height=height;
  wallpaperBackdrop=document.createElement("canvas");
  wallpaperBackdrop.width=width;wallpaperBackdrop.height=height;
  const ctx=wallpaperBackdrop.getContext("2d");
  const seed=wallpaperSeed(scene.name);
  const rand=wallpaperRandom(seed);
  drawWallpaperSky(ctx,width,height,scene,seed);
  if(["forest","mountains","ruins","water"].includes(scene.style)&&!scene.floating)drawWallpaperHills(ctx,width,height,scene,rand);
  if(scene.style==="forest")drawWallpaperPines(ctx,width,height,scene,rand);
  if(scene.style==="ruins")drawWallpaperRuins(ctx,width,height,scene);
  if(scene.style==="water")drawWallpaperWater(ctx,width,height,scene,rand);
  if(scene.style==="city")drawWallpaperCity(ctx,width,height,scene,rand);
  if(scene.style==="abstract")drawWallpaperAbstract(ctx,width,height,scene,rand);
  wallpaperParticles=Array.from({length:scene.weather==="rain"||scene.style==="city"?72:34},()=>({
    x:rand(),y:rand(),size:.7+rand()*2.1,phase:rand()*Math.PI*2,speed:.45+rand()*1.4
  }));
}

function drawWallpaperPreview() {
  const preview=document.getElementById("wallpaper-preview");
  if(!wallpaperContext||!preview||!document.getElementById("settingssheet").classList.contains("show"))return;
  const ctx=preview.getContext("2d"),width=preview.width,height=preview.height;
  if(wallpaperScene.style==="plain") {
    ctx.fillStyle=wallpaperScene.sky;ctx.fillRect(0,0,width,height);return;
  }
  const scale=Math.max(width/wallpaperCanvas.width,height/wallpaperCanvas.height);
  const sourceWidth=width/scale,sourceHeight=height/scale;
  const x=(wallpaperCanvas.width-sourceWidth)/2;
  const y=Math.max(0,(wallpaperCanvas.height-sourceHeight)*.42);
  ctx.drawImage(wallpaperCanvas,x,y,sourceWidth,sourceHeight,0,0,width,height);
  ctx.fillStyle=`rgba(5,8,14,${wallpaperPrefs.dim/100})`;ctx.fillRect(0,0,width,height);
}

function drawWallpaperFrame(time) {
  if(!wallpaperBackdrop||wallpaperScene.style==="plain")return;
  const ctx=wallpaperContext,width=wallpaperCanvas.width,height=wallpaperCanvas.height;
  const scene=wallpaperScene;
  ctx.drawImage(wallpaperBackdrop,0,0);
  const rain=scene.weather==="rain"||scene.style==="city";
  const snow=scene.weather==="snow";
  ctx.strokeStyle=scene.accent;ctx.fillStyle=scene.light;
  for(const particle of wallpaperParticles) {
    const x=particle.x*width+Math.sin(time*.7+particle.phase)*width*.024;
    const offset=rain?time*particle.speed*.32:snow?time*particle.speed*.034:0;
    const y=rain||snow?((particle.y+offset)%1)*height:
      (.18+particle.y*.76)*height+Math.cos(time*.5+particle.phase)*height*.027;
    ctx.globalAlpha=(.22+.2*Math.sin(time*1.6+particle.phase))*(rain?.63:1);
    ctx.beginPath();
    if(rain){ctx.moveTo(x,y);ctx.lineTo(x-width*.015,y+height*.035);ctx.stroke();}
    else {ctx.arc(x,y,particle.size*(scene.pixel?.76:1),0,Math.PI*2);ctx.fill();}
  }
  ctx.globalAlpha=1;
  drawWallpaperPreview();
}

function requestWallpaperFrames() {
  cancelAnimationFrame(wallpaperFrame);
  wallpaperFrame=0;
  wallpaperLastDraw=0;
  const speed=wallpaperMotion.matches?0:WALLPAPER_SPEEDS[wallpaperPrefs.motion];
  if(!wallpaperContext||!speed||document.hidden||document.body.classList.contains("charades-active")||wallpaperScene.style==="plain")return;
  const frame=timestamp=>{
    if(timestamp-wallpaperLastDraw>=32) {
      wallpaperTime+=wallpaperLastDraw?Math.min(.09,(timestamp-wallpaperLastDraw)/1000)*speed:0;
      wallpaperLastDraw=timestamp;
      drawWallpaperFrame(wallpaperTime);
    }
    wallpaperFrame=requestAnimationFrame(frame);
  };
  wallpaperFrame=requestAnimationFrame(frame);
}

function applyWallpaperScene() {
  const background=document.getElementById("wallpaper");
  wallpaperScene=wallpaperPrefs.scene==="custom"?customWallpaper(wallpaperPrefs.custom):
    WALLPAPER_SCENES.find(scene=>scene.id===wallpaperPrefs.scene)||WALLPAPER_SCENES[0];
  background.dataset.scene=wallpaperScene.id; background.dataset.pixel=String(Boolean(wallpaperScene.pixel));
  background.style.setProperty("--wall-top",wallpaperScene.sky);
  background.style.setProperty("--wall-bottom",wallpaperScene.horizon);
  background.style.setProperty("--wall-dim",wallpaperPrefs.dim/100);
  applyWallpaperPalette(wallpaperScene);
  document.getElementById("wallpaper-current").textContent=wallpaperScene.name;
  buildWallpaperBackdrop();drawWallpaperFrame(wallpaperTime);drawWallpaperPreview();requestWallpaperFrames();
}

function renderWallpaperLibrary() {
  const query=document.getElementById("wallpaper-query").value.trim();
  const matching=query?findWallpapers(query):WALLPAPER_SCENES;
  const shown=query||showAllWallpapers?matching:[...matching.slice(0,8),matching.at(-1)];
  const display=wallpaperPrefs.scene==="custom"&&!query?[wallpaperScene,...shown]:shown;
  const list=document.getElementById("wallpaper-modes");
  list.innerHTML=display.map(scene=>`<button type="button" class="wall-tile" data-wall="${scene.id}" aria-pressed="${scene.id===wallpaperPrefs.scene}">
    <span class="wall-swatch" data-style="${scene.style}" style="--thumb-top:${scene.sky};--thumb-bottom:${scene.horizon};--thumb-land:${scene.land};--thumb-light:${scene.light}"></span><span>${esc(scene.name)}</span></button>`).join("");
  document.getElementById("wallpaper-results").textContent=query?
    (matching.length?`${matching.length} matching ${matching.length===1?"scene":"scenes"}`:"No preset matches. Create a scene from your search."):"";
  const create=document.getElementById("wallpaper-create");
  create.hidden=!query;
  create.textContent=query?`Create a scene for “${query}”`:"";
  const browse=document.getElementById("wallpaper-browse");
  browse.hidden=Boolean(query);
  browse.textContent=showAllWallpapers?"Show fewer scenes":"Show all scenes";
}

async function saveWallpaperPrefs() {
  const saved=await store.set("weblib:wallpaper",JSON.stringify(wallpaperPrefs));
  document.getElementById("wallpaper-status").textContent=saved?"":"This browser couldn’t save your wallpaper choice.";
}

async function initWallpapers() {
  wallpaperCanvas=document.getElementById("wallpaper-canvas");
  wallpaperContext=wallpaperCanvas.getContext("2d",{alpha:false});
  const query=document.getElementById("wallpaper-query");
  const dim=document.getElementById("wallpaper-dim");
  const motion=document.getElementById("wallpaper-motion");
  try {
    const saved=JSON.parse(await store.get("weblib:wallpaper"));
    if(saved) {
      if(saved.scene==="off")wallpaperPrefs.scene="plain";
      else if(WALLPAPER_SCENES.some(scene=>scene.id===saved.scene))wallpaperPrefs.scene=saved.scene;
      else if(saved.scene==="custom"&&typeof saved.custom==="string"&&saved.custom.trim()) {
        wallpaperPrefs.scene="custom";
        wallpaperPrefs.custom=saved.custom.trim().slice(0,100);
      }
      if(Number.isFinite(saved.dim))wallpaperPrefs.dim=Math.max(0,Math.min(80,saved.dim));
      if(Object.hasOwn(WALLPAPER_SPEEDS,saved.motion))wallpaperPrefs.motion=saved.motion;
    }
  } catch {}
  dim.value=wallpaperPrefs.dim;motion.value=wallpaperPrefs.motion;
  applyWallpaperScene();renderWallpaperLibrary();
  query.addEventListener("input",renderWallpaperLibrary);
  document.querySelectorAll("[data-wall-search]").forEach(button=>button.addEventListener("click",()=>{
    query.value=button.dataset.wallSearch;renderWallpaperLibrary();
  }));
  document.getElementById("wallpaper-modes").addEventListener("click",event=>{
    const option=event.target.closest("[data-wall]");
    if(!option)return;
    wallpaperPrefs.scene=option.dataset.wall;
    applyWallpaperScene();renderWallpaperLibrary();saveWallpaperPrefs();
    document.querySelector(`[data-wall="${wallpaperPrefs.scene}"]`)?.focus({preventScroll:true});
  });
  document.getElementById("wallpaper-create").addEventListener("click",()=>{
    const name=query.value.trim();
    if(!name)return;
    wallpaperPrefs.custom=name;wallpaperPrefs.scene="custom";query.value="";
    applyWallpaperScene();renderWallpaperLibrary();saveWallpaperPrefs();
  });
  document.getElementById("wallpaper-browse").addEventListener("click",()=>{
    showAllWallpapers=!showAllWallpapers;renderWallpaperLibrary();
  });
  dim.addEventListener("input",()=>{
    wallpaperPrefs.dim=Number(dim.value);
    document.getElementById("wallpaper").style.setProperty("--wall-dim",wallpaperPrefs.dim/100);
    drawWallpaperPreview();
  });
  dim.addEventListener("change",saveWallpaperPrefs);
  motion.addEventListener("change",()=>{
    wallpaperPrefs.motion=motion.value;
    requestWallpaperFrames();saveWallpaperPrefs();
  });
  let resizeFrame=0;
  window.addEventListener("resize",()=>{
    cancelAnimationFrame(resizeFrame);
    resizeFrame=requestAnimationFrame(()=>{buildWallpaperBackdrop();drawWallpaperFrame(wallpaperTime);});
  },{passive:true});
  document.addEventListener("visibilitychange",requestWallpaperFrames);
  wallpaperMotion.addEventListener("change",requestWallpaperFrames);
}
