// Original Charades packs supplement the shared Party word library.
const CHARADES_ORIGINAL_DECKS = {
  "Act It Out": [
    "Brushing your teeth", "Opening a stuck jar", "Walking a tightrope", "Sneaking past a guard", "Tying your shoes",
    "Eating a sour lemon", "Chasing a runaway hat", "Carrying a stack of plates", "Painting a fence", "Wrapping a present",
    "Operating a puppet", "Baking a cake", "Mowing the lawn", "Trying on shoes", "Shoveling snow",
    "Washing a car", "Making a snow angel", "Putting up a tent", "Digging a hole", "Peeling a banana",
    "Pushing a shopping cart", "Looking through binoculars", "Doing push-ups", "Walking an invisible dog", "Catching a butterfly",
    "Opening a soda can", "Stepping on a toy", "Wiping a window", "Skipping stones", "Stretching after a nap",
    "Untangling headphones", "Pulling a wagon", "Waving for a taxi", "Changing a tire", "Putting on sunscreen",
    "Juggling oranges", "Splashing in a puddle", "Knocking on a door", "Walking against the wind", "Raking leaves",
    "Dusting a shelf", "Taking a selfie", "Smelling a flower", "Climbing a ladder", "Zipping up a jacket",
    "Picking an apple", "Tasting hot soup", "Vacuuming under a couch", "Making a sandwich", "Trying to catch a falling glass",
  ],
  "Easy for Kids": [
    "Apple", "Balloon", "Teddy bear", "Train", "School backpack",
    "Bubbles", "Crayons", "Sandbox", "Dragon", "Dinosaur",
    "Robot", "Unicorn", "Pirate", "Superhero", "Clown",
    "Birthday cake", "Water bottle", "Rubber duck", "Scrambled eggs", "Rainbow umbrella",
    "Snowman", "Toy blocks", "Crayon box", "Friendship bracelet", "Lunchbox",
    "Ice pop", "Butterfly net", "Rocking horse", "Water slide", "Bubble bath",
    "Swing set", "Sandbox shovel", "Toy car", "Toy drum", "Treasure map",
    "Magic wand", "Kite", "Jump rope", "Building a block tower", "Bedtime story",
    "Whistle", "Bicycle bell", "Sock puppet", "Toy dinosaur", "Play dough",
    "Windmill", "Toy airplane", "Toy boat", "Birthday crown", "Puddle",
  ],
  "Silly Situations": [
    "A dog chasing its tail", "A cat stuck in a box", "A duck on roller skates", "An alien ordering pizza", "A robot learning to dance",
    "A penguin in flip-flops", "A grandma at a rock concert", "A toddler refusing to share", "A magician losing their rabbit", "A chef tasting something too spicy",
    "A superhero stuck in traffic", "An astronaut dropping a sandwich", "A dinosaur trying to clap", "A crab playing the piano", "A kangaroo carrying groceries",
    "A pirate looking for Wi-Fi", "A sleepy lifeguard", "A pigeon stealing fries", "A raccoon opening a trash can", "A bear stuck in a hammock",
    "A goose chasing a jogger", "A drummer losing a drumstick", "A dancer with shoes tied together", "A waiter balancing too many plates", "An owl wearing sunglasses",
    "A librarian shushing a marching band", "An elephant on a unicycle", "A zombie doing yoga", "A ghost afraid of the dark", "A knight trying to text",
    "A squirrel hiding a birthday cake", "A dog wearing rain boots", "An octopus tying shoelaces", "A penguin trying to fly", "A fish playing basketball",
    "A turtle running late", "A cat trying to catch a laser dot", "A banana slipping on someone", "A bird taking a selfie", "A flamingo practicing karate",
    "A cowboy at the beach", "A puppy dreaming", "A frog lifting weights", "A vampire stuck in an elevator", "A chicken crossing a busy road",
    "A clown squeezing into a tiny car", "A lion afraid of a mouse", "An astronaut trying to sneeze", "A monkey giving a haircut", "A mermaid riding a scooter",
  ],
  "Dance & Music": [
    "Air guitar", "Air drums", "Ballet", "Beatboxing", "Breakdancing",
    "Cha-cha", "Conga line", "Dance battle", "Disco dancing", "Drum solo",
    "Finger snapping", "Flamenco", "Foot tapping", "Freestyle rap", "Guitar riff",
    "Hand jive", "Hip-hop dance", "Humming", "Jazz hands", "Line dancing",
    "Moonwalk", "Mosh pit", "Playing a tambourine", "Playing the accordion", "Playing the cello",
    "Playing the flute", "Playing the harmonica", "Playing the saxophone", "Playing the trumpet", "Playing the violin",
    "Running man", "Salsa dancing", "Singing in the shower", "Singing opera", "Slow dance",
    "Square dance", "Stage dive", "Street performer", "Swing dancing", "Tap dancing",
    "The robot dance", "The worm", "Tuning a guitar", "Waltz", "Whistling a tune",
    "Yodeling", "Conducting an orchestra", "DJ scratch", "Playing the bongos", "Marching band",
  ],
  "Everyday Actions": [
    "Counting change", "Folding laundry", "Driving a stick shift", "Changing a light bulb", "Checking the weather",
    "Trying on a hat", "Making the bed", "Locking the door", "Wiping your glasses", "Slicing a tomato",
    "Taking out the trash", "Washing your hands", "Unlocking a bike", "Shaking a vending machine", "Looking for lost keys",
    "Sewing on a button", "Putting on gloves", "Mixing pancake batter", "Popping bubble wrap", "Opening an envelope",
    "Sweeping the porch", "Cutting wrapping paper", "Pouring milk", "Rinsing a mug", "Scooping ice cream",
    "Loading a backpack", "Pressing an elevator button", "Waiting for a bus", "Flossing your teeth", "Taking a temperature",
    "Listening at a door", "Fighting with a shopping bag", "Packing a suitcase", "Ironing a shirt", "Tying a necktie",
    "Drinking through a straw", "Chopping onions", "Watering a plant", "Changing a diaper", "Signing for a package",
    "Setting an alarm", "Making a grocery list", "Unplugging a charger", "Brushing lint off a shirt", "Swatting a fly",
    "Drying a plate", "Applying lip balm", "Eating noodles with chopsticks", "Blowing out birthday candles", "Assembling a shelf",
  ],
  "School & Learning": [
    "Science experiment", "Report card", "Spelling bee", "Chalkboard", "School assembly",
    "Writing on a whiteboard", "Handing in homework", "Carrying a lunch tray", "Taking a pop quiz", "Raising your hand",
    "Lining up for recess", "Swapping lunch snacks", "School picture day", "Book report", "Drawing a map",
    "Solving a math problem", "Reading out loud", "Highlighting a textbook", "Sharpening a pencil", "Using an eraser",
    "Showing a slide presentation", "Looking through a microscope", "Modeling a volcano", "Mixing food coloring", "Typing an essay",
    "Passing out worksheets", "Catching the school bus", "Joining a debate", "Meeting a substitute teacher", "Collecting stickers",
    "Folding a paper fortune teller", "Gluing a collage", "Using safety scissors", "Cutting a ruler from cardboard", "Keeping a science journal",
    "Making a clay model", "Picking teams in gym class", "Forgetting your gym shoes", "Taking attendance", "Rehearsing a school play",
    "Running a lap in gym class", "Taking a yearbook photo", "Opening a combination lock", "Decorating a locker", "Giving a graduation speech",
    "Doing a group project", "Copying notes", "Looking up a word", "Turning in a library book", "Celebrating the last day of school",
  ],
  "Adventure & Fantasy": [
    "A haunted castle", "A secret passage", "A lost city", "A talking sword", "A treasure chest",
    "An enchanted forest", "An invisible cloak", "A flying carpet", "A dragon egg", "A wizard’s tower",
    "An underwater kingdom", "A bridge troll", "A glowing crystal", "A magic potion", "A quest scroll",
    "A tiny fairy", "A time portal", "A cursed mirror", "A floating island", "A monster in a cave",
    "A knight on horseback", "A giant beanstalk", "A crystal ball", "A broomstick race", "A shipwreck",
    "A snow giant", "A sandcastle fortress", "A hidden waterfall", "An ancient riddle", "A giant eagle",
    "A lantern in the fog", "A falling star", "An underground river", "A goblin market", "A pair of magic boots",
    "A griffin", "A giant mushroom", "A talking tree", "An enchanted rose", "A silver crown",
    "A pirate ship", "A moonlit garden", "A hidden trapdoor", "A castle drawbridge", "A masked hero",
    "A magic book", "A stone guardian", "A spell gone wrong", "A golden key", "A three-headed dog",
  ],
  "Things That Move": [
    "Crane hook", "Escalator", "Go-kart", "Hospital stretcher", "Ice cream truck",
    "Jet engine", "Kettle lid rattling", "Windshield wipers", "Leaf blower", "Lazy Susan",
    "Lawn sprinkler", "Locker door", "Magic carpet ride", "Marching ants", "Mechanical pencil",
    "Metro escalator", "Moving walkway", "Office chair", "Paddleboard", "Pedal boat",
    "Pendulum", "Pinwheel", "Pop-up toaster", "Potato peeler", "Power drill",
    "Pull-back toy", "Remote-control car", "Revolving door", "Robot vacuum", "Roller coaster",
    "Roller skates", "Sewing machine", "Shopping trolley", "Sliding glass door", "Snowplow",
    "Soda fountain", "Spinner toy", "Steam engine", "Steering wheel", "Swivel chair",
    "Swinging gate", "Turning page", "USB fan", "Wagon wheel", "Wall clock hands",
    "Water wheel", "Wind turbine", "Wind-up toy", "Wrench", "Zipper",
  ],
  "Holidays & Celebrations": [
    "Birthday party", "Birthday card", "Birthday candles", "Blowing up balloons", "Carving a pumpkin",
    "Chocolate coins", "Christmas lights", "Confetti cannon", "Decorating cookies", "Decorating a tree",
    "Eid celebration", "Egg hunt", "Fireworks", "Fresh flowers", "Gift bag",
    "Gift exchange", "Graduation cap", "Greeting card", "Hanukkah candles", "Holiday sweater",
    "Homemade ornament", "Independence Day parade", "Iftar dinner", "Lantern festival", "Lunar New Year",
    "Making a paper snowflake", "New Year countdown", "Party hat", "Party invitations", "Party streamer",
    "Picture booth", "Piñata", "Pumpkin pie", "Ramadan lantern", "Secret gift",
    "Setting the table for guests", "Singing Happy Birthday", "Sparklers", "Surprise party", "Thanksgiving dinner",
    "Thank-you card", "Trick-or-treating", "Ugly sweater", "Valentine card", "Wedding cake",
    "Wedding dance", "Wedding toast", "Winter holiday market", "Wish list", "Year-end fireworks",
  ],
  "At the Arcade": [
    "Arcade token", "Button mashing", "Carnival ring toss", "Coin pusher", "Dance pad",
    "Diamond pickaxe", "Driving simulator", "Extra credit", "Finger skateboarding", "Fishing simulator",
    "Game cartridge", "Game cabinet", "Game tester", "Giant dice", "Guessing a riddle",
    "Handheld console", "Headset microphone", "Hitting a combo", "Joining a lobby", "Jumping over a gap",
    "Light-up joystick", "Loading a save", "Losing the last life", "Making a racing pit stop", "Marble run",
    "Matching cards", "Missing a high five", "Mobile racing game", "Pinball machine", "Pixelated ghost",
    "Platform jump", "Popping balloons in a carnival booth", "Putting on a racing helmet", "Racing to a checkpoint", "Redemption tickets",
    "Rhythm game", "Ringing the victory bell", "Rock-paper-scissors", "Rolling a skee-ball", "Rumble controller",
    "Spinning the prize wheel", "Stacking puzzle blocks", "Starting a rematch", "Steering a bumper car", "Taking a penalty shot",
    "Toy claw machine", "Tracking a high score", "Tripping over a controller cable", "Virtual reality headset", "Winning a stuffed bear",
  ],
};

