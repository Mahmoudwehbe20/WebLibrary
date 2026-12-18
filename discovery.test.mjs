import { test } from "node:test";
import assert from "node:assert/strict";
import { stories, parseStore } from "./discovery.mjs";

test("headlines require recent dates and HTTPS publisher links", () => {
  const now = Date.UTC(2026, 11, 18);
  const item = (domain, age) =>
    `<item><title><![CDATA[News &amp; reviews]]></title><link>${domain}/news/game</link><pubDate>${new Date(now - age * 86400000).toUTCString()}</pubDate></item>`;
  const results = stories(
    item("https://test.invalid", 1) +
      item("https://test.invalid", 18) +
      item("https://other.invalid", 0) +
      item("http://test.invalid", 2),
    "Test",
    "test.invalid",
    now,
  );
  assert.deepEqual(
    results.map((r) => r.title),
    ["News & reviews"],
  );
});
test("Steam rows preserve store identity, mode, cover flags and review counts", () => {
  const [g] = parseStore(
    '<a href="https://store.steampowered.com/app/42/game/" data-ds-appid="42" data-ds-tagids="[3841,701]" data-ds-descids="[1]"><span class="title">A &amp; B</span><span class="platform_img win"></span><div class="search_released responsive_secondrow">Dec 12, 2026</div><span data-tooltip-html="91% of the 1,230 user reviews"></span></a>',
  );
  assert.equal(g.name, "A & B");
  assert.equal(g.released, "2026-12-12");
  assert.equal(g.ratingsCount, 1230);
  assert.equal(g.positive, 91);
  assert.ok(
    g.tags.includes("local co-op") && g.tags.includes("sexual content"),
  );
  assert.deepEqual(g.genres, ["Sports"]);
  assert.equal(g.steam, 42);
});

import { calendarRows } from "./discovery.mjs";
test("upcoming excludes past and undated games and keeps platform metadata", () => {
  const entry = (date) =>
    `<span class="calendar_entry"><a href="/product/test">Test &amp; More</a> (<em>Switch 2, PlayStation 5</em>)<time datetime="${date}T12:00:00Z"></time></span>`;
  const list = calendarRows(
    entry("2027-01-01") + entry("2026-12-11") + entry("TBA"),
    "2026-12-18",
  );
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].platforms, ["Nintendo Switch 2", "PlayStation 5"]);
  assert.equal(list[0].name, "Test & More");
  assert.equal(
    list[0].id,
    calendarRows(entry("2027-03-02"), "2026-12-18")[0].id,
  );
});
