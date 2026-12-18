import {news,discover,steamDetails} from "./discovery.mjs";
import {sync} from "./vault.mjs";
export {Inventory,ProgressFeed} from "./vault.mjs";
import { achievements } from "./achievements.mjs";
const LIST_PARAMETERS = [
  "search", "ordering", "dates", "metacritic", "genres",
  "parent_platforms", "tags", "page", "page_size"
];

async function fetchRawg(url) {
  return fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    cf: { cacheEverything: true, cacheTtlByStatus: { "200": 3600, "400-599": 0 } }
  });
}

const catalogResponse = payload =>
  Response.json(payload, { headers: { "Cache-Control": "public, max-age=300" } });

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    if(incoming.pathname==="/api/news"&&request.method==="GET")return news();
    if(incoming.pathname==="/api/inventory")return sync(request,env);
    if (incoming.pathname === "/api/achievements") return achievements(request);
    if (incoming.pathname !== "/api/games") return env.ASSETS.fetch(request);
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { Allow: "GET" } });
    }
    const steamId=incoming.searchParams.get("steam");
    if(steamId)return steamDetails(steamId);
    if(!incoming.searchParams.has("game")&&(!env.RAWG_KEY||incoming.searchParams.has("feed")))return discover(incoming.searchParams);
    if (!env.RAWG_KEY) return Response.json({ error: "Catalog key unavailable" }, { status: 503 });

    const game = incoming.searchParams.get("game");
    if (game !== null && !/^\d{1,10}$/.test(game)) {
      return Response.json({ error: "Invalid game ID" }, { status: 400 });
    }

    const upstream = new URL(game ? `https://api.rawg.io/api/games/${game}` : "https://api.rawg.io/api/games");
    upstream.searchParams.set("key", env.RAWG_KEY);
    if (!game) {
      for (const parameter of LIST_PARAMETERS) {
        const value = incoming.searchParams.get(parameter);
        if (value) upstream.searchParams.set(parameter, value.slice(0, 160));
      }
      const pageSize = Number(upstream.searchParams.get("page_size")) || 40;
      upstream.searchParams.set("page_size", String(Math.max(1, Math.min(40, Math.trunc(pageSize)))));
    }

    try {
      if (game) {
        const storesUrl = new URL(upstream);
        storesUrl.pathname += "/stores";
        const stores = fetchRawg(storesUrl).then(async response => {
          if (!response.ok) return [];
          const data = await response.json();
          return (data.results || []).map(entry => entry.url).filter(url => typeof url === "string");
        }).catch(() => []);
        const details = await fetchRawg(upstream);
        if (!details.ok) return Response.json({ error: "Catalog unavailable" }, { status: details.status });
        const data = await details.json();
        return catalogResponse({
          description_raw: data.description_raw || "",
          website: data.website || "",
          store_urls: await stores
        });
      }

      const response = await fetchRawg(upstream);
      if (!response.ok) return Response.json({ error: "Catalog unavailable" }, { status: response.status });
      const data = await response.json();
      return catalogResponse({ count: data.count, next: Boolean(data.next), results: data.results });
    } catch {
      return Response.json({ error: "Catalog unavailable" }, { status: 502 });
    }
  }
};
