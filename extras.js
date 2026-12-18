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
        upcoming: game.upcoming===true,exclusive:game.exclusive===true,
        steam: Number.isSafeInteger(game.steam)&&game.id===10000000000+game.steam ? game.steam : undefined,
        positive: Number.isFinite(game.positive)?game.positive:null,
        released: /^\d{4}-\d{2}-\d{2}$/.test(game.released)?game.released:null,
        retro: Number.isSafeInteger(game.retro) && game.retro>0 ? game.retro : undefined,
        credits: textList(game.credits),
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
  if (official && !links.has(official)) links.set(official, game.upcoming?"Release details · Game Informer":"Official site");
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
  if(game.upcoming||game.exclusive)return {};
  if(game.steam&&game._desc)return {description:game._desc};
  const url = catalogURL(game.steam?{steam:game.steam}:{ game: game.id });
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
const IMPOSTER_CATEGORY_HINTS = {
  "Around the house": "Daily routine",
  Food: "On the menu",
  Places: "Meet me there",
  "Video games": "Play",
  Animals: "Instinct",
  "Sports & games": "Practice",
  "Movies & TV": "Scene",
  Jobs: "On the clock",
  Hobbies: "Unwind",
  "Nature & space": "Wonder",
  "Travel & transport": "On the move",
  "Everyday tech": "Connect"
};

const CUSTOM_PARTY_DECK = "custom-words";
const partyCustomWords = { imposter: [], charades: [] };

function normalizePartyWords(lines) {
  const unique = new Map();
  for (const value of lines) {
    if (typeof value !== "string") continue;
    const word = value.trim();
    const key = word.toLowerCase();
    if (word && !unique.has(key)) unique.set(key, word);
  }
  return [...unique.values()];
}

function readImposterCustomWord(line) {
  const separator = line.indexOf("|");
  if (separator === -1) return { word:line, hint:"" };
  const word = line.slice(0,separator).trim();
  const hint = line.slice(separator+1).trim();
  // Older custom lists could contain a literal pipe.
  if (!word || hint.includes("|") || (hint && hint.split(/\s+/).length>3)) return { word:line, hint:"" };
  return { word, hint };
}

function imposterWordPool(category) {
  if(category===CUSTOM_PARTY_DECK) return partyCustomWords.imposter.map(readImposterCustomWord);
  const categories=category==="Any category"?Object.entries(IMPOSTER_WORDS):[[category,IMPOSTER_WORDS[category]]];
  return categories.flatMap(([name,words])=>words.map(word=>({word,hint:IMPOSTER_CATEGORY_HINTS[name]})));
}

function customPartyWordEditor(game) {
  return `<details class="fold"><summary>Custom words</summary>
    <label for="${game}-custom-words">Write one word or phrase per line.</label>
    ${game==="imposter"?'<p class="help">For an optional category hint, use one to three words after a vertical bar, like <code>Hoodie | Closet</code>.</p>':""}
    <textarea id="${game}-custom-words" rows="4" placeholder="One word per line">${esc(partyCustomWords[game].join("\n"))}</textarea>
    <button type="button" class="chip" data-save-party-words>Save word list</button>
    <p class="local-status" data-party-word-status role="status"></p>
  </details>`;
}

function bindCustomPartyWords(root,game,select) {
  const save = root.querySelector("[data-save-party-words]");
  const field = document.getElementById(`${game}-custom-words`);
  const notice = root.querySelector("[data-party-word-status]");
  save.addEventListener("click",async () => {
    const words = normalizePartyWords(field.value.split(/\r?\n/));
    if(game==="imposter" && words.some(line=>line.includes("|") && readImposterCustomWord(line).word===line)){
      notice.textContent = "Use a word before the vertical bar and up to three hint words after it.";
      return;
    }
    save.disabled = true;
    const saved = await store.set(`weblib:party-words:${game}`,JSON.stringify(words));
    save.disabled = false;
    if(!saved){notice.textContent = "Couldn’t save your words on this device.";return;}
    partyCustomWords[game] = words;
    field.value = words.join("\n");
    const custom = select.querySelector(`option[value="${CUSTOM_PARTY_DECK}"]`);
    custom.disabled = !words.length;
    custom.textContent = `My words · ${words.length}`;
    if(words.length)select.value = CUSTOM_PARTY_DECK;
    else if(select.value === CUSTOM_PARTY_DECK)select.selectedIndex = 0;
    notice.textContent = words.length ? `${words.length} ${words.length===1?"word":"words"} saved. My words is selected.` : "Custom list cleared.";
  });
}