const CHARADES_DECKS = {
  ...CHARADES_ORIGINAL_DECKS,
  ...Object.fromEntries(Object.entries(IMPOSTER_WORDS).filter(([,words]) => words.length))
};

const CHARADES_MIXED = Array.from(new Map(
  Object.values(CHARADES_DECKS).flat().map(word => [word.toLowerCase(), word])
).values());
const CHARADES_NOTES = {
  correct: [660, 880], skip: [440, 294], countdown: [440], go: [880], end: [550, 440, 330]
};
const CHARADES_VIBRATION = { correct: 65, skip: [42, 34, 42], go: 75, end: [90, 55, 100] };
const charadesOptions = { deck: "Act It Out", seconds: 60, mode: "act", sound: true };
const charadesLandscape = matchMedia("(orientation: landscape)");
let partyGame = "imposter";
let charadesAudio;
let charadesRound = null;
let charadesTimer = 0;
let charadesExitFocus;
let charadesMotionSign = 1;
const CHARADES_MOTION_HINT = "No motion readings yet. Try opening WebLibrary in Safari and allow motion if asked.";

function renderPartyGame() {
  const imposterPanel = document.getElementById("imposter");
  const setup = document.getElementById("charades-setup");
  document.querySelectorAll("[data-party-game]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.partyGame === partyGame));
  });
  imposterPanel.hidden = partyGame !== "imposter";
  setup.hidden = partyGame !== "charades";
  if (partyGame === "imposter") renderImposter();
  else renderCharadesSetup();
}

