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
    sort = "title",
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
      s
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
    inventory = data;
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
            ([s, t, c]) =>
              `<div class="retro-line"><div><strong>${esc(t)}</strong><small>${esc(s)} · ${c ? esc(c) + (cores.some((k) => clean(k) === clean(c)) ? "" : " (missing)") : "Auto core"}</small></div></div>`,
          )
          .join("") || "<p>No matching games</p>";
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
        : `<div class="release-retro-title"><h2>Retro</h2><span>${fmt(count)} games across ${all.length} systems</span></div>`) +
      `<input id="retro-search" type="search" aria-label="Search retro games" placeholder="${selected ? "Search this system" : "Search all games or systems"}" value="${esc(query)}">
 <label for="retro-downloadable" class="wl-retro-filter"><input id="retro-downloadable" type="checkbox" ${downloadableOnly ? "checked" : ""}> Downloadable only</label>
 <div id="retro-tools"></div><div id="retro-results"></div>
 <details class="fold"><summary>About the archive</summary><p>Hardware released before 2010, including later releases for those systems, and a Wii U starter catalog. Regional titles, compilations and some non-game releases may appear separately. Coverage and metadata vary.</p>
 <p>Catalog adapted from ${link("https://github.com/libretro/libretro-database", "Libretro Database")} under ${link("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}. Box art via Libretro Thumbnails and ${link("https://www.gametdb.com/WiiU/", "GameTDB")} (Wii U). Game descriptions via ${link("https://rawg.io/", "RAWG")} when matched.</p></details>`;
    $("retro-downloadable").onchange = (e) => {
      if(e.target.checked&&!window.PCDownloads?.paired()){
        e.target.checked=false;
        window.PCDownloads?.pair(()=>{downloadableOnly=true;layout();});
        return;
      }
      downloadableOnly=e.target.checked;
      limit=40;render();
    };
    $("retro-search").oninput = (e) => {
      query = e.target.value;
      limit = 40;
      render();
    };
    if (!selected) {
      $("retro-tools").innerHTML =
        `<select aria-label="Filter systems" id="retro-group"><option value="">All systems</option>${[...new Set(all.map((s) => s.group))].map((g) => `<option ${group === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>`;
      $("retro-group").onchange = (e) => {
        group = e.target.value;
        limit = 40;
        render();
      };
    }
    render();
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
    const image = s.id === 200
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
  function item(title, sub, attr, extra = "") {
    return `<button class="retro-line" ${attr}>${extra}<span><strong>${esc(title)}</strong><small>${esc(sub)}</small></span><span aria-hidden="true">›</span></button>`;
  }
  async function render() {
    if (mode !== "browse" || !$("retro-results")) return;
    const token = ++revision,
      box = $("retro-results"),
      q = clean(query);
    let html = "",
      matches = [];
    try {
      if(downloadableOnly)box.innerHTML="<p>Checking downloads on your PC…</p>";
      const ready=downloadableOnly?await window.PCDownloads.availability():null;
      if(token!==revision)return;
      const available=(id,i)=>ready?.[id+":"+i]||0;
      const countLabel=(id,i)=>{const n=available(id,i);return n?" · "+n+(n===1?" download":" downloads"):"";};
      if (!selected) {
        const pool = all.filter((s) => !group || group === s.group);
        const consoles = pool.filter((s) =>
          clean(s.name + s.group + Object.values(s.sources).join("")).includes(
            q,
          ),
        );
        html = ready ? "" : consoles
          .map((s) =>
            item(
              label(s),
              s.group + " · " + fmt(s.count) + " entries",
              'data-system="' + s.id + '"',
            ),
          )
          .join("");
        if (!q && !ready) {
          box.innerHTML = html;
          return;
        }
        box.innerHTML = html + "<p>Searching titles…</p>";
        const entries = await rows("search");
        if (token !== revision) return;
        const ids = new Set(pool.map((s) => s.id));
        searchable ??= entries.map(([name]) => clean(name));
        matches = entries
          .filter(
            ([, id, i], index) => ids.has(id) && searchable[index].includes(q) && (!ready || available(id,i)),
          )
          .sort((a,b)=>q?a[0].length-b[0].length:a[0].localeCompare(b[0]));
        if (matches.length)
          html +=
            "<h3>" +
            fmt(matches.length) +
            (ready?" downloadable titles</h3>":" matching titles</h3>") +
            matches
              .slice(0, limit)
              .map(([name, id, i]) =>
                item(
                  name,
                  (has(id, name) ? "Installed · " : "") + label(byId(id)) + countLabel(id,i),
                  `data-game="${i}" data-source="${id}"`,
                ),
              )
              .join("");
      } else {
        const data = await rows(selected.id);
        if (token !== revision) return;
        if (!$("retro-genre")) {
          const genres = [
            ...new Set(data.flatMap((r) => r[3]?.split(" / ") || [])),
          ].sort();
          $("retro-tools").innerHTML =
            `<select aria-label="Genre" id="retro-genre"><option value="">All genres</option>${genres.map((g) => `<option>${esc(g)}</option>`).join("")}</select>
 <select aria-label="Sort games" id="retro-sort"><option value="title">Title A–Z</option><option value="new">Newest</option><option value="old">Oldest</option></select>`;
          $("retro-genre").value = genre;
          $("retro-sort").value = sort;
          $("retro-genre").disabled = !genres.length;
          $("retro-tools").onchange = () => {
            genre = $("retro-genre").value;
            sort = $("retro-sort").value;
            limit = 40;
            render();
          };
        }
        matches = data
          .map((r, i) => [r, i])
          .filter(
            ([r,i]) =>
              (!ready||available(selected.id,i)) &&
              (!genre || r[3]?.split(" / ").includes(genre)) &&
              (!q || clean(r[0]).includes(q)),
          );
        if (sort !== "title")
          matches.sort(([a], [b]) =>
            sort === "new"
              ? (b[2] || 0) - (a[2] || 0)
              : (a[2] || 9999) - (b[2] || 9999),
          );
        html =
          `<p>${fmt(matches.length)} entries</p>` +
          matches
            .slice(0, limit)
            .map(([r, i]) => {
              const g = asGame(selected, r);
              const meta = [g.year, g.genres[0], g.credits[0] || g.credits[1]]
                .filter(Boolean)
                .join(" · ");
              return item(
                g.name,
                (has(selected.id, g.name) ? "Installed · " : "") +
                  (meta || g.credits[2] || label(selected)) + countLabel(selected.id,i),
                `data-game="${i}" data-source="${selected.id}"`,
                `<span class="retro-cover">${esc(initials(g.name))}${coverBlocked(g) ? "" : gameImage(g, true)}</span>`,
              );
            })
            .join("");
      }
      box.innerHTML =
        (html || "<p>No matches. Try a shorter title or change systems.</p>") +
        (matches.length > limit
          ? '<button class="retro-more" data-action="more">Show more</button>'
          : "");
    } catch (e) {
      if (token === revision)
        box.innerHTML =
          esc(e.message) + ' <button data-action="retry">Retry</button>';
    }
  }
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
    box.innerHTML = `<h2>Link RetroAchievements</h2><p>Use the account you play with in RetroArch. Only unlocks synced to RetroAchievements will appear here.</p>
 <form id="retro-form" autocomplete="off">
 <label>Username<input id="ra-user" autocapitalize="none" spellcheck="false" required maxlength="64"></label>
 <label>Web API key<input type="password" id="ra-key" autocomplete="off" required maxlength="128"></label>
 <p>${link("https://retroachievements.org/controlpanel.php", "Find your key")} under Keys. Don’t enter your password.</p>
 <label><input id="ra-save" type="checkbox"> Remember for 30 days on this device</label>
 <p>Web Library sends your key to RetroAchievements through its server and keeps it in a secure browser cookie for this session unless you choose to remember it.</p>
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
    const button = box.querySelector(
      '[data-action="' + (more ? "next" : "refresh") + '"]',
    );
    if (button) button.disabled = true;
    try {
      showProgress(
        box,
        await request("progress", { offset: more ? progress.length : 0 }),
        more,
      );
    } catch (e) {
      box.innerHTML = `<p>${esc(e.message)}</p><button data-action="progress">Retry</button> <button data-action="disconnect">Disconnect</button>`;
    }
  }
  function showProgress(box, data, more = false) {
    if (!box.isConnected) return;
    user = data.user;
    total = data.total;
    progress = more ? progress.concat(data.results) : data.results;
    const filter = box.querySelector("#ra-filter")?.value || "";
    box.innerHTML = `<h2>${esc(user)}</h2><p>${fmt(total)} games tracked · ${link("https://retroachievements.org/user/" + encodeURIComponent(user), "View profile")}</p>
 <div class="retro-tabs"><button data-action="refresh">Refresh</button><button data-action="disconnect">Disconnect</button></div>
 <input type="search" id="ra-filter" placeholder="Search ${progress.length} loaded games" value="${esc(filter)}" aria-label="Search loaded games">
 <div id="ra-list"></div>${progress.length < total ? '<button class="retro-more" data-action="next">Load more games</button>' : ""}`;
    const paint = () => {
      const found = progress.filter((g) =>
        clean(g.name + " " + g.system).includes(clean($("ra-filter").value)),
      );
      $("ra-list").innerHTML =
        found
          .map((g) =>
            item(
              g.name,
              `${g.system} · ${g.won}/${g.count} earned · ${g.hardcore} hardcore`,
              'data-set="' + g.id + '"',
              `<progress aria-label="Unlocked" max="${Number(g.count) || 1}" value="${Number(g.won)}"></progress>`,
            ),
          )
          .join("") ||
        "<p>" +
          (progress.length
            ? "No matches in loaded games."
            : "No synced games yet.") +
          "</p>";
    };
    $("ra-filter").oninput = paint;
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
  async function showSet(id) {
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
      body.innerHTML = `<h2>${esc(game.title)}</h2><p>${esc(game.system)} · ${won.length}/${list.length} earned · ${won.filter((a) => a.hardcore).length} hardcore</p>
 <progress aria-label="Achievements earned" value="${won.length}" max="${list.length || 1}"></progress>
 <p>${link("https://retroachievements.org/game/" + id, "Open on RetroAchievements")}</p>
 <select aria-label="Filter achievements"><option>All achievements</option><option>Locked</option><option>Earned</option><option>Hardcore</option></select><section></section>`;
      const filter = body.querySelector("select");
      const paint = () =>
        (body.querySelector("section").innerHTML =
          list
            .filter(
              (a) =>
                [true, !a.earned, a.earned, a.hardcore][filter.selectedIndex],
            )
            .map(
              (a) =>
                `<article><strong>${esc(a.name)} · ${Number(a.points)} pts</strong><p>${esc(a.description)}</p><small>${a.earned ? (a.hardcore ? "Hardcore" : "Earned") + " · " + esc(a.earned.slice(0, 10)) : "Locked"}</small></article>`,
            )
            .join("") || "<p>No achievements in this selection.</p>");
      filter.onchange = paint;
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
    genre = "";
    sort = "title";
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
        const game = asGame(byId(+d.source), (await rows(+d.source))[+d.game]);
        if (!b.isConnected || state.view !== "retro") return;
        game.previewKey=d.source+":"+d.game;
        state.detailGame = game;
        renderDetail();
        $("detailbody").scrollTop = 0;
        showSheet("detailsheet");
        return;
      }
      if (d.set) {
        showSet(+d.set);
        return;
      }
      switch (d.action) {
        case "retry":
          open();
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
          await request("disconnect");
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
  return { open, metadata, links, details, repaint: render };
})();
