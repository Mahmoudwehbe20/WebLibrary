# Web Library

Browse and track games, find games by mood, or spin for a new couch co-op or family game.

- **Discover** supports game-title search, mood phrases such as “cozy farming” and “Zelda-like,” and console, genre and rating filters.
- **For You** learns from Played games. Higher personal ratings strengthen similar picks, while low ratings and Dropped games reduce them. The taste profile is derived from the library stored in the browser.
- **Spin** uses the same taste profile, an optional mood, and the selected console filter. Date Night requires local co-op. Family favors titles with three or more local players and keeps a history of picks for the current session.
- **Cover nudity filter** hides artwork flagged by game metadata. It also supports hiding all artwork and manually hiding individual covers. It does not classify the image itself.

## Cloudflare Workers deployment

The Wrangler project targets the existing `weblibraryy` Worker. Deploy from the repository root through its Cloudflare build integration or with `npx wrangler deploy` from an authorized Cloudflare session.

The same-origin `/api/games` route uses the Worker's `RAWG_KEY` secret. Set it from the Cloudflare dashboard or run `npx wrangler secret put RAWG_KEY`. Keep this key in the Worker environment. Without a key or a reachable catalog, the app uses the bundled starter catalog.

A separate RAWG-compatible proxy can be configured under **Settings → Custom data source**. The built-in Worker supports discovery queries and game descriptions. Opening `index.html` directly also works for the starter catalog.

## Retro archive

Build with `node build.mjs`, then run `node --test retro.test.mjs`. The build generates system files and a smaller cross-system title index. No game files are included.

The metadata in systems.json, catalog.json.gz and the generated retro JSON files is adapted from [Libretro Database](https://github.com/libretro/libretro-database) and shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Selected RDB records were filtered for systems released before 2010, grouped by title and system, and reduced to title, original label, year, genre, developer, publisher, player count, rating, region and source ID. Coverage varies. Regional variants and non-game software may remain. Source IDs are internal and should stay stable for saved games. Artwork is requested separately from [Libretro Thumbnails](https://github.com/libretro-thumbnails) and belongs to its respective owners.

RetroAchievements uses the [official Web API](https://api-docs.retroachievements.org/). The Worker accepts same-origin JSON POST requests only. A successful connection sets a Secure, HttpOnly, SameSite=Strict cookie scoped to /api/achievements. Remembering the connection is optional. Disconnect clears the cookie. No passwords, server database, or shared API key are needed. Do not log cookies, POST bodies or upstream API URLs. Only public set lists are cached for 24 hours. Progress comes from the RA account, never from local save states.

UI review informed by [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky, CC BY 4.0.