const imposter = { stage: "setup", players: 4, category: "Any category", names: [], namesText: "", turn: 0, revealed: false, word: "", hint: "", hintsEnabled: false, stealEnabled: false, outcome: "", imposters: 1, moles: [], assignedThrough: -1, first: 0 };
let lastImposterWord = "";
const playerName = index => imposter.names[index] || `Player ${index + 1}`;
const randomChoice = items => items[Math.floor(Math.random() * items.length)];

function readImposterSetup(form) {
  const values = new FormData(form);
  const players = Number(values.get("players"));
  const namesText = String(values.get("names") || "");
  return { players, hintsEnabled: values.has("hints"), stealEnabled: values.has("steal"), imposters: Number(values.get("imposters")), category: values.get("category"), namesText, names: namesText.split(/\r?\n/).map(name => name.trim()).filter(Boolean) };
}

function startImposter(event) {
  event.preventDefault();
  const setup = readImposterSetup(event.currentTarget);
  const notice = document.getElementById("imposter-notice");
  if (!Number.isSafeInteger(setup.players) || setup.players < 4) {
    notice.textContent = "Enter at least four players.";
    return;
  }
  if (!Number.isSafeInteger(setup.imposters) || setup.imposters < 1 || setup.imposters >= setup.players) {
    notice.textContent = "Choose at least one imposter and leave one player with the word.";
    return;
  }
  if (setup.names.length > setup.players) {
    notice.textContent = "There are more names than players.";
    return;
  }
  const isCustom = setup.category === CUSTOM_PARTY_DECK;
  const category = isCustom || Object.hasOwn(IMPOSTER_WORDS, setup.category) ? setup.category : "Any category";
  const words = imposterWordPool(category);
  if(!words.length){notice.textContent = "Add at least one custom word first.";return;}
  const choices = words.filter(candidate => candidate.word !== lastImposterWord);
  const { word, hint } = randomChoice(choices.length ? choices : words);
  lastImposterWord = word;
  Object.assign(imposter, setup, { category, stage: "pass", turn: 0, revealed: false, word, hint, outcome: "",
    moles: [], assignedThrough: -1, first: Math.floor(Math.random() * setup.players) });
  renderImposter(true);
}

function hideImposterSecret() {
  if (imposter.stage !== "pass" || !imposter.revealed) return;
  imposter.revealed = false;
  renderImposter();
}

function imposterPass() {
  if (imposter.stage !== "pass") return;
  if (!imposter.revealed) {
    if (imposter.assignedThrough < imposter.turn) {
      const rolesLeft = imposter.imposters - imposter.moles.length;
      const playersLeft = imposter.players - imposter.turn;
      if (Math.random() * playersLeft < rolesLeft) imposter.moles.push(imposter.turn);
      imposter.assignedThrough = imposter.turn;
    }
    imposter.revealed = true;
  }
  else {
    imposter.revealed = false;
    imposter.turn++;
    if (imposter.turn === imposter.players) imposter.stage = "clues";
  }
  renderImposter(true);
}

function revealImposterRoles() {
  if (imposter.stage !== "clues") return;
  imposter.stage = imposter.stealEnabled ? "roles" : "results";
  renderImposter(true);
}

function resolveImposterVote(caught) {
  if (imposter.stage !== "roles") return;
  if (caught) imposter.stage = "steal";
  else {
    imposter.outcome = "escaped";
    imposter.stage = "results";
  }
  renderImposter(true);
}

function normalizeImposterGuess(value) {
  return value.normalize("NFKC").trim().toLowerCase()
    .replace(/[‘’]/g,"'").replace(/[–—]/g,"-").replace(/\s+/g," ");
}

