// Device-local preferences are separate from shelves and notes.
const Home = (() => {
  const $ = (id) => document.getElementById(id);
  const sections = {
    playing: "Continue playing",
    recent: "Recently added",
    news: "Gaming news",
    spotlight: "Spotlight",
  };
  const hidden = new Set(),
    dismissed = new Map();
  let picks = [],
    family = "",
    lastTopic = "";
  async function init() {
    try {
      const prefs = JSON.parse((await store.get("weblib:home-v1")) || "{}");
      for (const k of prefs.hidden || [])
        if (Object.hasOwn(sections, k)) hidden.add(k);
      for (const g of prefs.dismissed || [])
        if (
          g &&
          typeof g.name === "string" &&
          Array.isArray(g.genres) &&
          Array.isArray(g.tags)
        )
          dismissed.set(coverKey(g), g);
    } catch {}
    customize();
    paint();
    try {
      const data = await (await fetch("console-picks.json")).json();
      picks = data.sort((a, b) => (a.id % 10) - (b.id % 10));
    } catch {}
  }
  function save() {
    return store.set(
      "weblib:home-v1",
      JSON.stringify({
        hidden: [...hidden],
        dismissed: [...dismissed.values()],
      }),
    );
  }
  function customize() {
    $("layout-options").innerHTML =
      Object.entries(sections)
        .map(
          ([k, name]) =>
            `<label><input type="checkbox" data-section="${k}" ${hidden.has(k) ? "" : "checked"}> ${name}</label>`,
        )
        .join("") +
      `<details><summary>Not interested (${dismissed.size})</summary>${
        [...dismissed.values()]
          .reverse()
          .map(
            (g) =>
              `<button type="button" data-restore="${esc(coverKey(g))}">Restore · ${esc(g.name)}</button>`,
          )
          .join("") || "<p>Hide recommendations from a game’s details.</p>"
      }</details>`;
    $("layout-options").onchange = (e) => {
      const key = e.target.dataset.section;
      if (!key) return;
      e.target.checked ? hidden.delete(key) : hidden.add(key);
      paint();
      save();
    };
    $("layout-options").onclick = (e) => {
      if (e.target.dataset.restore) undo(e.target.dataset.restore);
    };
  }
  function row(key, entries) {
    if (hidden.has(key) || !entries.length) return "";
    return `<div class="shelf-strip"><h3>${sections[key]}</h3><div>${entries
      .slice(0, 10)
      .map(
        ({ game: g }) =>
          `<button onclick="Home.details(${g.id})"><span>${esc(initials(g.name))}${gameImage(g, true).replace("data-wl-media ", "")}</span><strong>${esc(g.name)}</strong></button>`,
      )
      .join("")}</div></div>`;
  }
  function paint() {
    const shelves = Object.values(state.shelves).filter((x) => x.game);
    const playing = shelves
      .filter((x) => x.status === "playing")
      .sort((a, b) => (b.changed || b.addedAt) - (a.changed || a.addedAt));
    const recent = shelves
      .filter((x) => hidden.has("playing") || x.status !== "playing")
      .sort((a, b) => b.addedAt - a.addedAt);
    $("my-rows").innerHTML = row("playing", playing) + row("recent", recent);
    $("game-news").classList.toggle("user-hidden", hidden.has("news"));
    $("spotlight").classList.toggle("user-hidden", hidden.has("spotlight"));
  }
  function details(id) {
    const game = state.shelves[id]?.game;
    if (!game) return;
    state.detailGame = game;
    renderDetail();
    $("detailbody").scrollTop = 0;
    showSheet("detailsheet");
  }
  async function dismiss() {
    const g = state.detailGame;
    if (!g) return;
    const key = coverKey(g);
    dismissed.set(key, {
      name: g.name,
      year: g.year,
      tags: g.tags.slice(0, 25),
      genres: g.genres.slice(0, 12),
      status: "dismissed",
    });
    closeSheets();
    customize();
    renderResults();
    $("undo-home").hidden = false;
    $("undo-home").innerHTML =
      "Hidden from recommendations. <button>Undo</button>";
    $("undo-home").querySelector("button").onclick = () => undo(key);
    if (!(await save())) $("undo-home").prepend("Device storage unavailable. ");
  }
  function undo(key) {
    dismissed.delete(key);
    save();
    $("undo-home").hidden = true;
    customize();
    refreshTaste();
  }
  function controls() {
    if (lastTopic !== state.vibe) {
      lastTopic = state.vibe;
      family = "";
    }
    const special = ["exclusive", "upcoming"].includes(state.vibe);
    $("my-rows").hidden = !!state.q.trim() || !!state.mood.trim() || special;
    $("home-filters").innerHTML = special
      ? [
          "",
          "Nintendo",
          "PlayStation",
          "Xbox",
          ...(state.vibe === "upcoming" ? ["PC"] : []),
        ]
          .map(
            (x) =>
              `<button data-family="${x}" aria-pressed="${family === x}">${x || "All"}</button>`,
          )
          .join("")
      : "";
    $("home-filters").onclick = (e) => {
      if (e.target.dataset.family != null) {
        family = e.target.dataset.family;
        featureIndex = 0;
        renderResults();
      }
    };
  }
  function day(g) {
    const date = new Date(g.released + "T12:00:00");
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }
  function countdown(g) {
    const today = new Date().toLocaleDateString("sv-SE", {
      timeZone: "America/Los_Angeles",
    });
    const days = Math.round(
      (Date.parse(g.released) - Date.parse(today)) / 86400000,
    );
    return days > 1
      ? "In " + days + " days"
      : days === 1
        ? "Tomorrow"
        : days === 0
          ? "Today"
          : "Scheduled date passed";
  }
  function calendar(games) {
    let month = "";
    return games
      .map((g) => {
        const date = new Date(g.released + "T12:00:00");
        const name = date.toLocaleDateString(undefined, {
          month: "long",
          year: "numeric",
        });
        const head = name === month ? "" : `<h3>${esc(name)}</h3>`;
        month = name;
        return (
          head +
          `<button class="release-row" onclick="openDetail(${g.id})"><time datetime="${esc(g.released)}">${esc(date.toLocaleDateString(undefined, { weekday: "short" }))}<b>${date.getDate()}</b></time><span><strong>${esc(g.name)}</strong><small>${esc(g.platforms.join(" · "))}</small></span><em>${state.shelves[g.id] ? "Saved" : countdown(g)}</em></button>`
        );
      })
      .join("");
  }
  function include(g) {
    return (
      !family ||
      !["exclusive", "upcoming"].includes(state.vibe) ||
      famMatch(g, family)
    );
  }
  function artFallback(img) {
    const url = img.src;
    if (
      url.startsWith(
        "https://raw.githubusercontent.com/libretro-thumbnails/",
      ) &&
      url.includes("/Named_Boxarts/")
    ) {
      img.src = url.replace("/Named_Boxarts/", "/Named_Titles/");
      return;
    }
    if (
      url.startsWith(
        "https://raw.githubusercontent.com/libretro-thumbnails/",
      ) &&
      url.includes("/Named_Titles/")
    ) {
      img.src = url.replace("/Named_Titles/", "/Named_Snaps/");
      return;
    }
    img.remove();
  }
  return {
    artFallback,
    init,
    details,
    dismiss,
    paint,
    controls,
    include,
    calendar,
    day,
    countdown,
    dismissed,
    get picks() {
      return picks;
    },
  };
})();
