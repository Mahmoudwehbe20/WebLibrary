// Library backups stay in the user's Files app.
const BACKUP_FORMAT = "WebLibrary backup";

function openLibraryBackup() {
  openSettings();
  const section = document.getElementById("backup-section");
  section.open = true;
  section.scrollIntoView({ block: "start" });
}

function setLibrarySaveState(saved) {
  document.getElementById("backup-status").textContent = saved ? "" : "Device storage is unavailable. Export a backup before closing this page.";
}

function downloadLibraryFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function exportLibrary() {
  const count = Object.keys(state.shelves).length;
  const status = document.getElementById("backup-status");
  if (!count) {
    status.textContent = "This browser has no saved games to export.";
    return;
  }

  const day = new Date().toISOString().slice(0, 10);
  const data = { format: BACKUP_FORMAT, version: 1, shelves: state.shelves };
  const file = new File([JSON.stringify(data, null, 2)], `WebLibrary-${day}.json`, { type: "application/json" });

  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      status.textContent = "Backup shared.";
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  downloadLibraryFile(file);
  status.textContent = `Backup downloaded with ${count} saved ${count === 1 ? "game" : "games"}.`;
}

function webUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function readLibraryBackup(data) {
  if (data?.format !== BACKUP_FORMAT || data.version !== 1 ||
      !data.shelves || typeof data.shelves !== "object" || Array.isArray(data.shelves)) {
    throw new Error("Choose a WebLibrary backup file.");
  }
  const textList = value => Array.isArray(value) ? value.filter(item => typeof item === "string") : [];
  return Object.entries(data.shelves).map(([key, entry]) => {
    const game = entry?.game;
    if (!Number.isSafeInteger(game?.id) || String(game.id) !== key ||
        typeof game.name !== "string" || !game.name.trim() || !Object.hasOwn(SHELVES, entry.status)) {
      throw new Error("This backup contains an invalid game. No games were imported.");
    }
    return [key, {
      status: entry.status,
      userRating: Number.isInteger(entry.userRating) && entry.userRating >= 1 && entry.userRating <= 5 ? entry.userRating : 0,
      notes: typeof entry.notes === "string" ? entry.notes : "",
      importedNotes: [...new Set(textList(entry.importedNotes))],
      addedAt: Number.isFinite(entry.addedAt) ? entry.addedAt : Date.now(),
      game: {
        id: game.id, name: game.name,
        year: Number.isInteger(game.year) ? game.year : null,
        rating: Number.isFinite(game.rating) ? game.rating : 0,
        metacritic: Number.isFinite(game.metacritic) ? game.metacritic : null,
        added: Number.isFinite(game.added) ? game.added : 0,
        ratingsCount: Number.isFinite(game.ratingsCount) ? game.ratingsCount : 0,
        genres: textList(game.genres), tags: textList(game.tags), platforms: textList(game.platforms),
        esrb: ["E", "E10", "T", "M", "AO"].includes(game.esrb) ? game.esrb : null,
        players: typeof game.players === "string" || Number.isFinite(game.players) ? game.players : null,
        image: webUrl(game.image) || null,
        wiki: typeof game.wiki === "string" ? game.wiki : undefined,
        slug: typeof game.slug === "string" ? game.slug : undefined,
        website: webUrl(game.website),
        storeUrls: textList(game.storeUrls).map(webUrl).filter(Boolean)
      }
    }];
  });
}

function mergeLibraryBackup(incoming) {
  const merged = { ...state.shelves };
  const byGame = new Map(Object.entries(merged).map(([key, entry]) => [coverKey(entry.game), key]));
  let added = 0, matched = 0, conflicts = 0;

  for (const [key, entry] of incoming) {
    const identity = coverKey(entry.game);
    const match = byGame.get(identity);
    if (match !== undefined) {
      const current = merged[match];
      const notes = current.notes || entry.notes;
      const importedNotes = [...new Set([
        ...(current.importedNotes || []), ...entry.importedNotes, entry.notes
      ])].filter(note => note && note !== notes);
      merged[match] = { ...current, notes, importedNotes, userRating: current.userRating || entry.userRating };
      matched++;
    } else if (Object.hasOwn(merged, key)) {
      conflicts++;
    } else {
      merged[key] = entry;
      byGame.set(identity, key);
      added++;
    }
  }
  return { merged, added, matched, conflicts };
}

async function importLibrary(file) {
  if (!file) return;
  const status = document.getElementById("backup-status");
  try {
    const { merged, added, matched, conflicts } = mergeLibraryBackup(readLibraryBackup(JSON.parse(await file.text())));
    if (!(await persist(merged))) {
      status.textContent = "Could not save the import on this device. Keep your backup file.";
      return;
    }
    state.shelves = merged;
    renderLibrary();
    refreshTaste();
    status.textContent = `Imported ${added} new, ${matched} already in Library.${conflicts ? ` ${conflicts} ID conflicts skipped. Keep the backup for those entries.` : ""}`;
  } catch (error) {
    status.textContent = error instanceof SyntaxError ? "This file is not a valid WebLibrary backup." : error.message;
  }
}

