import { copyFile, cp, mkdir } from "node:fs/promises";

await mkdir("dist", { recursive: true });
for (const asset of [
  "retro.js",
  "retro.css",
  "polish.css",
  "desktop-downloads.css",
  "desktop-downloads.js",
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
await writeFile("dist/systems.json", JSON.stringify(systems));
catalog[wiiUId] = wiiUTitles.map(name => [name, name, null, null, null, null, null, null, null, wiiUId]);
const index = [];
for (const [id, rows] of Object.entries(catalog)) {
  await writeFile("dist/retro/" + id + ".json", JSON.stringify(rows));
  rows.forEach(([title], i) => index.push([title, +id, i]));
}
await writeFile("dist/retro/search.json", JSON.stringify(index));