function charadesDeckLabel(deck) {
  return deck === "mixed" ? "Any category" : deck;
}

function renderCharadesSetup() {
  const setup = document.getElementById("charades-setup");
  setup.innerHTML = `<div class="party-card charades-setup-card">
    <h2>Charades</h2>
    <p>Hold the phone sideways against your forehead. Your group acts out or describes the word while you guess.</p>
    <div class="charades-gesture"><span>↓ <strong>Correct</strong></span><span>↑ <strong>Skip</strong></span></div>
    <form id="charades-form">
      <div class="party-options">
        <div><label for="charades-deck">Category</label><select id="charades-deck" name="deck">
          ${[["mixed",CHARADES_MIXED],...Object.entries(CHARADES_DECKS)].map(([deck,words]) =>
            `<option value="${esc(deck)}" ${charadesOptions.deck===deck?"selected":""}>${esc(charadesDeckLabel(deck))} · ${words.length}</option>`).join("")}
        </select></div>
        <div><label for="charades-seconds">Round length</label><select id="charades-seconds" name="seconds">
          ${[30,60,90,120].map(seconds=>`<option value="${seconds}" ${charadesOptions.seconds===seconds?"selected":""}>${seconds} sec</option>`).join("")}
        </select></div>
      </div>
      <fieldset class="charades-setup-modes">
        <legend>How to give clues</legend>
        <label><input name="mode" type="radio" value="act" ${charadesOptions.mode==="act"?"checked":""}> Act it out</label>
        <label><input name="mode" type="radio" value="clue" ${charadesOptions.mode==="clue"?"checked":""}> Describe it</label>
      </fieldset>
      <p class="charades-rules">${charadesOptions.mode==="act"?"Use gestures only. Skip talking, sounds, and mouthing the word.":"Describe the prompt without saying it or spelling it out."} Each correct guess earns one point.</p>
      <label class="charades-sound"><input type="checkbox" name="sound" ${charadesOptions.sound?"checked":""}> Sound cues</label>
      <button type="submit" class="party-primary">Play Charades</button>
      <button type="button" id="charades-test" class="clearbtn">Test tilt controls</button>
    </form>
  </div>`;
  const form = document.getElementById("charades-form");
  form.addEventListener("change", event => {
    readCharadesForm(form);
    if (event.target.name === "mode") form.querySelector(".charades-rules").textContent =
      (charadesOptions.mode === "act" ? "Use gestures only. Skip talking, sounds, and mouthing the word." :
        "Describe the prompt without saying it or spelling it out.") + " Each correct guess earns one point.";
  });
  document.getElementById("charades-test").addEventListener("click",launchCharadesTest);
  form.addEventListener("submit", event => {
    event.preventDefault();
    readCharadesForm(form);
    launchCharades();
  });
}

