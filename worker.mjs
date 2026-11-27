const LIST_PARAMETERS = [
  "search", "ordering", "dates", "metacritic", "genres",
  "parent_platforms", "tags", "page", "page_size"
];

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    if (incoming.pathname !== "/api/games") return env.ASSETS.fetch(request);
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { Allow: "GET" } });
    }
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
      const response = await fetch(upstream, {
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        cf: { cacheEverything: true, cacheTtlByStatus: { "200": 3600, "400-599": 0 } }
      });
      if (!response.ok) return Response.json({ error: "Catalog unavailable" }, { status: response.status });
      const data = await response.json();
      const payload = game
        ? { description_raw: data.description_raw || "" }
        : { count: data.count, next: Boolean(data.next), results: data.results };
      return Response.json(payload, { headers: { "Cache-Control": "public, max-age=300" } });
    } catch {
      return Response.json({ error: "Catalog unavailable" }, { status: 502 });
    }
  }
};
