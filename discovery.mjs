// Only request fixed publisher feeds. Never render upstream markup.
const publishers = [
  ["IGN", "www.ign.com", "https://feeds.feedburner.com/ign/games-all"],
  [
    "VGC",
    "www.videogameschronicle.com",
    "https://www.videogameschronicle.com/feed/",
  ],
  ["PlayStation", "blog.playstation.com", "https://blog.playstation.com/feed/"],
  ["Xbox", "news.xbox.com", "https://news.xbox.com/en-us/feed/"],
  [
    "Nintendo Life",
    "www.nintendolife.com",
    "https://www.nintendolife.com/feeds/latest",
  ],
];
function decode(value) {
  return value
    .replace(
      /&(#x[\da-f]+|#\d+|amp|apos|quot|lt|gt|nbsp|rsquo|lsquo|ndash|mdash);/gi,
      (_, key) => {
        if (key.startsWith("#")) {
          const n = parseInt(
            key.slice(key[1] === "x" ? 2 : 1),
            key[1] === "x" ? 16 : 10,
          );
          return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
        }
        return (
          {
            amp: "&",
            apos: "'",
            quot: '"',
            lt: "<",
            gt: ">",
            nbsp: " ",
            rsquo: "’",
            lsquo: "‘",
            ndash: "–",
            mdash: "—",
          }[key] || ""
        );
      },
    )
    .trim();
}
export function stories(xml, source, host, now = Date.now()) {
  const items = [];
  for (const item of xml.split(/<item(?:\s[^>]*)?>/i).slice(1, 45)) {
    const field = (name) =>
      decode(
        (
          item.match(
            new RegExp("<" + name + ">([\\s\\S]*?)</" + name + ">", "i"),
          )?.[1] || ""
        )
          .trim()
          .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1"),
      );
    const title = field("title")
        .replace(/<[^>]+>/g, "")
        .slice(0, 240),
      time = Date.parse(field("pubDate"));
    if (
      !title ||
      !Number.isFinite(time) ||
      time > now + 60000 ||
      time < now - 14 * 86400000
    )
      continue;
    try {
      const u = new URL(field("link"));
      if (
        u.origin !== "https://" + host ||
        u.username ||
        u.password ||
        /^\/(guide|guides|deals)\//.test(u.pathname)
      )
        continue;
      items.push({ title, time, source, url: u.href });
    } catch {}
  }
  return items.sort((a, b) => b.time - a.time).slice(0, 5);
}
async function get(url, ttl = 600) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(6500),
    headers: { "Accept-Language": "en-US,en;q=0.9" },
    cf: { cacheEverything: true, cacheTtlByStatus: { 200: ttl, "400-599": 0 } },
  });
  if (!r.ok) throw Error("Feed unavailable");
  return r;
}
const reply = (data) =>
  Response.json(
    { ...data, checked: Date.now() },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
export async function news() {
  const feeds = await Promise.all(
    publishers.map(async ([name, host, url]) => {
      try {
        return stories(await (await get(url)).text(), name, host);
      } catch {
        return [];
      }
    }),
  );
  const seen = new Set();
  const items = feeds
    .flat()
    .sort((a, b) => b.time - a.time)
    .filter((s) => {
      if (seen.has(s.title)) return false;
      seen.add(s.title);
      return true;
    });
  return items.length
    ? reply({ items })
    : Response.json({ error: "No current headlines" }, { status: 503 });
}
const tags = {
  19: "Action",
  21: "Adventure",
  492: "Indie",
  122: "RPG",
  9: "Strategy",
  599: "Simulation",
  597: "Casual",
  701: "Sports",
  699: "Racing",
  1663: "FPS",
  1664: "Puzzle",
  1773: "Arcade",
  4182: "singleplayer",
  3859: "multiplayer",
  1685: "co-op",
  3841: "local co-op",
  7368: "local multiplayer",
  5711: "team-based",
  1774: "Shooter",
  3843: "online co-op",
  4106: "Action-Adventure",
  6426: "choices matter",
  3959: "roguelite",
  1716: "roguelike",
  3810: "sandbox",
  4026: "difficult",
  1720: "dungeon crawler",
  4434: "JRPG",
  7178: "party game",
  29482: "souls-like",
  87918: "farming sim",
  10816: "split screen",
  353880: "looter shooter",
  1100689: "open world survival craft",
  7108: "party",
  1695: "open world",
  1667: "horror",
  1742: "story rich",
  1662: "survival",
  113: "free to play",
  4136: "funny",
  1743: "fighting",
  1625: "platformer",
  1628: "metroidvania",
  3839: "first person",
  1702: "crafting",
  1643: "building",
  5350: "family friendly",
  6815: "hand-drawn",
  7250: "linear",
  1654: "relaxing",
  97376: "cozy",
  3798: "side scroller",
  3964: "pixel graphics",
  4085: "anime",
  12095: "sexual content",
  6650: "nudity",
  9130: "hentai",
};
export function parseStore(html) {
  const games = [];
  for (const row of html.split(/<a\s+/).slice(1)) {
    const app = Number(row.match(/data-ds-appid="(\d+)"/)?.[1]);
    const title = decode(row.match(/class="title">([^<]+)/)?.[1] || "");
    if (
      !app ||
      !Number.isSafeInteger(app) ||
      !title ||
      !row.includes("/app/" + app + "/")
    )
      continue;
    const ids = (row.match(/data-ds-tagids="\[([\d, ]*)\]"/)?.[1] || "")
      .split(",")
      .map(Number);
    const labels = ids.map((id) => tags[id]).filter(Boolean);
    const desc = (row.match(/data-ds-descids="\[([\d, ]*)\]"/)?.[1] || "")
      .split(",")
      .map(Number);
    if (desc.some((id) => [1, 3, 4].includes(id)))
      labels.push("sexual content");
    const date = Date.parse(
      row.match(/search_released[^"]*">\s*([^<]+)</)?.[1]?.trim() || "",
    );
    const score = row.match(/(\d+)% of the ([\d,]+) user reviews/i);
    const src = row.match(
      /<img src="(https:\/\/[\w.-]+\.steamstatic\.com\/store_item_assets\/steam\/apps\/\d+\/[\w./?-]+[^"]*)"/,
    )?.[1];
    const image =
      src ||
      "https://cdn.cloudflare.steamstatic.com/steam/apps/" +
        app +
        "/header.jpg";
    games.push({
      id: 10000000000 + app,
      name: title,
      steam: app,
      storeUrls: ["https://store.steampowered.com/app/" + app + "/"],
      image,
      released: Number.isFinite(date)
        ? new Date(date).toISOString().slice(0, 10)
        : null,
      year: Number.isFinite(date) ? new Date(date).getUTCFullYear() : null,
      positive: score ? +score[1] : null,
      rating: score ? Number(score[1]) / 20 : 0,
      ratingsCount: score ? Number(score[2].replaceAll(",", "")) : 0,
      platforms: [
        ...(row.includes("platform_img win") ? ["PC"] : []),
        ...(row.includes("platform_img mac") ? ["macOS"] : []),
        ...(row.includes("platform_img linux") ? ["Linux"] : []),
      ],
      genres: labels.filter((t) => /^[A-Z]/.test(t)),
      tags: labels.map((t) => t.toLowerCase()),
    });
  }
  return games;
}
async function steam(filter, page, term, tag) {
  const q = new URLSearchParams({
    category1: "998",
    cc: "US",
    l: "english",
    infinite: "1",
    start: String((page - 1) * 40),
    count: "40",
  });
  if (filter === "upcoming") q.set("filter", "popularcomingsoon");
  if (filter === "top") q.set("sort_by", "Reviews_DESC");
  else if (filter === "new") {
    q.set("filter", "popularnew");
    q.set("sort_by", "Released_DESC");
  } else if (filter === "trending") q.set("filter", "globaltopsellers");
  if (term) q.set("term", term);
  if (tag) q.set("tags", tag);
  const data = await (
    await get("https://store.steampowered.com/search/results/?" + q, 600)
  ).json();
  const games = parseStore(data.results_html);
  if (!games.length && Number(data.total_count) > 0)
    throw Error("Store unavailable");
  return { games, next: page * 40 < data.total_count };
}
export async function discover(params) {
  const page = Math.max(1, Math.min(300, parseInt(params.get("page")) || 1));
  const term = (params.get("search") || "").trim().slice(0, 100);
  const feed = params.get("feed");
  if (feed === "upcoming") return releaseCalendar();
  const tag = Object.keys(tags).find(
    (id) =>
      tags[id].toLowerCase().replaceAll(" ", "-") ===
      (params.get("tags") || "").split(",")[0],
  );
  const kind = term
    ? "search"
    : feed === "top"
      ? "top"
      : feed === "new"
        ? "new"
        : "trending";
  try {
    const newGames =
      kind === "trending" && !tag
        ? steam("new", page, "").catch(() => null)
        : null;
    let { games, next } = await steam(kind, page, term, tag);
    if (kind === "trending" && !tag) {
      const fresh = await newGames;
      if (fresh) {
        const recent = fresh.games
          .filter(
            (g) =>
              g.released &&
              Date.parse(g.released) <= Date.now() &&
              Date.parse(g.released) > Date.now() - 30 * 86400000,
          )
          .sort((a, b) => b.ratingsCount - a.ratingsCount);
        const mix = [];
        for (const [i, g] of games.entries()) {
          mix.push(g);
          if (i % 3 === 0 && recent.length) mix.push(recent.shift());
        }
        games = [...new Map(mix.map((g) => [g.id, g])).values()];
      }
    }
    if (kind === "new")
      games = games.filter(
        (g) =>
          g.released &&
          Date.parse(g.released) <= Date.now() &&
          Date.parse(g.released) >= Date.now() - 90 * 86400000,
      );
    if (kind === "top")
      games = games.filter((g) => g.positive !== null && g.ratingsCount >= 100);
    await enrich(games).catch(() => {});
    return reply({ source: "Steam", results: games, next });
  } catch {
    return Response.json({ error: "Store unavailable" }, { status: 503 });
  }
}
export async function steamDetails(app) {
  if (!/^\d{1,9}$/.test(app)) return new Response(null, { status: 400 });
  try {
    const data = await (
      await get(
        "https://store.steampowered.com/api/appdetails?appids=" +
          app +
          "&l=english&cc=us&filters=basic",
        86400,
      )
    ).json();
    return reply({
      description_raw: decode(data[app]?.data?.short_description || ""),
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

async function enrich(games) {
  if (!games.length) return;
  const url = new URL(
    "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/",
  );
  url.searchParams.set(
    "input_json",
    JSON.stringify({
      ids: games.map((g) => ({ appid: g.steam })),
      context: { language: "english", country_code: "US" },
      data_request: {
        include_assets: true,
        include_basic_info: true,
        include_categories: true,
        include_tag_count: 20,
      },
    }),
  );
  const payload = await (await get(url, 1800)).json();
  const byId = new Map(payload.response.store_items.map((s) => [s.appid, s]));
  for (const g of games) {
    const s = byId.get(g.steam);
    if (!s?.visible) continue;
    const a = s.assets || {};
    const image = (file) =>
      file && /^[a-zA-Z0-9_/.-]+$/.test(file)
        ? "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" +
          g.steam +
          "/" +
          file
        : null;
    g.scene = image(a.library_hero || a.main_capsule || a.header);
    g.image = image(a.library_capsule || a.header) || g.image;
    g._desc = s.basic_info?.short_description?.slice(0, 1400);
    const more = (s.tagids || []).map((id) => tags[id]).filter(Boolean);
    const modes = s.categories?.supported_player_categoryids || [];
    for (const [id, label] of [
      [2, "singleplayer"],
      [1, "multiplayer"],
      [9, "co-op"],
      [39, "local co-op"],
      [37, "local multiplayer"],
    ])
      if (modes.includes(id)) more.push(label);
    g.tags = [...new Set([...g.tags, ...more.map((x) => x.toLowerCase())])];
    g.genres = [
      ...new Set([...g.genres, ...more.filter((x) => /^[A-Z]/.test(x))]),
    ];
  }
}

// Only use dated product entries. The calendar also contains undated announcements.
export function calendarRows(html, today) {
  const games = [];
  for (const block of html.split('class="calendar_entry">').slice(1)) {
    const row = block.split("</span>")[0];
    const link = row.match(/href="(\/product\/[a-z0-9-]+)"[^>]*>([^<]+)<\/a>/i);
    const released = row.match(/datetime="(\d{4}-\d\d-\d\d)T/)?.[1];
    const systems = row.match(/<em>([^<]+)<\/em>/)?.[1];
    if (
      !link ||
      !released ||
      released <= today ||
      !systems ||
      isNaN(Date.parse(released))
    )
      continue;
    const platforms = decode(systems)
      .split(/,\s*/)
      .map((p) => p.replace(/^Switch/, "Nintendo Switch"));
    const name = decode(link[2]);
    let hash = 2166136261;
    for (const c of link[1] + platforms.join())
      hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    games.push({
      id: 30000000000 + (hash >>> 0),
      name,
      platforms,
      released,
      year: +released.slice(0, 4),
      upcoming: true,
      tags: [],
      genres: [],
      rating: 0,
      website: "https://www.gameinformer.com" + link[1],
    });
  }
  return games;
}
export async function releaseCalendar() {
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Los_Angeles",
  });
  const year = +today.slice(0, 4);
  const lists = await Promise.all(
    [year, year + 1].map(async (y) => {
      try {
        return calendarRows(
          await (await get("https://www.gameinformer.com/" + y, 3600)).text(),
          today,
        );
      } catch {
        return [];
      }
    }),
  );
  const releases = lists.flat();
  if (releases.length)
    return reply({
      source: "Game Informer",
      results: [
        ...new Map(
          releases
            .sort((a, b) => a.released.localeCompare(b.released))
            .map((g) => [g.id, g]),
        ).values(),
      ],
      next: false,
    });
  try {
    const { games } = await steam("upcoming", 1, "");
    const results = games
      .filter((g) => g.released > today)
      .sort((a, b) => a.released.localeCompare(b.released));
    if (results.length) {
      await enrich(results).catch(() => {});
      return reply({
        source: "Steam",
        results: results.map((g) => ({ ...g, upcoming: true })),
        next: false,
      });
    }
  } catch {}
  return Response.json({ error: "Calendar unavailable" }, { status: 503 });
}