function readCharadesForm(form) {
  const formData = new FormData(form);
  charadesOptions.deck = formData.get("deck");
  charadesOptions.seconds = Number(formData.get("seconds"));
  charadesOptions.mode = formData.get("mode");
  charadesOptions.sound = formData.has("sound");
}

function shuffledCharadesWords(deck) {
  const words = (deck === "mixed" ? CHARADES_MIXED : CHARADES_DECKS[deck]).slice();
  for (let index = words.length - 1; index > 0; index--) {
    const pick = Math.floor(Math.random() * (index + 1));
    [words[index],words[pick]] = [words[pick],words[index]];
  }
  return words;
}

function unlockCharadesAudio() {
  if (!charadesOptions.sound) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    charadesAudio ||= new Audio();
    if (charadesAudio.state !== "running") charadesAudio.resume().catch(() => {});
  } catch {}
}

function charadesCue(kind) {
  const vibration = CHARADES_VIBRATION[kind];
  if (vibration) navigator.vibrate?.(vibration);
  if (!charadesOptions.sound || charadesAudio?.state !== "running") return;
  CHARADES_NOTES[kind]?.forEach((frequency,index) => {
    const tone = charadesAudio.createOscillator();
    const level = charadesAudio.createGain();
    const start = charadesAudio.currentTime + index * .085;
    tone.type = "sine";
    tone.frequency.value = frequency;
    level.gain.setValueAtTime(.002, start);
    level.gain.exponentialRampToValueAtTime(.18, start + .012);
    level.gain.exponentialRampToValueAtTime(.002, start + .108);
    tone.connect(level).connect(charadesAudio.destination);
    tone.start(start);
    tone.stop(start + .11);
  });
}

