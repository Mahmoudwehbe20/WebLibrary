const Retro = (() => {
  const $ = (id) => document.getElementById(id);
  const root = () => $("view-retro");
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const clean = (s) =>
    String(s)
      .normalize("NFKD")
      .toLowerCase()
      .replace(/\p{M}/gu, "")
      .replace(/[^\p{L}\p{N}]/gu, "");
  const link = (url, text) =>
    `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  const cache = new Map();
  let searchable;
  function read(path) {
    if (!cache.has(path))
      cache.set(
        path,
        fetch(path)
          .then((r) => {
            if (!r.ok) throw Error();
            return r.json();
          })
          .catch(() => {
            cache.delete(path);
            throw Error(
              "Catalog unavailable. Check your connection and try again.",
            );
          }),
      );
    return cache.get(path);
  }
  const systems = () => read("systems.json");
  const rows = (id) => read("retro/" + id + ".json");
  let all = [],
    selected = null,
    mode = "browse",
    group = "",
    downloadableOnly = false,
    query = "",
    genre = "",
    sort = "relevance",
    versionType = "all",
    multipleVersions = false,
    playersFilter = "",
    regionFilter = "",
    eraFilter = "",
    onlyInstalled = false,
    browseAll = false,
    toolsOpen = false,
    facetScope = "",
    limit = 40,
    revision = 0,
    user = "",
    progress = [],
    total = 0;
  const byId = (id) => all.find((s) => s.id === id);
  const label = (s) => (s.group === "Atari" ? "Atari " + s.name : s.name);
  const request = async (action, data = {}) => {
    const response = await fetch("/api/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...data }),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok)
      throw Error(result.error || "RetroAchievements unavailable");
    return result;
  };
  const art = `<svg aria-hidden="true" viewBox="0 0 174 120" width="174" height="120">
<circle cx="108" cy="59" r="54" fill="#ffb867"/>
<path stroke="#20323b" stroke-width="3" d="M50 68h118M50 77h118M50 86h118M50 95h118M50 104h118"/>
<g transform="rotate(14 110 60)" stroke="#11252e" stroke-width="3" stroke-linejoin="round">
<path fill="#64818a" d="M75 8h65l6 5v86l-11 12H80l-5-6z"/>
<path fill="#f3e7c8" d="M74 8h66v84q0 14-14 14H74z"/>
<rect x="80" y="18" width="54" height="44" rx="5" fill="#36495a"/>
<path fill="#a8d79d" d="M88 24h38v31H88z"/>
<path fill="#486852" stroke="none" d="M88 47h6v-6h6v-6h6v6h6v5h7v-6h7v15H88z"/>
<path fill="#233441" d="M88 70h6v6h6v6h-6v6h-6v-6h-6v-6h6z"/>
<g fill="#dc5540"><circle cx="117" cy="81" r="5"/><circle cx="129" cy="74" r="5"/></g>
<path d="m99 97 6-3m4 3 6-3" stroke-linecap="round"/></g>
<path d="M42 22v14m-7-7h14m109 58v12m-6-6h12" stroke="#f3e7c8" stroke-width="3"/></svg>`;
  let inventory,
    installed = new Set(),
    lastPull = 0, pendingInstall = null;
  const pairKey = "weblib:retro-pair";
  const titleKey = (s) =>
    clean(
      s.replace(/\.(?:zip|7z|chd|cue|rvz|iso|m3u|nes|sfc|z64|gba|gbc|gb|int|nds|32x|gcm|cso|wbfs)$/i,"")
        .replace(/\s*[[(](?:Disc|Disk|CD)\s*\d+(?: of \d+)?[\])]/gi,"")
        .replace(/\s*[[(](?:rev[ .]?\w+|v\d[\d.]*|redump|no-intro|usa|eur|jpn|pal|ntsc[- uej]*|world|europe|japan|canada|australia|en(?:,\w+)*|!)[\])]/gi,"")
        .replace(
          /\s*[([](?:USA|Europe|World|Japan|Rev |Disc |En[,)]|U\)|E\)|J\)).*$/i,
          "",
        )
        .replace(/, The(?= - |$)/gi, "")
        .replace(/^The /i, ""),
    );
  const has = (id, title) => installed.has(id + ":" + titleKey(title));
  async function pull(code) {
    if (!/^[a-f0-9]{24}$/.test(code))
      throw Error("Enter the 24 characters shown on your PC.");
    const digest = (s) =>
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(s + ":" + code));
    const token = Array.from(new Uint8Array(await digest("auth")), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    const r = await fetch("/api/inventory", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok)
      throw Error("No sync found. Check your code and run the PC companion.");
    const bytes = new Uint8Array(await r.arrayBuffer());
    const key = await crypto.subtle.importKey(
      "raw",
      await digest("key"),
      "AES-GCM",
      false,
      ["decrypt"],
    );
    const data = JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: bytes.slice(0, 12) },
          key,
          bytes.slice(12),
        ),
      ),
    );
    const names = new Map([
      ["mame2003plus", 39],
      ["mame", 39],
    ]);
    for (const s of all)
      for (const n of Object.values(s.sources)) names.set(clean(n), s.id);
    for(const s of all)names.set(clean(s.name),s.id);
    inventory = data;
    data.games.forEach(g=>{g[4]=names.get(clean(g[0]))});
    lastPull = Date.now();
    installed = new Set(
      data.games.map(
        ([system, title]) => names.get(clean(system)) + ":" + titleKey(title),
      ),
    );
  }

  async function queueInstall(code, game) {
    if (!/^[a-f0-9]{24}$/.test(code) || !/^[a-f0-9]{64}$/.test(game))
      throw Error("Refresh the paired PC and try again.");
    const enc = new TextEncoder();
    const digest = (label) => crypto.subtle.digest("SHA-256", enc.encode(label + ":" + code));
    const hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
    const id = hex(crypto.getRandomValues(new Uint8Array(16)));
    const until = Date.now() + 600000;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await crypto.subtle.importKey("raw", await digest("install"), "AES-GCM", false, ["encrypt"]);
    const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name:"AES-GCM", iv }, key,
      enc.encode(JSON.stringify({ id, game, until }))));
    const body = new Uint8Array(iv.length + encrypted.length);
    body.set(iv); body.set(encrypted, iv.length);
    const res = await fetch("/api/inventory?slot=install", {
      method:"PUT", headers:{ Authorization:"Bearer " + hex(new Uint8Array(await digest("auth"))) },
      body, cache:"no-store", signal:AbortSignal.timeout(12000)
    });
    if (res.status !== 204) throw Error("Couldn’t queue the install. Try again.");
    return {id, until, started:Date.now()};
  }
  function renderInstaller(panel, code) {
    const block = document.createElement("section");
    const heading = document.createElement("h3");
    heading.textContent = "Install to RetroArch";
    block.append(heading);
    const info = document.createElement("p");
    info.setAttribute("role", "status");
    block.append(info);
    if (!Array.isArray(inventory.ready)) {
      info.textContent = "Enable installs in the PC companion to see supported games from your local inbox.";
      panel.append(block); return;
    }
    const receipt = inventory.receipt;
    const matching = pendingInstall && receipt?.id === pendingInstall.id;
    if (matching) pendingInstall = null;
    const queued = pendingInstall && pendingInstall.until >= Date.now();
    function refreshWhileQueued() {
      if (!pendingInstall || Date.now() - pendingInstall.started > 65000) return;
      setTimeout(() => {
        if (block.isConnected && pendingInstall) {
          lastPull = 0;
          pc();
        }
      }, 6500);
    }
    if (!queued) pendingInstall = null;
    info.textContent = matching
      ? (receipt.ok ? "Installed. Reload RetroArch’s playlists to see the game." : (receipt.reason || "The PC couldn’t install the game."))
      : queued ? "Queued. Keep the PC companion running, then tap Refresh to check."
      : "Choose a game from your PC inbox or the Free Homebrew catalog. Publisher downloads go straight to your PC and are added to a RetroArch playlist.";
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Game to install");
    for (const [label, rows] of [["Free Homebrew · download to PC", inventory.publishers], ["My PC inbox", inventory.ready]]) {
      if (!Array.isArray(rows) || !rows.length) continue;
      const group = document.createElement("optgroup");
      group.label = label;
      for (const row of rows) {
        if (!Array.isArray(row) || !/^[a-f0-9]{64}$/.test(row[0])) continue;
        const [id, system, file, core] = row;
        const option = document.createElement("option");
        option.value = id; option.disabled = !core;
        option.textContent = file + " · " + system + (core ? "" : " (compatible core missing)");
        group.append(option);
      }
      if (group.children.length) select.append(group);
    }
    const button = document.createElement("button");
    button.textContent = "Install to RetroArch";
    const enabled = () => !queued && !!select.selectedOptions[0] && !select.selectedOptions[0].disabled;
    button.disabled = !enabled();
    select.onchange = () => { button.disabled = !enabled(); };
    if (!select.options.length) info.textContent += " No games are available yet. Refresh after updating the PC companion.";
    button.onclick = async () => {
      button.disabled = select.disabled = true;
      try {
        pendingInstall = await queueInstall(code, select.value);
        if (block.isConnected) {
          info.textContent = "Queued. Keep the PC companion running. Checking for an update…";
          refreshWhileQueued();
        }
      } catch (e) {
        if (block.isConnected) {
          info.textContent = e.message;
          select.disabled = false;
          button.disabled = !enabled();
        }
      }
    };
    block.append(select, button); panel.append(block);
    if (queued) refreshWhileQueued();
  }

  async function pc() {
    const box = $("retro-content");
    box.innerHTML =
      '<div id="pc-inventory"><h2>RetroArch on PC</h2><div id="pc-status" role="status"></div></div><div id="pc-list"></div>';
    const panel = $("pc-inventory"),
      status = $("pc-status"),
      list = $("pc-list");
    const code = await store.get(pairKey);
    if (!box.isConnected) return;
    if (!code) {
      status.innerHTML =
        '<p>Run the companion on your PC, then enter the private code it displays. Only your encrypted game and core list syncs. Saves and notes stay where they are.</p><form><input aria-label="Pairing code" type="password" placeholder="PC pairing code" required autocomplete="off"><button>Pair this device</button><p role="alert"></p></form>';
      status.querySelector("form").onsubmit = async (e) => {
        e.preventDefault();
        const value = status
          .querySelector("input")
          .value.toLowerCase()
          .replace(/[\s-]/g, "");
        try {
          await pull(value);
          await store.set(pairKey, value);
          if (box.isConnected) pc();
        } catch (err) {
          status.querySelector("[role=alert]").textContent = err.message;
        }
      };
      return;
    }
    status.textContent = "Checking your last scan…";
    try {
      if (Date.now() - lastPull > 15000) await pull(code);
      status.textContent = "";
    } catch (e) {
      status.textContent = "Unable to refresh. " + e.message;
    }
    if (!box.isConnected) return;
    const actions = document.createElement("div");
    actions.innerHTML = "<button>Refresh</button> <button>Unpair</button>";
    actions.firstChild.onclick = () => {
      lastPull = 0;
      pc();
    };
    actions.lastChild.onclick = async () => {
      await store.set(pairKey, "");
      inventory = null;
      pendingInstall = null;
      installed.clear();
      lastPull = 0;
      pc();
    };
    panel.append(actions);
    if (!inventory) return;
    const { games, cores, updated, missing, skipped } = inventory;
    const systems = [...new Set(games.map((g) => g[0]))].sort();
    panel.insertAdjacentHTML(
      "beforeend",
      `<h3>${fmt(games.length)} games · ${cores.length} cores</h3><p>Last sync · ${esc(new Date(updated).toLocaleString())}</p><p>${Number(missing)} missing files · ${Number(skipped)} unreadable playlists</p><details><summary>Installed cores</summary>${cores.map(esc).join(" · ")}</details><input type="search" placeholder="Search installed games or cores" aria-label="Search installed games"><select aria-label="Installed systems"><option value="">All systems</option>${systems.map((s) => "<option>" + esc(s) + "</option>").join("")}</select>`,
    );
    const field = panel.querySelector("input"),
      select = panel.querySelector("select");
    renderInstaller(panel, code);
    const matches=new Map();
    let catalog=[];
    const overrideKey=([s,t])=>"wl-match:"+JSON.stringify([s,t]);
    function override(row){
      try{
        const saved=JSON.parse(localStorage.getItem(overrideKey(row)));
        if(saved&&byId(saved[0])&&Number.isInteger(saved[1])&&saved[1]>=0&&saved[1]<byId(saved[0]).count)return saved;
      }catch{}
    }
    function choose(row){
      const dlg=document.createElement("dialog");
      dlg.className="retro-dialog";
      dlg.innerHTML=`<button class="retro-back">Close</button><h2>Match artwork</h2><p>${esc(row[1])} · ${esc(row[0])}</p><input type="search" aria-label="Catalog title" placeholder="Search catalog"><select aria-label="Console"><option value="">All systems</option>${all.map(s=>`<option value="${s.id}">${esc(label(s))}</option>`).join("")}</select><button class="clear-match">Use automatic match</button><div class="match-choices"></div>`;
      document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.querySelector("button").onclick=()=>dlg.close();
      const field=dlg.querySelector("input"),filter=dlg.querySelector("select"),choices=dlg.querySelector(".match-choices");
      field.value=titleKey(row[1]);filter.value=row[4]||"";
      const saveMatch=hit=>{
        try{if(hit)localStorage.setItem(overrideKey(row),JSON.stringify(hit));else localStorage.removeItem(overrideKey(row));}
        catch{choices.textContent="Device storage unavailable.";return}
        dlg.close();paint();
      };
      dlg.querySelector(".clear-match").onclick=()=>saveMatch(null);
      function lookupTitle(){
        choices.replaceChildren();
        const term=titleKey(field.value);
        if(!term)return;
        for(const [title,id,i] of catalog){
          if((filter.value&&id!==+filter.value)||!titleKey(title).includes(term))continue;
          const b=document.createElement("button");b.textContent=title+" · "+label(byId(id));b.onclick=()=>saveMatch([id,i]);choices.append(b);
          if(choices.childElementCount===12)break;
        }
        if(!choices.childElementCount)choices.textContent="Try a shorter name or another system.";
      }
      field.oninput=filter.onchange=lookupTitle;dlg.showModal();lookupTitle();field.focus();field.select();
    }
    list.addEventListener("click",e=>{
      const b=e.target.closest("[data-pick-art]");
      if(b)choose(games[+b.dataset.pickArt]);
    });
    rows("search").then(index=>{
      if(!panel.isConnected)return;
      catalog=index;
      for(const [title,id,i] of index){
        const key=id+":"+titleKey(title);
        matches.set(key,matches.has(key)?null:[id,i]);
      }
      paint();
    }).catch(()=>{});
    let count = 60;
    function paint() {
      const found = games.filter(
        ([s, t, c]) =>
          (!select.value || select.value === s) &&
          clean(t + " " + c).includes(clean(field.value)),
      );
      list.innerHTML =
        found
          .slice(0, count)
          .map(
            row => {
              const [s,t,c,flag,id]=row;
              const hit=override(row)||matches.get(id+":"+titleKey(t));
              const detail=flag==="file"?"File only":c?c+(cores.some(k=>clean(k)===clean(c))?"":" · Core missing"):"Auto core";
              const card=hit?item(t,s+" · "+detail,`data-source="${hit[0]}" data-game="${hit[1]}"`,placeholder(t)):`<div class="retro-line">${placeholder(t)}<div><strong>${esc(t)}</strong><small>${esc(s)} · ${esc(detail)}</small></div></div>`;
              return `<div class="installed-entry">${card}${catalog.length?`<button data-pick-art="${games.indexOf(row)}" aria-label="Match artwork for ${esc(t)}">${hit?"Edit":"Match"}</button>`:""}</div>`},
          )
          .join("") || "<p>No matching games</p>";
      loadArt(list);
      if (found.length > count) {
        const more = document.createElement("button");
        more.textContent = "Show more";
        more.onclick = () => {
          count += 60;
          paint();
        };
        list.append(more);
      }
    }
    field.oninput = select.onchange = () => {
      count = 60;
      paint();
    };
    paint();
  }
  async function open() {
    if (!all.length) {
      root().innerHTML = "<p>Opening the archive…</p>";
      try {
        all = await systems();
      } catch (e) {
        root().innerHTML =
          esc(e.message) + ' <button data-action="retry">Retry</button>';
        return;
      }
    }
    layout();
    if (mode === "browse" && Date.now() - lastPull > 60000) {
      const code = await store.get(pairKey);
      if (code)
        pull(code)
          .then(() => render())
          .catch(() => {});
    }
  }
  function layout() {
    revision++;
    root().innerHTML = `<div class="retro-tabs"><button data-action="browse" aria-pressed="${mode === "browse"}">Games</button><button data-action="progress" aria-pressed="${mode === "progress"}">RetroAchievements</button><button data-action="installed" aria-pressed="${mode === "installed"}">Installed</button></div>
 <div id="retro-content"></div>`;
    if (mode === "installed") {
      pc();
      return;
    }
    if (mode === "progress") {
      account();
      return;
    }
    const count = all.reduce((n, s) => n + s.count, 0);
    $("retro-content").innerHTML =
      (selected
        ? `<button class="retro-back" data-action="back">‹ All systems</button><h2>${esc(label(selected))}</h2>`
        : `<div class="arcade"><div><small>WEB LIBRARY &nbsp; / &nbsp; ARCHIVE</small><h2>Retro</h2><span>${fmt(count)} games · ${all.length} systems</span></div>${$("gamepad-art").innerHTML.replace(/(id="|#)(shellpath|stick|shell|keys)/g,"$1retro-$2")}</div>`) +
      `<input id="retro-search" type="search" aria-label="Search retro games" placeholder="${selected ? "Search this system" : "Search all games or systems"}" value="${esc(query)}">
 <div id="retro-tools"></div><div id="retro-results"></div>
 <details class="fold"><summary>About the archive</summary><p>Hardware released before 2010, including later releases for those systems, and a Wii U starter catalog. Regional titles, compilations and some non-game releases may appear separately. Coverage and metadata vary.</p>
 <p>Catalog adapted from ${link("https://github.com/libretro/libretro-database", "Libretro Database")} under ${link("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}. Box art via Libretro Thumbnails and ${link("https://www.gametdb.com/WiiU/", "GameTDB")} (Wii U). Game descriptions via ${link("https://rawg.io/", "RAWG")} when matched.</p></details>`;
    $("retro-search").oninput = (e) => {
      query = e.target.value;
      limit = 40;
      render();
    };
    optionsPanel();
    render();
  }
  const SORTS = [
    ["relevance", "Best match"], ["title", "Title: A to Z"], ["title-desc", "Title: Z to A"],
    ["new", "Newest releases"], ["old", "Oldest releases"], ["players-desc", "Most players"],
    ["players-asc", "Fewest players"], ["downloads", "Most download versions"],
  ];
  const TYPES = [
    ["all", "Any version"], ["edition", "Standard edition"], ["translation", "Translation or undub"],
    ["hack", "Hack or mod"], ["revision", "Revision"], ["prototype", "Prototype or demo"], ["dlc", "Includes DLC"],
    ["multi-disc", "Multi-disc"], ["format-chd", "Format: CHD"], ["format-iso", "Format: ISO"],
    ["format-wua", "Format: WUA"], ["format-zip", "Format: ZIP"], ["format-7z", "Format: 7Z"],
    ["format-rom", "Format: cartridge ROM"],
  ];
  const PLAYER_OPTIONS = [["", "Any player count"], ["1", "1 player"], ["2", "Up to 2 players"],
    ["3-4", "Up to 3 or 4 players"], ["5+", "Up to 5 or more players"], ["unknown", "Not listed"]];
  const ERAS = [["", "Any year"], ["pre1980", "Before 1980"], ["1980", "1980s"], ["1990", "1990s"],
    ["2000", "2000s"], ["2010", "2010s"], ["2020", "2020 or newer"], ["unknown", "Not listed"]];
  const availableNeeded = () => downloadableOnly || versionType !== "all" || multipleVersions || sort === "downloads";
  const filterCount = () => Number(downloadableOnly) + Number(versionType !== "all") + Number(multipleVersions) +
    Number(Boolean(playersFilter)) + Number(Boolean(regionFilter)) + Number(Boolean(genre)) +
    Number(Boolean(eraFilter)) + Number(onlyInstalled);
  const listTitles = (q) => selected || browseAll || q || filterCount() || sort !== "relevance";
  const facets = (value) => typeof value === "string" ? value.split(/\s+\/\s+|,\s*/).map(v => v.trim()).filter(Boolean) : [];
  const asNumber = (v) => Number.isFinite(+v) && +v > 0 ? +v : 0;
  const playerMatches = (v, target) => {
    const n = asNumber(v);
    if (!target) return true;
    if (target === "unknown") return !n;
    if (target === "3-4") return n >= 3 && n <= 4;
    if (target === "5+") return n >= 5;
    return n === +target;
  };
  const yearMatches = (v, target) => {
    const n = asNumber(v);
    if (!target) return true;
    if (target === "unknown") return !n;
    if (target === "pre1980") return n > 0 && n < 1980;
    if (target === "2020") return n >= 2020;
    return n >= +target && n < +target + 10;
  };
  function optionField(id, label, choices, value) {
    return `<label class="retro-option" for="${id}"><span>${label}</span><select id="${id}">${choices.map(([v,t]) =>
      `<option value="${esc(v)}" ${value===v?"selected":""}>${esc(t)}</option>`).join("")}</select></label>`;
  }
  function toggleField(id, label, checked) {
    return `<label class="retro-toggle" for="${id}"><input id="${id}" type="checkbox" ${checked?"checked":""}> ${label}</label>`;
  }
  function updateFilterLabel() {
    const n = filterCount();
    $("retro-filter-count").textContent = n ? ` (${n})` : "";
    $("retro-reset-filters").hidden = !n && sort === "relevance" && !browseAll;
  }
  function clearFilters() {
    genre = regionFilter = playersFilter = eraFilter = "";
    downloadableOnly = multipleVersions = onlyInstalled = browseAll = false;
    versionType = "all"; sort = "relevance"; limit = 40;
    layout();
  }
  function optionsPanel() {
    $("retro-tools").innerHTML =
      `<div class="retro-order">${!selected ? optionField("retro-group", "Systems", [["","All systems"],...[...new Set(all.map(s=>s.group))].map(g=>[g,g])],group) : ""}
      ${optionField("retro-sort", "Sort", SORTS, sort)}</div>
      <div class="retro-download-quick">${toggleField("retro-downloadable","Downloadable only",downloadableOnly)}</div>
      <details class="retro-options" id="retro-filter-panel" ${toolsOpen?"open":""}>
        <summary>Filters<span id="retro-filter-count"></span></summary>
        <div class="retro-options-grid">
        ${optionField("retro-version-type","Download version",TYPES,versionType)}
        ${optionField("retro-players","Max players",PLAYER_OPTIONS,playersFilter)}
        ${optionField("retro-genre","Genre",[["","All genres"]],genre)}
        ${optionField("retro-region","Region",[["","All regions"]],regionFilter)}
        ${optionField("retro-era","Release",ERAS,eraFilter)}
        </div>
        <div class="retro-toggles">
        ${toggleField("retro-multiple-versions","Multiple download versions",multipleVersions)}
        ${toggleField("retro-installed-only","Installed on PC",onlyInstalled)}
        </div>
      </details>
      <div class="retro-view-controls">
        ${selected ? "" : '<button type="button" class="retro-plain" data-action="browse-all">' + (browseAll ? "Browse systems" : "Browse all games") + "</button>"}
        <button type="button" class="retro-plain" id="retro-reset-filters" data-action="reset-filters">Reset filters</button>
      </div>`;
    const tool = $("retro-tools");
    $("retro-filter-panel").ontoggle = (e) => {
      toolsOpen = e.target.open;
      if(toolsOpen) updateCatalogFacets();
    };
    const get = {
      "retro-group": [() => group, v => { group = v; }],
      "retro-sort": [() => sort, v => { sort = v; }],
      "retro-version-type": [() => versionType, v => { versionType = v; }],
      "retro-players": [() => playersFilter, v => { playersFilter = v; }],
      "retro-genre": [() => genre, v => { genre = v; }],
      "retro-region": [() => regionFilter, v => { regionFilter = v; }],
      "retro-era": [() => eraFilter, v => { eraFilter = v; }],
      "retro-downloadable": [() => downloadableOnly, v => { downloadableOnly = v; }],
      "retro-multiple-versions": [() => multipleVersions, v => { multipleVersions = v; }],
      "retro-installed-only": [() => onlyInstalled, v => { onlyInstalled = v; }]
    };
    tool.onchange = (event) => {
      const el = event.target, flag = el.type === "checkbox", handler = get[el.id];
      if (!handler) return;
      const [previous, assign] = handler, old = previous(), next = flag ? el.checked : el.value;
      assign(next);
      if (availableNeeded() && !window.PCDownloads?.paired()) {
        assign(old);
        if (flag) el.checked = old; else el.value = old;
        if (window.PCDownloads?.pair) window.PCDownloads.pair(() => { assign(next); limit = 40; layout(); });
        return;
      }
      if(el.id==="retro-group") facetScope = "";
      limit = 40; updateFilterLabel(); render();
    };
    facetScope = "";
    updateFilterLabel();
  }
  function setFacetFields(scope, data, genreIndex, regionIndex) {
    if (facetScope === scope) return;
    facetScope = scope;
    for (const [id, index, selectedValue, prompt] of [
      ["retro-genre", genreIndex, genre, "All genres"], ["retro-region", regionIndex, regionFilter, "All regions"]
    ]) {
      const field = $(id);
      if (!field) continue;
      const values = new Set();
      for (const r of data) for (const v of facets(r[index])) values.add(v);
      if (selectedValue && selectedValue !== "~unknown") values.add(selectedValue);
      const sorted = [...values].sort((a,b)=>a.localeCompare(b));
      field.innerHTML = `<option value="">${prompt}</option>` +
        sorted.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("") +
        '<option value="~unknown">Not listed</option>';
      field.value = selectedValue;
    }
  }
  const matchesFacet = (v, selectedValue) => !selectedValue || (selectedValue === "~unknown" ? !facets(v).length : facets(v).includes(selectedValue));
  function compareTitles(a, b, q) {
    const cmp = a.name.localeCompare(b.name) || a.id - b.id || a.i - b.i;
    const knownAsc = (field) => (asNumber(a[field]) || Infinity) - (asNumber(b[field]) || Infinity);
    const knownDesc = (field) => asNumber(b[field]) - asNumber(a[field]);
    const rank = (m) => m.normalized === q ? 0 : m.normalized.startsWith(q) ? 1 : 2;
    switch(sort) {
      case "title-desc": return -cmp;
      case "new": return knownDesc("year") || cmp;
      case "old": return knownAsc("year") || cmp;
      case "players-desc": return knownDesc("players") || cmp;
      case "players-asc": return knownAsc("players") || cmp;
      case "downloads": return b.n-a.n || cmp;
      case "relevance": return q ? rank(a)-rank(b) || a.name.length-b.name.length || cmp : cmp;
      default: return cmp;
    }
  }
  function asGame(s, row) {
    const [
      name,
      original,
      year,
      genre,
      developer,
      publisher,
      players,
      esrb,
      region,
      src,
      coverCode,
    ] = row;
    // Deterministic numeric shelf IDs, separate from RAWG and starter IDs.
    let hash = 2166136261;
    for (const ch of name) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
    const id = -(s.id * 4294967296 + (hash >>> 0));
    const repo = s.sources[src].replaceAll(" ", "_");
    const file = encodeURIComponent(original.replace(/[&*/:`<>?\\|"]/g, "_"));
    const image = row[11] ? "https://raw.githubusercontent.com/libretro-thumbnails/"+encodeURIComponent(Object.values(s.sources)[0].replaceAll(" ","_"))+"/HEAD/"+row[11].split("/").map(encodeURIComponent).join("/") : s.id === 200
      ? (typeof coverCode === "string" && /^(US|EN|AU|JA)\/[A-Z0-9]{4,6}$/.test(coverCode)
        ? "https://art.gametdb.com/wiiu/cover3D/" + coverCode + ".png" : null)
      :
      "https://raw.githubusercontent.com/libretro-thumbnails/" +
      encodeURIComponent(repo) +
      "/master/Named_Boxarts/" +
      file +
      ".png";
    return {
      id,
      name,
      year,
      retro: s.id,
      credits: [developer || "", publisher || "", region || ""],
      image,
      players,
      esrb,
      genres: genre ? genre.split(" / ") : [],
      tags: [
        ...(players > 1
          ? ["multiplayer"]
          : players === 1
            ? ["singleplayer"]
            : []),
        genre || "",
      ],
      platforms: [label(s)],
      rating: 0,
    };
  }
  const placeholder=t=>`<span class="retro-cover">${esc(initials(t))}</span>`;
  const visibleArt=typeof IntersectionObserver==="undefined"?null:new IntersectionObserver(entries=>{
    for(const {target:b,isIntersecting} of entries){
      if(!isIntersecting)continue;
      visibleArt.unobserve(b);
      resolveGame(b.dataset.source+":"+b.dataset.game).then(g=>{
        if(g&&b.isConnected&&!coverBlocked(g))b.querySelector(".retro-cover")?.insertAdjacentHTML("beforeend",gameImage(g,true));
      }).catch(()=>{});
    }
  });
  function loadArt(parent){
    if(!visibleArt)return;
    visibleArt.disconnect();
    for(const b of parent.querySelectorAll("button[data-game]"))visibleArt.observe(b);
  }
  function item(title, sub, attr, extra = "") {
    return `<button class="retro-line" ${attr}>${extra}<span><strong>${esc(title)}</strong><small>${esc(sub)}</small></span><span aria-hidden="true">›</span></button>`;
  }
  async function render() {
    if (mode !== "browse" || !$("retro-results")) return;
    const token = ++revision, box = $("retro-results"), q = clean(query);
    const scope = selected, currentGroup = group;
    const pool = all.filter((s) => !currentGroup || currentGroup === s.group);
    const ids = new Set(pool.map((s) => s.id));
    const showTitles = listTitles(q);
    try {
      const byDownload = availableNeeded();
      const filteredByDownload = downloadableOnly || versionType !== "all" || multipleVersions;
      let consolesHtml = "";
      if (!scope && !filterCount() && !browseAll && sort === "relevance") {
        consolesHtml = pool.filter(s => clean(s.name+s.group+Object.values(s.sources).join("")).includes(q))
          .map(s => item(label(s), s.group + " · " + fmt(s.count) + " entries", `data-system="${s.id}"`,`<span class="platform-icon" aria-hidden="true">${esc(({87:"NES",92:"SNES",83:"N64",81:"GC",99:"CD-i",129:"PS2",135:"PS",96:"Wii",78:"GBA",85:"DS",200:"Wii U"})[s.id]||initials(label(s)))}</span>`)).join("");
      }
      if (!showTitles) {
        box.innerHTML = consolesHtml ? `<div class="platforms">${consolesHtml}</div>` : "<p>No systems match this filter.</p>";
        if (toolsOpen) updateCatalogFacets(token);
        return;
      }
      const dataPromise = rows(scope ? scope.id : "search");
      const readyPromise = byDownload
        ? window.PCDownloads?.availability(versionType,selected?.id)
        : null;
      if (byDownload) box.innerHTML = '<p role="status">Checking available downloads on your PC…</p>';
      const [data, ready] = await Promise.all([dataPromise, readyPromise]);
      if (token !== revision) return;
      if (byDownload && (!ready || typeof ready !== "object")) throw Error("Connect your PC to view available downloads.");
      const count = (s,i) => Number(ready?.[s+":"+i] || 0);
      if (scope) setFacetFields("s:"+scope.id,data,3,8);
      else setFacetFields("g:"+currentGroup,currentGroup ? data.filter(r=>ids.has(r[1])) : data,4,6);
      const matches = [];
      if (!scope && (!searchable || searchable.entries !== data))
        searchable = {entries:data, names:data.map(([name])=>clean(name))};
      for (let index=0; index<data.length; index++) {
        const r=data[index], name=r[0], id=scope ? scope.id : r[1], i=scope ? index : r[2];
        if (!scope && !ids.has(id)) continue;
        const normalized = scope ? clean(name) : searchable.names[index];
        if (q && !normalized.includes(q)) continue;
        const n=count(id,i);
        if (filteredByDownload && n < (multipleVersions ? 2 : 1)) continue;
        const rowGenre=r[scope?3:4], region=r[scope?8:6], year=r[scope?2:3], players=r[scope?6:5];
        if (!matchesFacet(rowGenre,genre) || !matchesFacet(region,regionFilter) ||
            !yearMatches(year,eraFilter) || !playerMatches(players,playersFilter) ||
            (onlyInstalled && !has(id,name))) continue;
        matches.push({name,id,i,normalized,n,year,players,rowGenre,region,detail:scope?r:null});
      }
      matches.sort((a,b)=>compareTitles(a,b,q));
      let html=consolesHtml;
      if(matches.length)html+=`<h3>${fmt(matches.length)} ${filteredByDownload?"downloadable games":"games"}</h3>`+
        matches.slice(0,limit).map(m=>{
          const system=scope || byId(m.id);
          if (!system) return "";
          const meta = [m.year,facets(m.rowGenre)[0],asNumber(m.players)===1?"1 player":asNumber(m.players)?`Up to ${m.players} player${+m.players===1?"":"s"}`:"",m.n?`${m.n} download version${m.n===1?"":"s"}`:""].filter(Boolean);
          if (!scope) meta.unshift(label(system));
          if (!meta.length) meta.push(m.region || label(system));
          if (has(m.id,m.name)) meta.unshift("Installed");
          let extra=placeholder(m.name);
          if (scope && m.detail) {
            const g=asGame(system,m.detail);
            extra=`<span class="retro-cover">${esc(initials(g.name))}${coverBlocked(g) ? "" : gameImage(g,true)}</span>`;
          }
          return item(m.name,meta.join(" · "),`data-game="${m.i}" data-source="${m.id}"`,extra);
        }).join("");
      else html+='<p>No games match these options.</p>';
      if(matches.length>limit)html+='<button class="retro-more" data-action="more">Show more</button>';
      box.innerHTML=html;
      if(!scope)loadArt(box);
    } catch (e) {
      if (token===revision) box.innerHTML=`<p>${esc(e.message)}</p><button data-action="retry">Try again</button>`;
    }
  }
  async function updateCatalogFacets(token=revision) {
    if (mode!=="browse" || !$("retro-filter-panel")) return;
    const scope=selected, selectedGroup=group;
    try {
      const data=await rows(scope?scope.id:"search");
      if(token!==revision) return;
      const ids=new Set(all.filter(s=>!selectedGroup || s.group===selectedGroup).map(s=>s.id));
      if(scope)setFacetFields("s:"+scope.id,data,3,8);
      else setFacetFields("g:"+selectedGroup,selectedGroup?data.filter(r=>ids.has(r[1])):data,4,6);
    } catch { /* The normal results loader handles fetch failures. */ }
  }
  async function resolveGame(previewKey) {
    const match = /^(\d{1,6}):(\d{1,7})$/.exec(String(previewKey));
    if(!match) return null;
    if(!all.length) all = await systems();
    const id=+match[1], index=+match[2], system=byId(id);
    if(!system || index>=system.count) return null;
    const row=(await rows(id))[index];
    if(!row) return null;
    return {...asGame(system,row), previewKey:`${id}:${index}`};
  }
  function showGame(game) {
    state.detailGame=game;
    renderDetail();
    $("detailbody").scrollTop=0;
    showSheet("detailsheet");
    return game;
  }
  async function openGame(previewKey) {
    const game=await resolveGame(previewKey);
    if(!game) return null;
    if(state.view!=="retro") { mode="browse"; setView("retro"); }
    return showGame(game);
  }
  let seenAt = 0;
  const visitKey = name=>"wl-ra-last-visit:"+name.toLowerCase();
  async function account() {
    const box = $("retro-content");
    box.innerHTML = "<p>Checking connection…</p>";
    try {
      user = (await request("status")).user;
      if (user) {
        await refresh(box);
        return;
      }
      connect(box);
    } catch (e) {
      box.innerHTML =
        esc(e.message) + ' <button data-action="progress">Retry</button>';
    }
  }
  function connect(box) {
    box.innerHTML = `${trophy("Trophy room","Track your unlocks and find your next goal.")}<h3>Link your account</h3><p>Use the RetroAchievements account you play with in RetroArch.</p>
 <form id="retro-form" autocomplete="off">
 <label>Username<input id="ra-user" autocapitalize="none" spellcheck="false" required maxlength="64"></label>
 <label>Web API key<input type="password" id="ra-key" autocomplete="off" required maxlength="128"></label>
 <p>${link("https://retroachievements.org/controlpanel.php", "Get your Web API key")} under Keys. Don’t enter your password.</p>
 <label><input id="ra-save" type="checkbox"> Remember for 30 days on this device</label>
 <p>Your key goes through Web Library to RetroAchievements. A secure cookie keeps it for this session or 30 days if selected.</p>
 <button class="retro-primary">Connect</button><p role="status"></p></form>`;
    const form = box.querySelector("form");
    form.onsubmit = async (e) => {
      e.preventDefault();
      const button = form.querySelector("button"),
        status = form.querySelector("[role=status]");
      button.disabled = true;
      status.textContent = "Connecting…";
      try {
        const result = await request("connect", {
          user: $("ra-user").value.trim(),
          key: $("ra-key").value.trim(),
          remember: $("ra-save").checked,
        });
        form.reset();
        showProgress(box, result);
      } catch (e) {
        status.textContent = e.message;
        button.disabled = false;
      }
    };
  }
  async function refresh(box, more = false) {
    if(box.dataset.refreshing)return;
    box.dataset.refreshing="1";
    const button = box.querySelector(
      '[data-action="' + (more ? "next" : "refresh") + '"]',
    );
    if (button) button.disabled = true;
    const disconnect = box.querySelector('[data-action="disconnect"]');
    if(disconnect)disconnect.disabled=true;
    try {
      showProgress(
        box,
        await request("progress", { offset: more ? progress.length : 0 }),
        more,
      );
    } catch (e) {
      box.innerHTML = `<p>${esc(e.message)}</p><button data-action="progress">Retry</button> <button data-action="disconnect">Disconnect</button>`;
    } finally { delete box.dataset.refreshing; }
  }
  function trophy(title, sub, stats=""){
    return `<div class="ra-banner"><div class="ra-intro"><b>RetroAchievements</b><h2>${esc(title)}</h2><div>${sub}</div></div>
    <svg viewBox="0 0 160 150" class="ra-cup" aria-hidden="true">
      <defs><linearGradient id="cup" x2="1" y2=".4"><stop stop-color="#fffac2"/><stop offset=".38" stop-color="#ffcf57"/><stop offset=".74" stop-color="#ef8b27"/><stop offset="1" stop-color="#ffe887"/></linearGradient></defs>
      <g fill="none" stroke="#b9ffdb" opacity=".25"><circle cx="80" cy="74" r="60"/><circle cx="80" cy="74" r="67" stroke-dasharray="1 6" stroke-width="3"/></g>
      <g transform="rotate(9 80 75)">
      <path d="M51 39H24Q25 77 61 77M109 39H136Q135 77 99 77" fill="none" stroke="url(#cup)" stroke-width="8"/>
      <path fill="url(#cup)" d="M73 86H87Q85 110 102 111V118H58V111Q75 110 73 86M43 28H117Q114 93 80 96Q46 93 43 28"/>
      <path fill="#fff3af" d="M39 25H121V33H39ZM51 37H61L64 69L56 60Z"/>
      <path fill="#b1581d" d="M80 42L86 54L100 56L90 66L92 79L80 73L68 79L70 66L60 56L74 54Z"/>
      <path fill="#ffefa0" d="M80 46L85 56L96 57L88 65L90 75L80 70L70 75L72 65L64 57L75 56Z"/>
      <path fill="#203346" stroke="#689491" stroke-width="2" d="M52 117H108L112 131H48Z"/><path fill="#ffce64" d="M65 120H95V127H65Z"/></g>
      <path fill="#fffbd5" d="M32 4l3 10 10 3-10 3-3 10-3-10-10-3 10-3zm96 79 3 9 9 3-9 3-3 9-3-9-9-3 9-3zM20 75l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>
    </svg>${stats}</div>`;
  }
  function raIcon(path,title){
    const ok=/^\/(?:Images|Badge)\/\d+\.png$/.test(path);
    return `<span class="ra-icon" aria-hidden="true">${esc(initials(title))}${ok?`<img loading="lazy" referrerpolicy="no-referrer" src="https://media.retroachievements.org${path}" alt="" onerror="this.remove()">`:""}</span>`;
  }
  const pct=g=>g.count?Math.floor(100*g.won/g.count):0;
  const remaining=g=>g.count-g.won;
  const finished=g=>g.count>0&&remaining(g)===0;
  function showProgress(box, data, more = false) {
    if (!box.isConnected) return;
    user = data.user;
    if(!box.dataset.visited){
      seenAt=0;
      try { seenAt=Number(localStorage.getItem(visitKey(user)))||0; } catch {}
      box.dataset.visited="true";
    }
    try { localStorage.setItem(visitKey(user),String(Date.now())); } catch {}
    total = Number(data.total);
    progress = [...new Map((more ? progress.concat(data.results) : data.results).map(g=>[g.id,g])).values()];
    const filter = box.querySelector("#ra-filter")?.value || "";
    let tab=box.querySelector(".ra-tabs [aria-pressed=true]")?.dataset.sort||"Recent";
    const sum=key=>progress.reduce((n,g)=>n+Number(g[key]||0),0);
    const ordered=progress.slice().sort((a,b)=>(Date.parse(b.recent)||0)-(Date.parse(a.recent)||0));
    const close=ordered.filter(g=>remaining(g)>0&&g.won>0).sort((a,b)=>remaining(a)-remaining(b)||pct(b)-pct(a));
    const focus=close[0];
    const pages=progress.length<total;
    const week=ordered.filter(g=>Date.now()-Date.parse(g.recent)<7*86400000&&Date.parse(g.recent)<=Date.now()).length;
    const milestone=[10,25,50,100,250,500,1000].find(n=>n>sum("won"))||Math.floor(sum("won")/500)*500+500;
    const next=ordered.find(g=>remaining(g)>0&&!(Date.now()-Date.parse(g.recent)<7*86400000));
    const stats=`<div class="ra-stats">${[[sum("won"),"Earned"],[sum("hardcore"),"Hardcore"],[progress.filter(finished).length,"Complete"]].map(([value,label])=>`<span><strong>${fmt(value)}</strong>${label}</span>`).join("")}</div>`;
    box.innerHTML = `<div class="ra-hub">
      ${trophy(user,pages?`Showing ${progress.length} of ${fmt(total)} games`:`${fmt(total)} games tracked`,stats)}
      <div class="ra-actions"><button data-action="refresh">↻ Refresh</button><details><summary>Account</summary><div>${link("https://retroachievements.org/user/" + encodeURIComponent(user), "View profile")}<button data-action="disconnect">Disconnect</button></div></details></div>
      ${focus?`<button class="ra-goal" data-set="${focus.id}" data-locked="1"><span class="ra-ring" style="--score:${pct(focus)}%"><b>${pct(focus)}%</b></span><span><em>Closest to completion</em><strong>${esc(focus.name)}</strong><span>${remaining(focus)} left · View locked achievements</span></span><span aria-hidden="true">›</span></button>`:""}
      <div class="ra-week"><b>${week>=3?"★ Challenge complete":"7-day challenge"}</b><strong>Unlock achievements in 3 games</strong>
      <progress aria-label="Games with unlocks in the last seven days" max="3" value="${Math.min(week,3)}"></progress>
      <small>${week} games in the last 7 days · ${fmt(milestone-sum("won"))} more unlocks to reach ${fmt(milestone)}${pages?" · Loaded games only":""}</small>
      ${next&&week<3?`<button data-set="${next.id}" data-locked="1">Try ${esc(next.name)} ›</button>`:""}</div>
      ${progress.length?`<h3>Your games</h3><input type="search" id="ra-filter" placeholder="Search ${pages?"loaded ":""}games or consoles" value="${esc(filter)}" aria-label="Search loaded games">
      <div class="ra-tabs">${["Recent","Closest","Complete","Hardcore"].map(t=>`<button data-sort="${t}">${t}</button>`).join("")}</div>`:""}
      <div id="ra-list"></div>${pages?'<button class="retro-more" data-action="next">Load more games</button>':""}</div>`;
    const field=box.querySelector("#ra-filter");
    const tabs=box.querySelectorAll("[data-sort]");
    const paint=()=>{
      for(const b of tabs)b.setAttribute("aria-pressed",String(tab===b.dataset.sort));
      const pool=tab==="Closest"?close:tab==="Complete"?ordered.filter(finished):tab==="Hardcore"?ordered.filter(g=>g.hardcore>0):ordered;
      const found=pool.filter(g=>clean(g.name+" "+g.system).includes(clean(field?.value||"")));
      $("ra-list").innerHTML=found.map(g=>{
        const date=Date.parse(g.recent);
        const last=Number.isFinite(date)?new Date(date).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"";
        return `<button class="ra-row" data-set="${g.id}">${raIcon(g.icon,g.name)}<span><strong>${seenAt&&date>seenAt?'<em class="ra-new">New</em>':""}${esc(g.name)}</strong><span>${esc(g.system)}${last&&tab==="Recent"?" · "+esc(last):""}</span>
          <span class="ra-track"><i style="width:${pct(g)}%"></i></span>
          <span>${g.won} / ${g.count} earned${g.hardcore?" · "+g.hardcore+" hardcore":""}</span></span><b>${finished(g)?"★ ":""}${pct(g)}%</b></button>`;
      }).join("")||`<p>${!progress.length?"Earn your first achievement in RetroArch, then tap Refresh.":field.value?"No matching games. Try a different title or console.":({Complete:"No completed sets here yet. Check Closest for your next goal.",Closest:"No unfinished sets with earned achievements here.",Hardcore:"No hardcore unlocks in these games."})[tab]||"No results."}</p>`;
    };
    if(field)field.oninput=paint;
    for(const b of tabs)b.onclick=()=>{tab=b.dataset.sort;paint()};
    paint();
  }
  const sets = new Map();
  async function setsFor(id) {
    const name = "weblib-ra-sets-v1",
      key = "/retro-sets/" + id;
    let store;
    try {
      store = await caches.open(name);
      const cached = await store.match(key);
      if (cached && Date.now() - Number(cached.headers.get("saved")) < 86400000)
        return await cached.json();
    } catch {}
    const data = await request("sets", { id });
    try {
      await store?.put(
        key,
        Response.json(data, { headers: { saved: String(Date.now()) } }),
      );
    } catch {}
    return data;
  }
  async function lookup(g, box) {
    box.textContent = "Looking up achievement sets…";
    try {
      const s = (await systems()).find((s) => s.id === g.retro);
      if (!s?.ra) {
        box.textContent = "No achievement system mapped for this platform.";
        return;
      }
      user = (await request("status")).user;
      if (!user) {
        box.innerHTML =
          '<button data-action="link">Connect RetroAchievements</button>';
        return;
      }
      if (!sets.has(s.ra))
        sets.set(
          s.ra,
          setsFor(s.ra).catch((e) => {
            sets.delete(s.ra);
            throw e;
          }),
        );
      const list = await sets.get(s.ra);
      let term = g.name.replace(/^(The|A|An) /i, "").split(" / ")[0];
      if (!list.some((x) => clean(x.title).includes(clean(term))))
        term = term.split(/ - |: /)[0];
      box.innerHTML = `<input type="search" aria-label="Find achievement set" value="${esc(term)}"><div></div>`;
      const field = box.querySelector("input");
      const paint = () => {
        const q = clean(field.value);
        const found = list
          .filter((x) => clean(x.title).includes(q))
          .sort((a, b) => a.title.length - b.title.length);
        box.querySelector("div").innerHTML =
          found
            .slice(0, 25)
            .map((x) =>
              item(
                x.title,
                x.count + " achievements",
                'data-set="' + x.id + '"',
              ),
            )
            .join("") ||
          "<p>No matching set. Try a shorter title. Some games have no achievements.</p>";
      };
      field.oninput = paint;
      paint();
    } catch (e) {
      box.innerHTML =
        esc(e.message) + ' <button data-action="lookup">Retry</button>';
    }
  }
  async function showSet(id,locked=false) {
    const dialog = document.createElement("dialog");
    dialog.className = "retro-dialog";
    dialog.innerHTML =
      '<button class="retro-back" autofocus>Close</button><div>Loading achievements…</div>';
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.querySelector("button").onclick = () => dialog.close();
    dialog.showModal();
    const body = dialog.querySelector("div");
    try {
      const game = await request("game", { id });
      const list = game.achievements.sort((a, b) => a.order - b.order),
        won = list.filter((a) => a.earned);
      const latest=won.slice().sort((a,b)=>String(b.earned).localeCompare(String(a.earned)))[0];
      body.innerHTML = `<div class="ra-game-head">${raIcon(game.icon,game.title)}<div>${esc(game.system)}<h2>${esc(game.title)}</h2></div></div>
 <div>${won.length} / ${list.length} earned · ${won.filter(a=>a.hardcore).length} hardcore</div>
 <progress aria-label="Achievements earned" value="${won.length}" max="${list.length || 1}"></progress>
 ${latest?`<div class="ra-latest">${raIcon(latest.badge,latest.name)}<span><em>Last unlocked · ${esc(latest.earned.slice(0,10))}</em><strong>${esc(latest.name)}</strong></span></div>`:""}
 <select aria-label="Filter achievements"><option>All achievements</option><option>Locked</option><option>Earned</option><option>Hardcore</option><option>Newest unlocks</option><option>Most points left</option></select><section></section>
 <p>${link("https://retroachievements.org/game/" + id, "Open on RetroAchievements")}</p>`;
      const filter = body.querySelector("select");
      if(locked)filter.selectedIndex=1;
      const paint = () =>{
        const i=filter.selectedIndex;
        const matches=list.filter(a=>[true,!a.earned,a.earned,a.hardcore,a.earned,!a.earned][i]);
        if(i===4)matches.sort((a,b)=>String(b.earned).localeCompare(String(a.earned)));
        if(i===5)matches.sort((a,b)=>b.points-a.points);
        body.querySelector("section").innerHTML=matches.map(a=>
          `<article class="ra-award ${a.earned?"earned":"locked"}">${raIcon(a.badge,a.name)}<div><strong>${esc(a.name)}</strong><p>${esc(a.description)}</p><small>${a.earned?(a.hardcore?"Hardcore":"Earned")+" · "+esc(a.earned.slice(0,10)):"Locked"}</small></div><b>${Number(a.points)} pts</b></article>`
        ).join("")||"<p>No achievements in this selection.</p>";
      };
      filter.onchange=paint;
      paint();
    } catch (e) {
      body.textContent = e.message;
    }
  }
  function metadata(g) {
    return (g.credits || [])
      .map((v, i) =>
        v ? ["Developer · ", "Publisher · ", "Region · "][i] + esc(v) : "",
      )
      .filter(Boolean)
      .join("<br>");
  }
  function links(g) {
    const q = encodeURIComponent(g.name);
    return (
      link("https://www.mobygames.com/search/?q=" + q, "MobyGames search") +
      " " +
      link(
        "https://en.wikipedia.org/wiki/Special:Search?search=" +
          q +
          "+video+game",
        "Wikipedia search",
      )
    );
  }
  const about = new Map();
  async function summary(g) {
    const url = catalogURL({ search: g.name, page_size: 12 });
    if (!url) return "";
    const data = await (await fetch(url)).json();
    const platforms = g.platforms[0].split(" / ").map(clean);
    const aliases = {
      81: "GameCube",
      87: "NES",
      92: "SNES",
      117: "Genesis",
      80: "Game Boy",
      78: "Game Boy Advance",
      79: "Game Boy Color",
      133: "PSP",
      135: "PlayStation",
      114: "Dreamcast",
      123: "SEGA Saturn",
      115: "Game Gear",
      116: "SEGA Master System",
      71: "TurboGrafx-16",
    };
    if (aliases[g.retro]) platforms.push(clean(aliases[g.retro]));
    const hit = data.results?.find(
      (x) =>
        clean(x.name) === clean(g.name) &&
        x.platforms?.some((p) => platforms.includes(clean(p.platform.name))),
    );
    if (!hit) return "";
    const info = await (await fetch(catalogURL({ game: hit.id }))).json();
    return info.description_raw || "";
  }
  function details(g) {
    const box = $("ra-game"),
      desc = $("descbody"),
      fold = $("descwrap");
    box.innerHTML =
      (has(g.retro, g.name) ? '<p class="installed">Installed on PC</p>' : "") +
      '<button data-action="lookup">Find achievement sets</button>';
    window.PCDownloads?.addGameLink(box, g);
    const fallback = [
      g.name,
      g.platforms[0],
      g.year,
      g.genres.join(" / "),
      ...(g.credits || []),
    ]
      .filter(Boolean)
      .join(" · ");
    desc.textContent = fallback;
    const load = async () => {
      if (!fold.open) return;
      if (!about.has(g.id))
        about.set(
          g.id,
          summary(g).catch(() => {
            about.delete(g.id);
            return "";
          }),
        );
      const text = await about.get(g.id);
      desc.textContent = text ? text + "\n\nSource · RAWG" : fallback;
    };
    fold.ontoggle = load;
    load();
  }
  function reset() {
    genre = regionFilter = "";
    query = "";
    limit = 40;
    layout();
    window.scrollTo(0, 0);
  }
  document.addEventListener("click", async (event) => {
    const b = event.target.closest("#view-retro button, #ra-game button");
    if (!b || (b.type === "submit" && b.form)) return;
    const d = b.dataset;
    try {
      if (d.system) {
        selected = byId(+d.system);
        reset();
        return;
      }
      if (d.game) {
        const game = await resolveGame(d.source+":"+d.game);
        if (!game || !b.isConnected || state.view !== "retro") return;
        showGame(game);
        return;
      }
      if (d.set) {
        showSet(+d.set,!!d.locked);
        return;
      }
      switch (d.action) {
        case "retry":
          open();
          break;
        case "browse-all":
          if (browseAll) { query = ""; clearFilters(); break; }
          browseAll = true;
          limit = 40;
          layout();
          break;
        case "reset-filters":
          clearFilters();
          break;
        case "back":
          selected = null;
          reset();
          break;
        case "installed":
          mode = "installed";
          layout();
          break;
        case "browse":
          mode = "browse";
          layout();
          break;
        case "more":
          limit += 40;
          render();
          break;
        case "link":
          closeSheets();
          mode = "progress";
          setView("retro");
          break;
        case "progress":
          mode = "progress";
          layout();
          break;
        case "refresh":
        case "next":
          await refresh($("retro-content"), d.action === "next");
          break;
        case "disconnect":
          if($("retro-content").dataset.refreshing)return;
          await request("disconnect");
          try {localStorage.removeItem(visitKey(user));}catch{}
          delete $("retro-content").dataset.visited;
          user = "";
          progress = [];
          connect($("retro-content"));
          break;
        case "lookup":
          lookup(state.detailGame, $("ra-game"));
          break;
      }
    } catch (e) {
      alert(e.message);
    }
  });
  return { open, resolveGame, openGame, metadata, links, details, repaint: render };
})();
