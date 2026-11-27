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