function getCharadesMotionPermission() {
  const sensors = [window.DeviceMotionEvent, window.DeviceOrientationEvent].filter(Boolean);
  const permission = sensors.find(sensor => typeof sensor.requestPermission === "function");
  try {
    return permission
      ? Promise.resolve(permission.requestPermission()).then(result => result === "granted", () => false)
      : Promise.resolve(sensors.length > 0);
  } catch {
    return Promise.resolve(false);
  }
}

function showCharadesStage(visible) {
  const root = document.getElementById("charades-stage");
  root.hidden = !visible;
  document.body.classList.toggle("charades-active",visible);
  document.getElementById("app").inert = visible;
  document.querySelector("nav").inert = visible;
  requestWallpaperFrames();
}

function launchCharades() {
  if (charadesRound && charadesRound.phase !== "results") return;
  const round = {
    phase:"rotate", deck:charadesOptions.deck, seconds:charadesOptions.seconds, mode:charadesOptions.mode,
    words:shuffledCharadesWords(charadesOptions.deck), history:[], index:0, score:0, motionAllowed:false,
    permissionPending:true, tiltSeen:false, armed:false, orientationAt:-Infinity, feedback:"", feedbackUntil:0,
    deadline:0, remaining:0, countdown:0, reason:""
  };
  if (!charadesRound) charadesExitFocus = document.activeElement;
  charadesRound = round;

  // Ask from the Play tap so iOS can grant motion access.
  const permission = getCharadesMotionPermission();
  unlockCharadesAudio();
  showCharadesStage(true);
  renderCharadesStage(true);
  permission.then(allowed => {
    if (charadesRound !== round || round.phase !== "rotate") return;
    round.permissionPending = false;
    round.motionAllowed = allowed;
    if (charadesLandscape.matches) startCharadesCountdown();
    else renderCharadesStage();
  });
}