// Direct links for the bundled catalog, followed by links supplied by the live catalog.
const STEAM_APP_IDS = {
  2: 1245620, 3: 413150, 4: 1145360, 5: 620, 6: 1426210, 7: 367520, 8: 728880,
  9: 374320, 10: 504230, 14: 268910, 15: 292030, 16: 105600, 17: 39140, 18: 613830,
  21: 254700, 23: 632470, 24: 1086940, "-1": 2001120, "-2": 1225570, "-3": 1641700,
  "-5": 965680, "-6": 1361510, "-7": 553420, "-8": 1055540, "-9": 972660, "-10": 1599660,
  "-11": 242550, "-12": 252110, "-13": 253230, "-14": 753640, "-15": 1868140,
  "-16": 1599600, "-17": 1244090
};
const NINTENDO_SLUGS = {
  1: "the-legend-of-zelda-breath-of-the-wild-switch", 13: "super-mario-odyssey-switch",
  22: "animal-crossing-new-horizons-switch", "-4": "super-mario-bros-wonder-switch",
  "-18": "kirby-and-the-forgotten-land-switch", "-19": "super-mario-party-jamboree-switch",
  "-20": "the-legend-of-zelda-links-awakening-switch"
};
const OTHER_LINKS = {
  11: ["Minecraft official store", "https://www.minecraft.net/en-us/store/minecraft-java-bedrock-edition-pc"],
  12: ["Steam · Master Chief Collection", "https://store.steampowered.com/app/976730/"],
  19: ["Steam · 30th Anniversary Collection", "https://store.steampowered.com/app/586200/"],
  20: ["Steam · Sonic Origins collection", "https://store.steampowered.com/app/1794960/"]
};
const STARTER_ABOUT = {
  1: "Explore an open Hyrule, solve shrines, and make your own route toward the castle.",
  2: "Explore the Lands Between and experiment with weapons, spells, and character builds against demanding bosses.",
  3: "Grow a farm, mine, fish, and get to know the people of Pelican Town. You can share the farm in co-op.",
  4: "Fight your way out of the Underworld in short runs. New weapons, boons, and conversations carry the story forward.",
  5: "Solve test chambers by placing portals. The co-op campaign has separate puzzles built for two players.",
  6: "Two players use different abilities to solve puzzles and navigate platforming challenges together.",
  7: "Explore an interconnected underground kingdom, unlock movement abilities, and take on precise boss fights.",
  8: "Run kitchens together while ingredients, orders, and the kitchen itself get in the way.",
  9: "Explore interconnected areas and master deliberate combat against enemies and bosses.",
  10: "Climb a mountain through short precision-platforming rooms. Assist options let you adjust the challenge.",
  11: "Gather materials, build, and explore a procedurally generated world in Survival or Creative mode.",
  12: "Fight through the original Halo campaign. On Steam it is offered through the Master Chief Collection.",
  13: "Explore colorful kingdoms, collect Power Moons, and use Cappy to take control of enemies and objects.",
  14: "Learn boss patterns and dodge projectiles in a hand-drawn run-and-gun game with local co-op.",
  15: "Follow Geralt through monster contracts and story quests where decisions can change what happens next.",
  16: "Mine, build, and craft in a side-scrolling world. Defeating bosses unlocks new stages of progression.",
  17: "Follow Cloud and his allies across a story-driven role-playing adventure. This is the original game.",
  18: "Travel between eras in a turn-based role-playing adventure and see how events in one age change another.",
  19: "Learn character moves and spacing in one-on-one arcade fights. The linked collection includes several Street Fighter II versions.",
  20: "Race and jump through side-scrolling stages, collecting rings and fighting Dr. Eggman. Sonic Origins includes the original game.",
  21: "Survive an action-horror campaign as Leon Kennedy. This listing is for the original game.",
  22: "Build an island community at your own pace through decorating, collecting, fishing, and visiting neighbors.",
  23: "Investigate a murder through conversations and choices that reflect the skills and personality you give your detective.",
  24: "Build a party, explore a branching fantasy story, and fight tactical turn-based battles.",
  "-1": "Two players alternate between fantasy and science-fiction worlds in a co-op adventure with changing abilities.",
  "-2": "Two yarn characters work together to swing, climb, and solve environmental puzzles.",
  "-3": "Move furniture with a team through obstacle-filled levels where coordination and timing matter.",
  "-4": "Explore side-scrolling Mario stages together. Wonder Flowers change the rules of individual levels.",
  "-5": "Throw boomerangs in quick local matches where positioning, timing, and power-ups decide the round.",
  "-6": "Fight waves of enemies in an arcade-style beat ’em up, with team attacks and several characters to choose from.",
  "-7": "Explore ruins as a fox, piece together an in-game manual, and learn the rules of a puzzle-filled world.",
  "-8": "Explore a small island, take breaks for side activities, and collect feathers to reach its summit.",
  "-9": "Build and manage a ferry, grow resources, and guide passengers through their stories.",
  "-10": "Play through 3D platforming stages, including levels where teamwork helps you solve obstacles.",
  "-11": "Run, jump, and time your movements through colorful stages, including levels built around music.",
  "-12": "Share control of a spaceship by running between its weapons, shields, and engines.",
  "-13": "Explore open 3D platforming levels, collect Time Pieces, and unlock hats with different abilities.",
  "-14": "Explore a small solar system in a time loop and learn how its mysteries fit together.",
  "-15": "Dive for ingredients by day and run a sushi restaurant at night, with upgrades and new areas along the way.",
  "-16": "Cook and serve customers together, change your restaurant layout, and build a different run each time.",
  "-17": "Explore a pixel-art fantasy world and use timed inputs in turn-based battles.",
  "-18": "Explore 3D stages as Kirby and use copy abilities to solve puzzles. A second player can join as Bandana Waddle Dee.",
  "-19": "Play board-game rounds and minigames with friends, or choose a shorter mode for quick sessions.",
  "-20": "Explore Koholint Island, solve dungeon puzzles, and find the instruments that can wake the Wind Fish."
};
const STORE_NAMES = {
  "store.steampowered.com": "Steam", "www.gog.com": "GOG", "store.epicgames.com": "Epic Games Store",
  "store.playstation.com": "PlayStation Store", "www.nintendo.com": "Nintendo eShop",
  "www.xbox.com": "Xbox Store", "www.microsoft.com": "Microsoft Store",
  "apps.apple.com": "App Store", "play.google.com": "Google Play"
};

