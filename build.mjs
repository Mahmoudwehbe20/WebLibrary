import { copyFile, cp, mkdir } from "node:fs/promises";

await mkdir("dist", { recursive: true });
for (const asset of ["index.html", "sw.js", "manifest.webmanifest", "extras.js", "extras.css", "wallpapers.js", "charades.js", "charades.css", "spectrum.js", "spectrum.css", "tournament.js", "tournament.css", "truth-dare-decks.js", "truth-dare.js", "truth-dare.css"]) {
  await copyFile(asset, `dist/${asset}`);
}
await cp("icons", "dist/icons", { recursive: true });