function startCharadesCountdown(useButtons = false) {
  const round = charadesRound;
  if (!round || round.phase !== "rotate") return;
  if (useButtons) round.motionAllowed = false;
  round.phase = "countdown";
  round.deadline = performance.now() + 3000;
  round.countdown = 3;
  renderCharadesStage(true);
  charadesCue("countdown");
  clearInterval(charadesTimer);
  charadesTimer = setInterval(tickCharades, 70);
}

function tickCharades() {
  const round = charadesRound;
  if (!round) return;
  const now = performance.now();
  if (round.phase === "countdown") {
    const remaining = Math.ceil((round.deadline-now)/1000);
    if (remaining <= 0) {
      round.phase = "playing";
      round.deadline = now + round.seconds * 1000;
      round.remaining = round.seconds;
      round.readingsBy = now + 2200;
      charadesCue("go");
      renderCharadesStage();
    } else if (remaining !== round.countdown) {
      round.countdown = remaining;
      document.getElementById("charades-countdown").textContent = remaining;
      charadesCue("countdown");
    }
    return;
  }
  if (round.phase !== "playing") return;
  if (now >= round.deadline) {
    finishCharades("Time’s up");
    return;
  }
  if (round.feedback && now >= round.feedbackUntil) {
    round.feedback = "";
    if (round.index === round.words.length) {
      finishCharades("Deck complete");
      return;
    }
    renderCharadesStage();
  }
  if (round.motionAllowed && !round.tiltSeen && now >= round.readingsBy) {
    const status = document.getElementById("charades-motion-status");
    if (status) status.textContent = "No motion detected · Use the buttons";
  }
  const seconds = Math.ceil((round.deadline-now)/1000);
  if (round.remaining !== seconds) {
    round.remaining = seconds;
    const timer = document.getElementById("charades-timer");
    timer.textContent = seconds;
    timer.dataset.low = String(seconds <= 10);
  }
}

function recordCharadesAnswer(result) {
  const round = charadesRound;
  if (!round || round.phase !== "playing" || round.feedback || round.index >= round.words.length) return;
  if (performance.now() >= round.deadline) {
    finishCharades("Time’s up");
    return;
  }
  round.history.push({ word:round.words[round.index], result });
  round.index++;
  if (result === "correct") round.score++;
  round.feedback = result;
  round.feedbackUntil = performance.now() + 420;
  round.armed = false;
  charadesCue(result);
  renderCharadesStage();
}

function launchCharadesTest() {
  if (charadesRound) return;
  charadesExitFocus = document.activeElement;
  const test = {
    phase:"test", testStep:"upright", permissionPending:true, motionAllowed:false, tiltSeen:false,
    armed:false, orientationAt:-Infinity
  };
  charadesRound = test;
  const permission = getCharadesMotionPermission();
  showCharadesStage(true);
  renderCharadesStage(true);
  permission.then(allowed => {
    if (charadesRound !== test) return;
    test.permissionPending = false;
    test.motionAllowed = allowed;
    renderCharadesStage();
    setTimeout(() => {
      if (charadesRound === test && test.motionAllowed && !test.tiltSeen) {
        document.getElementById("charades-test-status").textContent = CHARADES_MOTION_HINT;
      }
    },2200);
  });
}

function handleCharadesTilt(event) {
  if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
  // The vertical component of the screen normal is positive face up and negative face down.
  const vertical = Math.cos(event.beta*Math.PI/180) * Math.cos(event.gamma*Math.PI/180);
  readCharadesTilt(vertical, "orientation");
}

function handleCharadesAcceleration(event) {
  const raw = event.accelerationIncludingGravity;
  if (!raw || ![raw.x, raw.y, raw.z].every(Number.isFinite)) return;
  const linear = event.acceleration;
  const hasLinear = linear && [linear.x, linear.y, linear.z].every(Number.isFinite);
  const x = raw.x-(hasLinear ? linear.x : 0);
  const y = raw.y-(hasLinear ? linear.y : 0);
  const z = raw.z-(hasLinear ? linear.z : 0);
  const magnitude = Math.hypot(x,y,z);
  if (magnitude >= 6.5 && magnitude <= 13.5) readCharadesTilt(z/magnitude, "motion");
}