function starterFor(game) {
  return SAMPLE.find(entry => coverKey(entry) === coverKey(game));
}

function starterStoreLink(game) {
  const entry = starterFor(game);
  if (!entry) return null;
  const id = entry.id;
  if (STEAM_APP_IDS[id]) return ["Steam", `https://store.steampowered.com/app/${STEAM_APP_IDS[id]}/`];
  if (NINTENDO_SLUGS[id]) return ["Nintendo eShop", `https://www.nintendo.com/us/store/products/${NINTENDO_SLUGS[id]}/`];
  return OTHER_LINKS[id];
}

function fallbackStore(game) {
  const name = encodeURIComponent(game.name);
  if (famMatch(game, "PC")) return ["Search Steam", `https://store.steampowered.com/search/?term=${name}`];
  if (famMatch(game, "PlayStation")) return ["Search PlayStation Store", `https://store.playstation.com/en-us/search/${name}`];
  if (famMatch(game, "Nintendo")) return ["Search Nintendo eShop", `https://www.nintendo.com/us/search/#q=${name}`];
  if (famMatch(game, "Xbox")) return ["Search Xbox", `https://www.xbox.com/en-US/search/results?q=${name}`];
  if (famMatch(game, "Android")) return ["Search Google Play", `https://play.google.com/store/search?q=${name}&c=apps`];
  if (game.slug) return ["View on RAWG", `https://rawg.io/games/${encodeURIComponent(game.slug)}`];
  return ["Find on RAWG", `https://rawg.io/search?query=${name}`];
}

const gameInfoCache = new Map();

function gameStoreLinks(game, details = {}) {
  const links = new Map();
  for (const value of [...(details.storeUrls || []), ...(game.storeUrls || [])]) {
    const url = webUrl(value);
    if (url) {
      const host = new URL(url).hostname;
      links.set(url, STORE_NAMES[host] || host.replace(/^www\./, ""));
    }
  }
  const starter = starterStoreLink(game);
  if (starter && ![...links.values()].some(label => label === starter[0])) links.set(starter[1], starter[0]);
  const official = webUrl(details.website || game.website);
  if (official && !links.has(official)) links.set(official, "Official site");
  if (!links.size) {
    const [label, url] = fallbackStore(game);
    links.set(url, label);
  }
  return [...links].sort((a, b) => Number(b[1] === "Steam") - Number(a[1] === "Steam")).map(([url,label]) =>
    `<a class="chip store-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`
  ).join("");
}

async function fetchGameInfo(game) {
  if (!game.slug && starterFor(game)?.id === game.id) return {};
  const url = catalogURL({ game: game.id });
  if (!url) return {};
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (!response.ok) return {};
    const data = await response.json();
    const description = String(data.description_raw || data.description || "").replace(/<[^>]+>/g, "").trim();
    return {
      description: description.length > 1400 ? description.slice(0, 1400).trim() + "…" : description,
      website: webUrl(data.website),
      storeUrls: Array.isArray(data.store_urls) ? data.store_urls : []
    };
  } catch {
    return {};
  }
}

