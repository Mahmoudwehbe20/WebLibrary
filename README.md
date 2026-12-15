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

## Install owned games from your phone into RetroArch (Windows)

Run the latest `companion.cjs` with Node.js 20 or later on your PC:

```powershell
node .\companion.cjs "C:\path\to\RetroArch" --enable-install
```

Use the RetroArch folder containing `retroarch.cfg`. Leave the companion running.
It creates `WebLibrary Inbox` with NES, SNES, GB, GBC, GBA, N64, and Genesis
folders. Put your own uncompressed, single-file game backups in the matching
folder. Install a compatible core in RetroArch first. In Web Library open
**Retro → Installed**, pair using the private code from the PC, pick a game
under **Install to RetroArch**, and tap **Install to RetroArch**. Tap **Refresh**
after about 20 seconds. Reload RetroArch's menus to see the **Web Library**
system playlist.

This copies the selected file into `WebLibrary Games`. It does not overwrite
another game, change your original playlists or saves, install cores, launch
software, upload ROMs, or fetch games from websites. Install requests contain
only an encrypted inbox ID, expire after 10 minutes, and use one pending slot
per paired PC. To disable installs, restart the companion without the flag.

### Download Free Homebrew

With installs enabled, the same picker includes a small Free Homebrew catalog
from [Pin Eight](https://pineight.com/nes/) and
[NovaSquirrel](https://github.com/NovaSquirrel/NovaTheSquirrel/releases).
Select a title and tap **Install to RetroArch**. The companion downloads and
checks the exact author-published release on the PC; no game archive or
download URL travels through Web Library. If a publisher changes the file,
the companion stops rather than accepting the changed download. This is a
curated catalog, not a search or download feature for arbitrary ROM sites.


### PC downloads

Open **Downloads** in the hosted Web Library and enter the pairing code shown
by the Windows PC bridge. The bridge makes outbound requests only; the browser
and Windows companion encrypt commands and responses end to end. The relay
retains only short-lived ciphertext. No PC address, torrent URL, or file data
is sent to the relay. A paired PC lets you use **Downloadable only**, choose
versions, and manage the queue without leaving Web Library. The catalog and
RetroAchievements settings remain independent.


#### Torrent inbox

In the hosted Web Library, open Downloads → Add Torrents. Drop .torrent
metadata files into the **Web Library Torrent Inbox** folder on the PC and
select **Scan PC inbox**, or paste up to eight public v1 magnet links. The
companion only retrieves metadata for a magnet; a game transfer starts only
after the user selects and authorizes it separately.

The inbox requires exact title and console agreement for automatic matches.
Review entries can be manually linked to an explicit game and console.
Each version is keyed by torrent info hash, member index, full member path,
and length; the companion rechecks all four before starting a transfer.
Metadata has a 100-torrent / 120,000-member inbox limit, with a 64 GiB limit
per selected imported member and a free-space check before queuing. Ordered
supported disc sets show their member files before queueing; incomplete disc
sets and loose cue/bin dependencies aren’t automatically queued.