function readCharadesTilt(vertical, source) {
  const current = charadesRound;
  if (!current?.motionAllowed || !["playing","test"].includes(current.phase) || document.hidden) return;
  const now = performance.now();
  if(source === "orientation") current.orientationAt = now;
  else if(now-current.orientationAt < 350) return;

  if (!current.tiltSeen) {
    current.tiltSeen = true;
    const status = document.getElementById("charades-motion-status") || document.getElementById("charades-test-status");
    if (status) status.textContent = "Motion detected. Hold the phone sideways and upright.";
  }

  const threshold = source === "orientation" ? .42 : .52;
  if (Math.abs(vertical) < .32) {
    if (!current.armed && current.phase === "playing") {
      document.getElementById("charades-motion-status").textContent = "Tilt controls ready";
    }
    current.armed = true;
    if (current.phase === "test" && current.testStep === "upright") {
      current.testStep = "down";
      renderCharadesStage();
    }
    return;
  }
  if (!current.armed || Math.abs(vertical) < threshold) return;
  const result = vertical * (source === "motion" ? charadesMotionSign : 1) < 0 ? "correct" : "skip";
  if (current.phase === "playing") {
    if (!current.feedback) recordCharadesAnswer(result);
    return;
  }

  if (current.testStep === "down" && (result === "correct" || source === "motion")) {
    if (source === "motion") {
      charadesMotionSign = vertical < 0 ? 1 : -1;
      store.set("weblib:charades-motion-sign",String(charadesMotionSign));
    }
    current.testStep = "up";
  } else if (current.testStep === "up" && result === "skip") {
    current.testStep = "ready";
  } else {
    return;
  }
  current.armed = false;
  renderCharadesStage();
}

function finishCharades(reason) {
  const round = charadesRound;
  if (!round || round.phase !== "playing") return;
  clearInterval(charadesTimer);
  charadesTimer = 0;
  round.phase = "results";
  round.reason = reason;
  charadesCue("end");
  renderCharadesStage(true);
}

function closeCharades() {
  clearInterval(charadesTimer);
  charadesTimer = 0;
  charadesRound = null;
  showCharadesStage(false);
  document.getElementById("charades-stage").replaceChildren();
  charadesExitFocus?.focus({preventScroll:true});
}