async function loadGameInfo(game) {
  const key = `${state.dataSourceUrl}:${game.id}:${coverKey(game)}`;
  if (!gameInfoCache.has(key)) gameInfoCache.set(key, fetchGameInfo(game));
  const details = await gameInfoCache.get(key);
  if (state.detailGame !== game) return;
  const description = document.getElementById("descbody");
  const links = document.getElementById("game-stores");
  if (description) description.textContent = details.description || game._desc || STARTER_ABOUT[starterFor(game)?.id] ||
    [game.genres.join(" · "), game.platforms.slice(0, 5).join(", ")].filter(Boolean).join("\n") ||
    "Game details are unavailable.";
  if (links) links.innerHTML = gameStoreLinks(game, details);
}

// Wallpaper preferences are small. The selected photo or video stays in IndexedDB.
const WALLPAPER_MODES = {
  off: "Theme only", aurora: "Aurora", ember: "Ember glow", ocean: "Deep sea", stars: "Starfield", upload: "My wallpaper"
};
const wallpaper = { scene: "off", tint: "#8abbd4", dim: 46, motion: "normal" };
const WALLPAPER_SPEED = { still: 0, slow: 0.6, normal: 1, fast: 1.5 };
let wallpaperFile = null;
let wallpaperUrl = "";
let wallpaperDbPromise;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function openWallpaperDb() {
  if (!wallpaperDbPromise) wallpaperDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open("weblib-wallpaper", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("media");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return wallpaperDbPromise;
}

async function wallpaperData(action, value) {
  const database = await openWallpaperDb();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("media", action === "get" ? "readonly" : "readwrite");
    const media = tx.objectStore("media");
    const request = action === "put" ? media.put(value, "wallpaper") : media[action]("wallpaper");
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error || new Error("Wallpaper storage failed"));
  });
}

function setWallpaperFile(file) {
  if (wallpaperUrl) URL.revokeObjectURL(wallpaperUrl);
  wallpaperFile = file;
  wallpaperUrl = file ? URL.createObjectURL(file) : "";
}

function applyWallpaper() {
  const background = document.getElementById("wallpaper");
  const scene = wallpaper.scene === "upload" && !wallpaperFile ? "off" : wallpaper.scene;
  const speed = reducedMotion.matches ? 0 : WALLPAPER_SPEED[wallpaper.motion];
  background.dataset.scene = scene;
  background.dataset.paused = String(!speed || document.hidden);
  background.style.setProperty("--wall-tint", wallpaper.tint);
  background.style.setProperty("--wall-dim", wallpaper.dim / 100);
  background.style.setProperty("--wall-duration", (speed ? 27 / speed : 27) + "s");

  const activeUrl = scene === "upload" ? wallpaperUrl : "";
  if (background.dataset.media !== activeUrl) {
    background.replaceChildren();
    background.dataset.media = activeUrl;
    if (activeUrl) {
      const video = wallpaperFile.type.startsWith("video/");
      const media = document.createElement(video ? "video" : "img");
      media.src = activeUrl;
      if (video) {
        media.defaultMuted = true;
        media.muted = true;
        media.loop = true;
        media.playsInline = true;
        media.preload = "metadata";
      } else {
        media.alt = "";
      }
      media.addEventListener("error", () => {
        document.getElementById("wallpaper-status").textContent = "This browser could not display the file.";
      });
      background.append(media);
    }
  }
  const video = background.querySelector("video");
  if (video) {
    video.playbackRate = speed || 1;
    if (speed && !document.hidden) video.play().catch(() => {});
    else video.pause();
  }
}

function renderWallpaperControls() {
  const modes = document.getElementById("wallpaper-modes");
  modes.innerHTML = Object.entries(WALLPAPER_MODES).filter(([key]) => key !== "upload" || wallpaperFile).map(([key,label]) =>
    `<button type="button" class="wall-tile" data-wall="${key}" aria-pressed="${key === wallpaper.scene}">
        <span class="wall-swatch"></span>${label}</button>`
  ).join("");
  document.getElementById("wallpaper-remove").hidden = !wallpaperFile;
  document.getElementById("wallpaper-tint").value = wallpaper.tint;
  document.getElementById("wallpaper-dim").value = wallpaper.dim;
  document.getElementById("wallpaper-motion").value = wallpaper.motion;
}

async function saveWallpaperSettings() {
  if (!(await store.set("weblib:wallpaper", JSON.stringify(wallpaper)))) {
    document.getElementById("wallpaper-status").textContent = "This browser could not save your wallpaper settings.";
  }
}

