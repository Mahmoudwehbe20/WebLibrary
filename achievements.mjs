// Keep credentials out of browser JS storage, URLs, asset caches and exports.
export async function achievements(request) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const reply = (body, status = 200) =>
    Response.json(body, { status, headers });
  if (
    request.method !== "POST" ||
    request.headers.get("Origin") !== new URL(request.url).origin ||
    request.headers.get("Content-Type") !== "application/json"
  )
    return reply({ error: "Invalid request" }, 403);
  const cookie = (value, ttl = "") =>
    headers.set(
      "Set-Cookie",
      "__Secure-weblibRA=" +
        value +
        "; Path=/api/achievements; HttpOnly; Secure; SameSite=Strict" +
        ttl,
    );
  const session = (request.headers.get("Cookie") || "").match(
    /(?:^|;\s*)__Secure-weblibRA=([\w-]+)\.([\w-]+)/,
  );
  const data = await request.json().catch(() => null);
  if (!data || typeof data.action !== "string")
    return reply({ error: "Invalid request" }, 400);
  const { action, id, offset = 0 } = data;
  if (action === "disconnect") {
    cookie("", "; Max-Age=0");
    return reply({});
  }
  if (action === "status") return reply({ user: session?.[1] || "" });
  const linking = action === "connect";
  const user = linking ? data.user : session?.[1],
    key = linking ? data.key : session?.[2];
  if (
    typeof user !== "string" ||
    !/^[\w-]{1,64}$/.test(user) ||
    typeof key !== "string" ||
    !/^[\w-]{8,128}$/.test(key)
  )
    return reply(
      {
        error:
          "Check your RetroAchievements username and Web API key or reconnect.",
      },
      401,
    );
  const url = new URL("https://retroachievements.org/API/");
  const params = { y: key };
  if (linking || action === "progress") {
    if (!Number.isSafeInteger(offset) || offset < 0)
      return reply({ error: "Invalid page" }, 400);
    url.pathname += "API_GetUserCompletionProgress.php";
    Object.assign(params, { u: user, c: 100, o: offset });
  } else if (Number.isSafeInteger(id) && id > 0 && action === "game") {
    url.pathname += "API_GetGameInfoAndUserProgress.php";
    Object.assign(params, { u: user, g: id });
  } else if (Number.isSafeInteger(id) && id > 0 && action === "sets") {
    url.pathname += "API_GetGameList.php";
    Object.assign(params, { i: id, f: 1 });
  } else return reply({ error: "Invalid request" }, 400);
  url.search = new URLSearchParams(params);
  try {
    const res = await fetch(url, {
      // Keep the API key on this host. Older Workers do not support redirect: "error".
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      headers: {
        "User-Agent":
          "WebLibrary/1.0 (+https://github.com/Mahmoudwehbe20/WebLibrary)",
      },
    });
    if (res.status === 429)
      return reply(
        { error: "RetroAchievements is busy. Try again in a minute." },
        429,
      );
    if ([401, 403, 400].includes(res.status))
      return reply(
        { error: "Request refused. Check your Web API key and username." },
        401,
      );
    if (res.status === 404)
      return reply(
        { error: "RetroAchievements could not find this user or game." },
        404,
      );
    if (!res.ok) throw Error();
    const body = await res.json();
    if (action === "sets" && Array.isArray(body))
      return reply(
        body.map((g) => ({
          id: Number(g.ID),
          title: g.Title,
          count: Number(g.NumAchievements),
        })),
      );
    if (action === "game" && body?.Achievements)
      return reply({
        title: body.Title,
        icon: body.ImageIcon,
        system: body.ConsoleName,
        achievements: Object.values(body.Achievements).map((a) => ({
          name: a.Title,
          badge: a.BadgeName ? `/Badge/${a.BadgeName}.png` : null,
          description: a.Description,
          points: a.Points,
          earned: a.DateEarnedHardcore || a.DateEarned || null,
          hardcore: !!a.DateEarnedHardcore,
          order: a.DisplayOrder,
        })),
      });
    if (!Array.isArray(body?.Results)) throw Error();
    if (linking)
      cookie(user + "." + key, data.remember ? "; Max-Age=2592000" : "");
    return reply({
      user,
      total: body.Total,
      results: body.Results.map((g) => ({
        id: Number(g.GameID),
        name: g.Title,
        icon: g.ImageIcon,
        recent: g.MostRecentAwardedDate,
        system: g.ConsoleName,
        count: Number(g.MaxPossible),
        won: Number(g.NumAwarded),
        hardcore: Number(g.NumAwardedHardcore),
      })),
    });
  } catch {
    return reply(
      { error: "Couldn’t load RetroAchievements. Try again shortly." },
      502,
    );
  }
}
