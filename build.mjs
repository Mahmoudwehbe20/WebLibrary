import { copyFile, cp, mkdir } from "node:fs/promises";

await mkdir("dist", { recursive: true });
for (const asset of [
  "retro.js",
  "media-viewer.js",
  "media-viewer.css",
  "retro.css",
  "polish.css",
  "console.css",
  "console-picks.json",
  "home.js",
  "home.css",
  "desktop-downloads.css",
  "desktop-downloads.js",
  "retro-console-formats.json",
  "systems.json",
  "index.html",
  "sw.js",
  "manifest.webmanifest",
  "extras.js",
  "extras.css",
  "wallpapers.js",
  "charades.js",
  "charades.css",
  "spectrum.js",
  "spectrum.css",
  "tournament.js",
  "tournament.css",
  "truth-dare-decks.js",
  "truth-dare.js",
  "truth-dare.css",
]) {
  await copyFile(asset, `dist/${asset}`);
}
await cp("icons", "dist/icons", { recursive: true });

// Split the CC BY-SA catalog by system so browsing one console stays light.
import { readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
const catalog = JSON.parse(gunzipSync(await readFile("catalog.json.gz")));
await mkdir("dist/retro", { recursive: true });
const wiiUId = 200;
const wiiUTitles = JSON.parse(await readFile("wiiu-titles.json", "utf8"));
const systems = JSON.parse(await readFile("systems.json", "utf8"));
if (catalog[wiiUId] || systems.some(({id}) => id === wiiUId)) throw new Error("Duplicate Wii U system ID");
const afterWii = systems.findIndex(({name}) => name === "Wii");
if (afterWii < 0) throw new Error("Wii system missing");
systems.splice(afterWii + 1, 0, {id:wiiUId, group:"Nintendo", name:"Wii U", sources:{[wiiUId]:"Nintendo - Wii U"}, count:wiiUTitles.length});
// Add independently verified titles without changing existing stable row positions.
const scout = JSON.parse(await readFile("scout-catalog.json", "utf8"));
const approvedSystems = new Set([99]); // Philips CD-i reference coverage for this pass.
const identities = new Map();
const canonical = (value) => value.normalize("NFKD").toLowerCase()
  .replace(/\p{M}/gu, "").replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim()
  .replace(/^(?:the|a|an) /, "");
for (const entry of scout) {
  const {system, title, original} = entry;
  if (!approvedSystems.has(system) || !catalog[system] || typeof title !== "string" ||
      title.length < 2 || title.length > 180 || typeof original !== "string" ||
      original.length < 2 || original.length > 240 || /[<>\x00-\x1f]/.test(title + original))
    throw new Error("Invalid catalog scout entry");
  if (!identities.has(system)) identities.set(system, new Set(catalog[system].map(([name]) => canonical(name))));
  const seen = identities.get(system), key = canonical(title);
  if (!key || seen.has(key)) continue;
  seen.add(key);
  catalog[system].push([title, original, null, null, null, null, null, null, null, system]);
}
for (const system of approvedSystems) systems.find(({id}) => id === system).count = catalog[system].length;
await writeFile("dist/systems.json", JSON.stringify(systems));
const wiiUReleaseInfo = JSON.parse(await readFile("wiiu-release-info.json", "utf8"));
const wiiUText = value => typeof value === "string" && value.length <= 160 ? value : null;
catalog[wiiUId] = wiiUTitles.map(name => {
  const info = Object.hasOwn(wiiUReleaseInfo, name) ? wiiUReleaseInfo[name] : {};
  const cover = typeof info.cover === "string" && /^(US|EN|AU|JA)\/[A-Z0-9]{4,6}$/.test(info.cover) ? info.cover : null;
  return [name, name, Number.isInteger(info.year) ? info.year : null,
    wiiUText(info.genre)?.split(",").map(s=>s.trim()).join(" / ") || null,
    wiiUText(info.developer), wiiUText(info.publisher), Number.isInteger(info.players) ? info.players : null,
    wiiUText(info.rating), null, wiiUId, cover];
});
const index = [];
const art = JSON.parse(gunzipSync(await readFile("art-map.gz")));
for (const [id, rows] of Object.entries(catalog)) {
  rows.forEach((row,i)=>{if(art[id]?.[i])row[11]=art[id][i]});
  await writeFile("dist/retro/" + id + ".json", JSON.stringify(rows));
  rows.forEach((row, i) => index.push([row[0], +id, i, row[2], row[3], row[6], row[8], Boolean(row[10])]));
}
await writeFile("dist/retro/search.json", JSON.stringify(index));