async function useWallpaper(file) {
  if (!file) return;
  const status = document.getElementById("wallpaper-status");
  if (!/^(image|video)\//.test(file.type)) {
    status.textContent = "Choose a photo or video file.";
    return;
  }
  try {
    await wallpaperData("put", file);
    setWallpaperFile(file);
    wallpaper.scene = "upload";
    status.textContent = "Wallpaper saved on this device.";
    renderWallpaperControls();
    applyWallpaper();
    await saveWallpaperSettings();
  } catch {
    status.textContent = "This file could not be saved. Try another photo or a shorter video.";
  }
}

async function removeWallpaper() {
  const status = document.getElementById("wallpaper-status");
  try {
    await wallpaperData("delete");
    setWallpaperFile(null);
    if (wallpaper.scene === "upload") wallpaper.scene = "off";
    status.textContent = "";
    renderWallpaperControls();
    applyWallpaper();
    await saveWallpaperSettings();
  } catch {
    status.textContent = "Could not remove the wallpaper on this device.";
  }
}

async function loadWallpaper() {
  try {
    const saved = JSON.parse(await store.get("weblib:wallpaper"));
    if (saved && Object.hasOwn(WALLPAPER_MODES, saved.scene)) wallpaper.scene = saved.scene;
    if (saved && /^#[a-f\d]{6}$/i.test(saved.tint)) wallpaper.tint = saved.tint;
    if (saved && Number.isInteger(saved.dim)) wallpaper.dim = Math.max(15, Math.min(85, saved.dim));
    if (saved && Object.hasOwn(WALLPAPER_SPEED, saved.motion)) wallpaper.motion = saved.motion;
    const file = await wallpaperData("get");
    if (file instanceof Blob) setWallpaperFile(file);
  } catch {}
  renderWallpaperControls();
  applyWallpaper();
}

// A round is local to the current tab. Only the player holding the phone sees a card.
const IMPOSTER_WORDS = {
  "Any category": [],
  "Around the house": [
    "Backpack", "Blanket", "Bookshelf", "Candle", "Doorbell",
    "Flashlight", "Laundry basket", "Mirror", "Pillow", "Remote control",
    "Shower curtain", "Toothbrush", "Umbrella", "Vacuum", "Alarm clock",
    "Bath mat", "Blender", "Broom", "Can opener", "Ceiling fan",
    "Coat hanger", "Coffee maker", "Cutting board", "Dish rack", "Doormat",
    "Duvet", "Extension cord", "Flowerpot", "Frying pan", "Hand soap",
    "Ironing board", "Kettle", "Lampshade", "Measuring cup", "Microwave",
    "Nightstand", "Oven mitt", "Paper towel", "Picture frame", "Plunger",
    "Power strip", "Refrigerator", "Rolling pin", "Showerhead", "Sofa",
    "Sponge", "Step stool", "Tape measure", "Toaster", "Window blinds",
  ],
  "Food": [
    "Avocado", "Bagel", "Barbecue", "Boba", "Burrito",
    "Cheesecake", "Falafel", "French fries", "Garlic bread", "Hot chocolate",
    "Ice cream", "Lasagna", "Pancakes", "Pizza", "Popcorn",
    "Sushi", "Watermelon", "Apple pie", "Baklava", "Breakfast cereal",
    "Brownie", "Chicken nuggets", "Cinnamon roll", "Corn dog", "Cotton candy",
    "Croissant", "Dumplings", "Fried rice", "Grilled cheese", "Guacamole",
    "Hamburger", "Hummus", "Lemonade", "Mac and cheese", "Milkshake",
    "Mozzarella sticks", "Nachos", "Oatmeal", "Onion rings", "Pickles",
    "Pretzel", "Quesadilla", "Ramen", "Shawarma", "Spaghetti",
    "Spring rolls", "Strawberry", "Tacos", "Waffle", "Yogurt",
  ],
  "Places": [
    "Airport", "Amusement park", "Aquarium", "Arcade", "Beach",
    "Campground", "Coffee shop", "Farmers market", "Library", "Movie theater",
    "Museum", "Skate park", "Train station", "Zoo", "Art gallery",
    "Bakery", "Bank", "Barbershop", "Bowling alley", "Bus stop",
    "Car wash", "Classroom", "Concert hall", "Dentist office", "Drive-in theater",
    "Fire station", "Flea market", "Gas station", "Grocery store", "Gym",
    "Hospital", "Hotel lobby", "Ice rink", "Laundromat", "Lighthouse",
    "Mall", "National park", "Playground", "Police station", "Post office",
    "Rooftop", "Science fair", "Stadium", "Swimming pool", "Thrift store",
    "Toy store", "Water park", "Wedding hall", "Observatory", "Bookstore",
  ],
  "Video games": [
    "Checkpoint", "Controller", "Crafting table", "Dungeon", "Final boss",
    "Fishing mini-game", "Health potion", "Inventory", "Jump scare", "Loot chest",
    "Minecraft", "Portal", "Puzzle room", "Save point", "Split screen",
    "Super Mario", "Achievement", "Boss rush", "Character creator", "Cheat code",
    "Co-op campaign", "Cutscene", "Double jump", "Elden Ring", "Experience points",
    "Fall damage", "Fast travel", "Game Over", "Golden ring", "High score",
    "Item shop", "Kart race", "Leaderboard", "Loading screen", "Majora’s Mask",
    "Mana", "Mini-map", "New Game Plus", "Ocarina of Time", "Open world",
    "Pause menu", "Player two", "Power-up", "Respawn", "Secret level",
    "Side quest", "Speedrun", "Stardew Valley", "Tutorial", "Extra life",
  ],
  "Animals": [
    "Alpaca", "Chameleon", "Dolphin", "Elephant", "Flamingo",
    "Husky", "Jellyfish", "Octopus", "Penguin", "Raccoon",
    "Sea turtle", "Sloth", "Snow leopard", "Woodpecker", "Alligator",
    "Ant", "Armadillo", "Bald eagle", "Bat", "Beaver",
    "Bumblebee", "Butterfly", "Camel", "Capybara", "Cheetah",
    "Clownfish", "Cobra", "Crab", "Deer", "Eagle owl",
    "Fox", "Giraffe", "Goat", "Gorilla", "Hedgehog",
    "Hippopotamus", "Kangaroo", "Koala", "Lion", "Lobster",
    "Meerkat", "Moose", "Ostrich", "Panda", "Parrot",
    "Peacock", "Polar bear", "Shark", "Walrus", "Zebra",
  ],
  "Sports & games": [
    "Baseball", "Basketball", "Bowling", "Boxing", "Capture the flag",
    "Chess", "Cricket", "Darts", "Dodgeball", "Double Dutch",
    "Flag football", "Frisbee", "Golf", "Gymnastics", "Handball",
    "Hide and seek", "Hockey", "Hopscotch", "Hula hoop", "Jenga",
    "Kickball", "Lacrosse", "Limbo", "Long jump", "Mini golf",
    "Obstacle course", "Pickleball", "Ping-pong", "Pool table", "Relay race",
    "Rock climbing", "Roller derby", "Rugby", "Sack race", "Skateboard trick",
    "Ski jumping", "Snowboarding", "Soccer", "Softball", "Sprint",
    "Surfing", "Table football", "Tag", "Tennis", "Trampoline",
    "Tug of war", "Volleyball", "Water polo", "Wrestling", "Yo-yo contest",
  ],
  "Movies & TV": [
    "Aladdin", "Avatar", "Batman", "Bluey", "Cinderella",
    "Finding Nemo", "Frozen", "Godzilla", "Harry Potter", "Home Alone",
    "Inside Out", "Jurassic Park", "Kung Fu Panda", "Lilo & Stitch", "Monsters, Inc.",
    "Moana", "Paddington", "Pokémon", "Ratatouille", "Shrek",
    "Spider-Man", "SpongeBob SquarePants", "Star Wars", "Stranger Things", "The Incredibles",
    "The Lion King", "The Lord of the Rings", "The Office", "The Simpsons", "Toy Story",
    "WALL-E", "Willy Wonka", "Zootopia", "Action hero", "Animated short",
    "Audition", "Bloopers", "Cameo", "Cliffhanger", "Costume designer",
    "Green screen", "Movie trailer", "Opening credits", "Plot twist", "Post-credits scene",
    "Reality show", "Sitcom", "Soundtrack", "Stunt double", "Voice actor",
  ],
  "Jobs": [
    "Airline pilot", "Architect", "Astronaut", "Baker", "Barber",
    "Bus driver", "Carpenter", "Cashier", "Chef", "Coach",
    "Construction worker", "Delivery driver", "Dentist", "Detective", "Doctor",
    "Electrician", "Farmer", "Firefighter", "Florist", "Game designer",
    "Gardener", "Hairdresser", "Illustrator", "Interpreter", "Journalist",
    "Judge", "Lifeguard", "Mechanic", "Meteorologist", "Museum guide",
    "Nurse", "Optician", "Park ranger", "Photographer", "Plumber",
    "Police officer", "Postal worker", "Printmaker", "Race car driver", "Referee",
    "Scientist", "Security guard", "Tailor", "Teacher", "Tour guide",
    "Train conductor", "Translator", "Veterinarian", "Video editor", "Zookeeper",
  ],
  "Hobbies": [
    "Baking cookies", "Birdwatching", "Building a model", "Calligraphy", "Camping",
    "Card tricks", "Collecting coins", "Color by number", "Crocheting", "Crossword puzzle",
    "Dancing", "Drawing comics", "Fishing", "Flower arranging", "Gardening",
    "Geocaching", "Hiking", "Jigsaw puzzle", "Journaling", "Karaoke",
    "Kite flying", "Knitting", "Making friendship bracelets", "Origami", "Painting",
    "Paper airplane", "Playing guitar", "Poetry", "Pottery", "Puzzle hunt",
    "Reading", "Rock collecting", "Scrapbooking", "Sewing", "Sketching",
    "Soap making", "Stargazing", "Stop-motion", "Sudoku", "Thrifting",
    "Trainspotting", "Ukulele", "Upcycling", "Video blogging", "Watercolor",
    "Whittling", "Wildlife photography", "Woodworking", "Yoga", "Zine making",
  ],
  "Nature & space": [
    "Asteroid", "Aurora", "Black hole", "Blizzard", "Boulder",
    "Canyon", "Cave", "Cloud", "Comet", "Coral reef",
    "Crater", "Desert", "Dune", "Earthquake", "Eclipse",
    "Forest", "Fossil", "Glacier", "Grassland", "Hail",
    "Hot spring", "Iceberg", "Island", "Lagoon", "Lake",
    "Lightning", "Meteor shower", "Milky Way", "Moon", "Moss",
    "Mountain", "Mudslide", "Night sky", "Oak tree", "Ocean",
    "Pinecone", "Planet", "Rainbow", "River", "Sandstorm",
    "Satellite", "Snowflake", "Solar flare", "Space station", "Sunflower",
    "Thunderstorm", "Tide pool", "Tornado", "Volcano", "Waterfall",
  ],
  "Travel & transport": [
    "Baggage claim", "Bicycle", "Cable car", "Car ferry", "Carpool",
    "Commuter train", "Cruise ship", "Customs", "Departure gate", "Electric scooter",
    "Express lane", "Food truck", "Forklift", "Freight train", "Gondola",
    "Helicopter", "High-speed rail", "Hitchhiking", "Hot air balloon", "Jet ski",
    "Kayak", "Luggage tag", "Metro card", "Motorboat", "Motorcycle",
    "Night bus", "Overhead bin", "Passport", "Pickup truck", "Rental car",
    "Rickshaw", "Road map", "Road trip", "Roundabout", "Sailboat",
    "School bus", "Seat belt", "Shuttle bus", "Skateboard", "Sleeper train",
    "Speed bump", "Streetcar", "Suitcase", "Taxi meter", "Tow truck",
    "Traffic jam", "Traffic light", "Tricycle", "Turn signal", "Window seat",
  ],
  "Everyday tech": [
    "Airplane mode", "Alarm app", "App store", "Autocorrect", "Barcode",
    "Battery pack", "Bluetooth", "Calculator", "Camera roll", "Charging cable",
    "Cloud storage", "Computer mouse", "Contactless payment", "Dark mode", "Desktop wallpaper",
    "Digital clock", "E-book reader", "Earbuds", "Emoji", "Face unlock",
    "Fingerprint sensor", "Fitness tracker", "GPS", "Group chat", "Headphones",
    "Keyboard", "Laptop", "Location pin", "Mechanical keyboard", "Microphone",
    "Music playlist", "Notification", "Password", "Phone case", "Photo filter",
    "Podcast", "Printer", "QR code", "Screen recording", "Screenshot",
    "Search engine", "Smart speaker", "Smartwatch", "Spam folder", "Touchscreen",
    "USB drive", "Video call", "Voice memo", "Webcam", "Wi-Fi router",
  ],
};
const imposter = { stage: "setup", players: 4, category: "Any category", names: [], namesText: "", turn: 0, revealed: false, word: "", mole: -1, first: 0 };
let lastImposterWord = "";
const playerName = index => imposter.names[index] || `Player ${index + 1}`;
const randomChoice = items => items[Math.floor(Math.random() * items.length)];

function readImposterSetup(form) {
  const values = new FormData(form);
  const players = Number(values.get("players"));
  const namesText = String(values.get("names") || "");
  return { players, category: values.get("category"), namesText, names: namesText.split(/\r?\n/).map(name => name.trim()).filter(Boolean) };
}

function startImposter(event) {
  event.preventDefault();
  const setup = readImposterSetup(event.currentTarget);
  const notice = document.getElementById("imposter-notice");
  if (!Number.isSafeInteger(setup.players) || setup.players < 4) {
    notice.textContent = "Enter at least four players.";
    return;
  }
  if (setup.names.length > setup.players) {
    notice.textContent = "There are more names than players.";
    return;
  }
  const category = Object.hasOwn(IMPOSTER_WORDS, setup.category) ? setup.category : "Any category";
  const words = category === "Any category" ? Object.values(IMPOSTER_WORDS).flat() : IMPOSTER_WORDS[category];
  const word = randomChoice(words.filter(candidate => candidate !== lastImposterWord));
  lastImposterWord = word;
  Object.assign(imposter, setup, { category, stage: "pass", turn: 0, revealed: false, word,
    mole: Math.floor(Math.random() * setup.players), first: Math.floor(Math.random() * setup.players) });
  renderImposter(true);
}

function hideImposterSecret() {
  if (imposter.stage !== "pass" || !imposter.revealed) return;
  imposter.revealed = false;
  renderImposter();
}

function imposterPass() {
  if (imposter.stage !== "pass") return;
  if (!imposter.revealed) imposter.revealed = true;
  else {
    imposter.revealed = false;
    imposter.turn++;
    if (imposter.turn === imposter.players) imposter.stage = "clues";
  }
  renderImposter(true);
}

function renderImposter(focus = false) {
  const root = document.getElementById("imposter");
  let content;
  if (imposter.stage === "setup") {
    content = `<div class="party-card">
      <h2>Imposter</h2><p>Pass one phone around. Everyone gets the same secret word except one player.</p>
      <form onsubmit="startImposter(event)">
        <div class="party-options">
          <div><label for="imposter-players">Players</label><input id="imposter-players" name="players" type="number" inputmode="numeric" min="4" step="1" value="${imposter.players}" required></div>
          <div><label for="imposter-category">Word category</label><select id="imposter-category" name="category">${Object.keys(IMPOSTER_WORDS).map(category => `<option ${imposter.category === category ? "selected" : ""}>${category}</option>`).join("")}</select></div>
        </div>
        <details class="fold"${imposter.namesText ? " open" : ""}><summary>Player names (optional)</summary>
          <textarea name="names" aria-label="Player names, one per line" placeholder="One name per line">${esc(imposter.namesText)}</textarea>
        </details>
        <p id="imposter-notice" class="local-status" role="alert"></p>
        <button type="submit" class="party-primary">Start round</button>
      </form></div>`;
  } else if (imposter.stage === "pass") {
    const mole = imposter.turn === imposter.mole;
    const shown = imposter.revealed;
    content = `<div class="party-card party-pass">
      <p class="party-progress">Player ${imposter.turn + 1} of ${imposter.players}</p>
      <h2>${shown ? esc(playerName(imposter.turn)) : "Pass to " + esc(playerName(imposter.turn))}</h2>
      ${shown ? `<div class="secret-card ${mole ? "is-mole" : ""}"><small>${mole ? "Your role" : "Secret word"}</small>
        <strong>${mole ? "Imposter" : esc(imposter.word)}</strong>
        <span>${mole ? "Listen to the clues and try to blend in." : "Give a hint without saying the word."}</span></div>`
        : '<div class="secret-card is-hidden" aria-hidden="true">•••</div><p>Make sure only this player can see the screen.</p>'}
      <button type="button" class="party-primary" onclick="imposterPass()">${shown ? "Hide and pass" : "Reveal my card"}</button>
    </div>`;
  } else if (imposter.stage === "clues") {
    content = `<div class="party-card party-pass"><h2>Give your clues</h2>
      <p><strong>${esc(playerName(imposter.first))}</strong> goes first. Go around once, give one hint each, then vote on who you think is the Imposter.</p>
      <button type="button" class="party-primary" onclick="imposter.stage='results';renderImposter(true)">Reveal the Imposter</button></div>`;
  } else {
    content = `<div class="party-card party-pass"><h2>${esc(playerName(imposter.mole))} was the Imposter</h2>
      <p>The secret word was <strong>${esc(imposter.word)}</strong>.</p>
      <button type="button" class="party-primary" onclick="imposter.stage='setup';renderImposter(true)">Play another round</button></div>`;
  }
  root.innerHTML = content + (imposter.stage !== "setup" && imposter.stage !== "results" ?
    '<button type="button" class="party-reset" onclick="imposter.stage=\'setup\';imposter.revealed=false;renderImposter(true)">End round</button>' : "");
  if (focus) root.querySelector(".party-primary")?.focus({ preventScroll: true });
}

function initExtras() {
  const backupInput = document.getElementById("backup-import");
  backupInput.addEventListener("change", () => {
    importLibrary(backupInput.files[0]);
    backupInput.value = "";
  });
  const wallpaperInput = document.getElementById("wallpaper-file");
  wallpaperInput.addEventListener("change", () => {
    useWallpaper(wallpaperInput.files[0]);
    wallpaperInput.value = "";
  });
  document.getElementById("wallpaper-modes").addEventListener("click", event => {
    const option = event.target.closest("[data-wall]");
    if (!option) return;
    wallpaper.scene = option.dataset.wall;
    renderWallpaperControls();
    applyWallpaper();
    saveWallpaperSettings();
  });
  for (const [id,key] of [["wallpaper-tint","tint"],["wallpaper-dim","dim"],["wallpaper-motion","motion"]]) {
    const field = document.getElementById(id);
    field.addEventListener("input", () => {
      wallpaper[key] = key === "dim" ? Number(field.value) : field.value;
      applyWallpaper();
    });
    field.addEventListener("change", saveWallpaperSettings);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hideImposterSecret();
    applyWallpaper();
  });
  reducedMotion.addEventListener("change", applyWallpaper);
  loadWallpaper();
}
