import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { achievements } from "./achievements.mjs";
import vm from "node:vm";

const nameIsMarioKart = name => name.toLowerCase() === "mario kart 8";

test("Catalog is searchable with unique, stable shelf IDs", () => {
  const systems = JSON.parse(readFileSync("dist/systems.json"));
  const index = JSON.parse(readFileSync("dist/retro/search.json"));
  const ids = new Set();
  const box = { document: { addEventListener() {} } };
  const asGame = vm.runInNewContext(
    readFileSync("retro.js", "utf8").replace(
      /return\s*\{\s*open,/,
      "return {asGame,open,",
    ) + ";Retro.asGame",
    box,
  );
  for (const s of systems) {
    const rows = JSON.parse(readFileSync("dist/retro/" + s.id + ".json"));
    assert.equal(rows.length, s.count);
    for (const row of rows) {
      const g = asGame(s, row);
      assert.ok(Number.isSafeInteger(g.id) && !ids.has(g.id), g.name);
      ids.add(g.id);
      assert.ok(s.sources[row[9]]);
      if(s.id===200 && nameIsMarioKart(g.name)) assert.equal(g.image,"https://art.gametdb.com/wiiu/cover3D/US/AMKE01.png");
    }
  }
  assert.equal(ids.size, index.length);
  for (const [id, title] of [
    [83, "Ocarina of Time"],
    [39, "Pac-Man"],
    [81, "The Wind Waker"],
    [200, "007 Legends"],
    [129, "Final Fantasy XII"],
  ])
    assert.ok(
      index.some(([name, system]) => system === id && name.includes(title)),
      title,
    );
});
test("RetroAchievements credentials and read-only responses", async (t) => {
  const origin = "https://example.org",
    key = "mocktestkey";
  const call = (body, cookie = "", site = origin) =>
    achievements(
      new Request(origin + "/api/achievements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: site,
          Cookie: cookie,
        },
        body: JSON.stringify(body),
      }),
    );
  let status = 200;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.redirect, "manual");
    assert.equal(url.host, "retroachievements.org");
    assert.equal(url.searchParams.get("y"), key);
    if (status === 302)
      return Response.redirect("https://other.example/", 302);
    if (status !== 200) return Response.json({ key }, { status });
    if (url.pathname.includes("GameList"))
      return Response.json([{ Title: "Example", ID: 42, NumAchievements: 2 }]);
    if (url.pathname.includes("GameInfo"))
      return Response.json({
        Achievements: {
          9: { Title: "Test", DateEarnedHardcore: "2020-01-01", Points: 5 },
        },
      });
    return Response.json({
      Total: 1,
      Results: [
        { GameID: 42, Title: "Example", MaxPossible: 2, NumAwarded: 1 },
      ],
    });
  });
  const link = { action: "connect", user: "Player", key, remember: true };
  assert.equal((await call(link, "", "https://other.example")).status, 403);
  const res = await call(link),
    cookie = res.headers.get("Set-Cookie");
  assert.match(cookie, /HttpOnly; Secure; SameSite=Strict; Max-Age=2592000/);
  assert.equal(res.headers.get("Cache-Control"), "private, no-store");
  assert.ok(!(await res.text()).includes(key));
  assert.equal(
    (await (await call({ action: "progress" }, cookie)).json()).results[0].won,
    1,
  );
  assert.equal(
    (await (await call({ action: "sets", id: 2 }, cookie)).json())[0].id,
    42,
  );
  assert.equal(
    (await (await call({ action: "game", id: 42 }, cookie)).json())
      .achievements[0].hardcore,
    true,
  );
  assert.match(
    (await call({ action: "disconnect" }, cookie)).headers.get("Set-Cookie"),
    /Max-Age=0/,
  );
  status = 302;
  const redirected = await call(link);
  assert.equal(redirected.status, 502);
  assert.equal(redirected.headers.get("Set-Cookie"), null);
  assert.ok(!(await redirected.text()).includes("other.example"));
  status = 401;
  const refused = await call(link);
  assert.equal(refused.headers.get("Set-Cookie"), null);
  assert.ok(!(await refused.text()).includes(key));
});