function submitImposterSteal(event) {
  event.preventDefault();
  if (imposter.stage !== "steal") return;
  const guess = String(new FormData(event.currentTarget).get("guess") || "");
  if (!guess.trim()) {
    document.getElementById("imposter-guess-status").textContent = "Type your guess first.";
    return;
  }
  imposter.outcome = normalizeImposterGuess(guess) === normalizeImposterGuess(imposter.word) ? "stolen" : "caught";
  imposter.stage = "results";
  renderImposter(true);
}

function renderImposter(focus = false) {
  const root = document.getElementById("imposter");
  let content;
  if (imposter.stage === "setup") {
    content = `<div class="party-card">
      <h2>Imposter</h2><p>Pass one phone around. Players share a secret word while the imposters try to blend in.</p>
      <form onsubmit="startImposter(event)">
        <div class="party-options">
          <div><label for="imposter-players">Players</label><input id="imposter-players" name="players" type="number" inputmode="numeric" min="4" step="1" value="${imposter.players}" required></div>
          <div><label for="imposter-count">Imposters</label><input id="imposter-count" name="imposters" type="number" inputmode="numeric" min="1" max="${imposter.players-1}" step="1" value="${imposter.imposters}" required></div>
        </div>
        <div class="party-options" style="grid-template-columns:1fr;margin-top:12px">
          <div><label for="imposter-category">Word category</label><select id="imposter-category" name="category">
            ${Object.keys(IMPOSTER_WORDS).map(category => `<option ${imposter.category === category ? "selected" : ""}>${category}</option>`).join("")}
            <option value="${CUSTOM_PARTY_DECK}" ${!partyCustomWords.imposter.length?"disabled":""} ${imposter.category===CUSTOM_PARTY_DECK&&partyCustomWords.imposter.length?"selected":""}>My words · ${partyCustomWords.imposter.length}</option>
          </select></div>
        </div>
        <label class="charades-sound" style="margin-top:12px"><input type="checkbox" name="hints" ${imposter.hintsEnabled?"checked":""}> Give imposters a hint</label>
        <label class="charades-sound" style="margin-top:8px"><input type="checkbox" name="steal" ${imposter.stealEnabled?"checked":""}> Imposter steal</label>
        <p class="help">If caught, the imposters get one shared guess to win by naming the word.</p>
        ${customPartyWordEditor("imposter")}
        <details class="fold"${imposter.namesText ? " open" : ""}><summary>Player names (optional)</summary>
          <textarea name="names" aria-label="Player names, one per line" placeholder="One name per line">${esc(imposter.namesText)}</textarea>
        </details>
        <p id="imposter-notice" class="local-status" role="alert"></p>
        <button type="submit" class="party-primary">Start round</button>
      </form></div>`;
  } else if (imposter.stage === "pass") {
    const mole = imposter.moles.at(-1) === imposter.turn;
    const shown = imposter.revealed;
    content = `<div class="party-card party-pass">
      <p class="party-progress">Player ${imposter.turn + 1} of ${imposter.players}</p>
      <h2>${shown ? esc(playerName(imposter.turn)) : "Pass to " + esc(playerName(imposter.turn))}</h2>
      ${shown ? `<div class="secret-card ${mole ? "is-mole" : ""}"><small>${mole ? "Your role" : "Secret word"}</small>
        <strong>${mole ? "Imposter" : esc(imposter.word)}</strong>
        ${mole&&imposter.hintsEnabled&&imposter.hint?`<span class="imposter-hint">Category hint · <b>${esc(imposter.hint)}</b></span>`:""}
        <span>${mole ? "Listen to the clues and try to blend in." : "Give a hint without saying the word."}</span></div>`
        : '<div class="secret-card is-hidden" aria-hidden="true">•••</div><p>Make sure only this player can see the screen.</p>'}
      <button type="button" class="party-primary" onclick="imposterPass()">${shown ? "Hide and pass" : "Reveal my card"}</button>
    </div>`;
  } else if (imposter.stage === "clues") {
    content = `<div class="party-card party-pass"><h2>Give your clues</h2>
      <p><strong>${esc(playerName(imposter.first))}</strong> goes first. Go around once, give one hint each, then vote on who you think ${imposter.imposters===1?"the Imposter is":"the imposters are"}.</p>
      <button type="button" class="party-primary" onclick="revealImposterRoles()">${imposter.imposters===1?"Reveal the Imposter":"Reveal the imposters"}</button></div>`;
  } else if (imposter.stage === "roles") {
    const names = imposter.moles.map(playerName).join(", ");
    content = `<div class="party-card party-pass"><h2>${imposter.imposters===1?"The imposter":"The imposters"}</h2>
      <p><strong>${esc(names)}</strong></p>
      <p>Did the group catch ${imposter.imposters===1?"the imposter":"the imposters"} in the vote?</p>
      <button type="button" class="party-primary" onclick="resolveImposterVote(true)">Caught · let them guess</button>
      <button type="button" class="chip" style="margin-top:10px" onclick="resolveImposterVote(false)">Escaped · reveal the word</button></div>`;
  } else if (imposter.stage === "steal") {
    content = `<div class="party-card party-pass"><h2>Guess to steal the win</h2>
      <p>${imposter.imposters===1?"The caught imposter gets one guess.":"The caught imposters get one shared guess."} Type the secret word or phrase.</p>
      <form onsubmit="submitImposterSteal(event)">
        <div class="field"><label for="imposter-steal-guess">Secret word or phrase</label>
          <input id="imposter-steal-guess" name="guess" required autocomplete="off" autocapitalize="none" spellcheck="false"></div>
        <p id="imposter-guess-status" class="local-status" role="status"></p>
        <button type="submit" class="party-primary">Lock in guess</button>
      </form></div>`;
  } else {
    const names = imposter.moles.map(playerName);
    const roleReveal = names.length===1 ? `${names[0]} was the Imposter` : "The imposters were…";
    const winner = imposter.outcome === "caught" ? "The group wins!" : names.length===1 ? "The imposter wins!" : "The imposters win!";
    const detail = imposter.outcome === "stolen" ? "They guessed the secret word after being caught." :
      imposter.outcome === "caught" ? "Their guess didn’t match the secret word." : "They made it through the vote.";
    content = `<div class="party-card party-pass"><h2>${esc(imposter.outcome ? winner : roleReveal)}</h2>
      ${imposter.outcome?`<p>${detail}</p>`:""}
      ${names.length>1||imposter.outcome?`<p><strong>${esc(names.join(", "))}</strong></p>`:""}
      <p>The secret word was <strong>${esc(imposter.word)}</strong>.</p>
      <button type="button" class="party-primary" onclick="imposter.stage='setup';renderImposter(true)">Play another round</button></div>`;
  }
  root.innerHTML = content + (imposter.stage !== "setup" && imposter.stage !== "results" ?
    '<button type="button" class="party-reset" onclick="imposter.stage=\'setup\';imposter.revealed=false;renderImposter(true)">End round</button>' : "");
  if (imposter.stage === "setup") {
    const players = document.getElementById("imposter-players");
    const count = document.getElementById("imposter-count");
    players.addEventListener("input",()=>{
      const max=Number(players.value)-1;
      if (!Number.isSafeInteger(max)||max<3)return;
      count.max = max;
      if (Number(count.value)>max)count.value=max;
    });
    bindCustomPartyWords(root,"imposter",document.getElementById("imposter-category"));
  }
  if (focus) root.querySelector(".party-primary")?.focus({ preventScroll: true });
}

async function initExtras() {
  const backupInput = document.getElementById("backup-import");
  backupInput.addEventListener("change", () => {
    importLibrary(backupInput.files[0]);
    backupInput.value = "";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hideImposterSecret();
  });
  await Promise.all(Object.keys(partyCustomWords).map(async game=>{
    try {
      const saved=JSON.parse(await store.get(`weblib:party-words:${game}`));
      if(Array.isArray(saved))partyCustomWords[game]=normalizePartyWords(saved);
    } catch {}
  }));
  if (state.view === "party" && partyGame !== "spectrum") renderPartyGame();
}