function renderCharadesStage(focus = false) {
  const round = charadesRound;
  const root = document.getElementById("charades-stage");
  root.dataset.phase = round.phase;
  root.dataset.feedback = round.phase === "playing" ? round.feedback : "";
  if (round.phase === "test") {
    const steps = {
      upright:"Hold the phone sideways and upright",
      down:"Tilt the screen down",
      up:"Return upright, then tilt the screen up",
      ready:"Both tilts worked"
    };
    const status = round.permissionPending ? "Allow motion access if asked." :
      !round.motionAllowed ? "Motion access is unavailable in this browser." :
      round.testStep === "ready" ? "Tilt down for correct and up to skip in a round." :
      round.tiltSeen ? "" : "Waiting for motion readings…";
    root.innerHTML = `<div class="charades-message"><h2>${steps[round.testStep]}</h2>
      <p id="charades-test-status" role="status">${status}</p>
      <button type="button" data-charades="exit">Back to Charades</button></div>`;
  } else if (round.phase === "rotate") {
    root.innerHTML = `<div class="charades-message">
      <div class="charades-phone-mark" aria-hidden="true"></div>
      <h2>Turn your phone sideways</h2>
      <p>Hold it against your forehead with the screen facing your group.</p>
      ${round.permissionPending?"<p>Allow motion access if asked.</p>":""}
      <button type="button" data-charades="manual">Continue with buttons</button>
      <button type="button" class="charades-secondary" data-charades="exit">Back to Party</button>
    </div>`;
  } else if (round.phase === "countdown") {
    root.innerHTML = `<div class="charades-message"><h2>Get ready</h2>
      <div id="charades-countdown" class="charades-countdown">${round.countdown}</div>
      <button type="button" class="charades-secondary" data-charades="exit">Cancel</button></div>`;
  } else if (round.phase === "playing") {
    const text = round.feedback === "correct" ? "Got it!" : round.feedback === "skip" ? "Skipped" : round.words[round.index];
    const motionStatus = round.motionAllowed ? (round.tiltSeen ? "Tilt controls ready" : "Tilt or use the buttons") : "Motion unavailable · Use the buttons";
    root.innerHTML = `<div class="charades-top">
      <button type="button" class="charades-secondary" data-charades="end">End round</button>
      <span id="charades-timer" data-low="${round.remaining<=10}" aria-label="Seconds remaining">${round.remaining}</span>
      <span class="charades-score">${round.score} correct</span>
    </div>
    <div class="charades-center">
      <span class="charades-category">${esc(charadesDeckLabel(round.deck))}</span>
      <div class="charades-word" data-long="${text.length>=28}">${esc(text)}</div>
      <span id="charades-motion-status" class="charades-category">${motionStatus}</span>
    </div>
    <div class="charades-controls">
      <button type="button" data-charades="skip">↑ Skip</button>
      <button type="button" data-charades="correct">↓ Correct</button>
    </div>`;
  } else {
    root.innerHTML = `<div class="charades-summary">
      <h2>${round.reason}</h2><p class="charades-result-score">${round.score} correct · ${round.history.length-round.score} skipped</p>
      ${round.history.length?`<ul class="charades-history">${round.history.map(entry=>
        `<li><span>${esc(entry.word)}</span><span data-result="${entry.result}">${entry.result==="correct"?"Correct":"Skipped"}</span></li>`).join("")}</ul>`:""}
      <div class="charades-summary-actions">
        <button type="button" data-charades="again">Play again</button>
        <button type="button" class="charades-secondary" data-charades="exit">Back to Party</button>
      </div>
    </div>`;
  }
  if (focus) root.querySelector("button")?.focus({preventScroll:true});
}

function initCharades() {
  store.get("weblib:charades-motion-sign").then(sign => {
    if (sign === "-1") charadesMotionSign = -1;
  });
  document.querySelector(".party-picker").addEventListener("click", event => {
    const choice=event.target.closest("[data-party-game]");
    if (!choice) return;
    if (partyGame === "imposter") hideImposterSecret();
    partyGame = choice.dataset.partyGame;
    renderPartyGame();
  });
  document.getElementById("charades-stage").addEventListener("click", event => {
    const action=event.target.closest("[data-charades]")?.dataset.charades;
    if (action==="manual") startCharadesCountdown(true);
    if (action==="exit") closeCharades();
    if (action==="correct" || action==="skip") recordCharadesAnswer(action);
    if (action==="end") finishCharades("Round ended");
    if (action==="again") launchCharades();
  });
  charadesLandscape.addEventListener("change", () => {
    if (charadesLandscape.matches && charadesRound?.phase==="rotate" && !charadesRound.permissionPending) startCharadesCountdown();
  });
  window.addEventListener("deviceorientation", handleCharadesTilt, {passive:true});
  window.addEventListener("devicemotion", handleCharadesAcceleration, {passive:true});
  document.addEventListener("keydown", event => {
    if (!charadesRound || event.repeat) return;
    if (event.key==="Escape") closeCharades();
    if (charadesRound?.phase!=="playing") return;
    if (event.key==="ArrowUp" || event.key==="ArrowDown") {
      event.preventDefault();
      recordCharadesAnswer(event.key==="ArrowDown" ? "correct" : "skip");
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (charadesRound) {
      charadesRound.armed = false;
      charadesRound.orientationAt = -Infinity;
      if (!document.hidden) tickCharades();
    }
  });
}
