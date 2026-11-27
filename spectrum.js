const SPECTRUM_BUILTINS = [
  "Glacier cold|Lava hot", "Barely a snack|A whole meal", "Cozy night in|Chaotic night out",
  "Would skip it|Would take a detour for it", "Quiet background music|Turn it up", "Barely spooky|Sleep with the lights on",
  "Five minute favor|Whole afternoon project", "Perfect road trip stop|Keep driving", "Breakfast food|Midnight snack",
  "I'd lend it|I'd guard it", "Background character energy|Main character energy", "Totally predictable|Wild plot twist",
  "Easy to learn|Takes years to master", "Feels like summer|Feels like winter", "Worn once|Worn every week",
  "Forgettable|Quote it forever", "One bite is enough|Could eat it every day", "Needs no instructions|Needs a tutorial",
  "Fits in your pocket|Needs its own room", "Morning person activity|Night owl activity", "Cheap thrill|Worth saving up for",
  "Soothing sound|Terrible alarm sound", "Silent library energy|Packed stadium energy", "Mild flavor|Hits you immediately",
  "Pajamas appropriate|Dress up for it", "Tiny inconvenience|Ruins the afternoon", "Handmade charm|Factory precision",
  "Quick errand|Make a day of it", "Totally ordinary|Makes a great story", "Could happen tomorrow|Only in a dream",
  "Looks better than it tastes|Tastes better than it looks", "Comfy shoes activity|Fancy shoes activity", "Easy to carry|Needs two people",
  "Tidy on the outside|Tidy on the inside", "A quiet hobby|Whole neighborhood hears it", "Little kid favorite|Grows on you as an adult",
  "Sits on a shelf|Goes everywhere with you", "Tiny celebration|Throw a party", "Sounds like work|Sounds like vacation",
  "Turn your brain off|Pay close attention", "Needs a glass of water|Needs a nap", "Big city feeling|Small town feeling",
  "Would do alone|Better with a group", "One and done|Worth doing again", "Takes forever|Over before you notice",
  "An impulse purchase|A carefully planned purchase", "Comfy|Stylish", "Sweet|Savory", "Crunchy|Soft",
  "Calm friend|Friend who starts the adventure", "Good first date|Good tenth date", "Fridge essential|Special occasion ingredient",
  "Eat it neatly|Grab extra napkins", "Could make it at home|Order it from a pro", "Best part is the crust|Best part is the filling",
  "Leave the leftovers|Call dibs on the leftovers", "Works with any outfit|Needs an entire outfit built around it",
  "Borrowed time|Time well spent", "Stay on the path|Take the scenic route", "Needs a written reminder|Impossible to forget",
  "Gets better with age|Best when brand new", "Low stakes|Need the group chat's opinion", "Front row|Back row",
  "Window seat|Aisle seat", "Perfect beach day|Perfect mountain day", "Window open|Air conditioning on",
  "Would feed one person|Would feed the family", "One-song trip|Whole playlist trip", "Packed light|Brought a backup for the backup",
  "Great souvenir|Weird souvenir", "Eat it hot|Eat it cold", "Chopsticks energy|Spoon energy",
  "Beginner friendly|Expert territory", "Worth the wait|Only good if there's no line", "One-handed snack|Sit down with a plate",
  "Order the usual|Try the strangest item", "Background decoration|The first thing you notice",
  "Would frame it|Would put it on the fridge", "Shoe box storage|Museum display", "Play it once|Put it on repeat",
  "One movie night|Whole weekend marathon", "Trust the map|Ask for directions", "Totally normal gift|Legendary gag gift",
  "Takes a steady hand|Takes a strong arm", "Under a blanket|Under the stars", "Fun in the rain|Ruined by a drizzle",
  "A slow build|Instant payoff", "Fits a quiet room|Belongs outdoors", "Small talk|Deep conversation",
  "Trust it blindly|Double-check everything", "Worth taking a photo|Enjoy it in the moment",
  "A message you text|A message you call about", "First to arrive|Last to leave", "Starts a debate|Ends the debate",
  "Playful competition|Friendship on the line", "Controller ready|Keyboard ready", "Pick-up-and-play|Needs a whole weekend",
  "Side quest energy|Final boss energy", "Stealth approach|Kick down the door", "Collect everything|Go straight to the ending",
  "Good tutorial level|Good final level", "Great solo game|Great couch game", "Campfire story|Sci-fi broadcast",
  "Forest trail|Busy street", "Simple invention|Confusing invention", "Oversized|Miniature", "Soft glow|Bright spotlight",
  "Draw it from memory|Need a reference", "Would put it on a sticker|Would put it on a billboard", "Background task|Takes both hands",
  "Good advice from a kid|Good advice from a grandparent", "Neat desk|Creative mess", "Start with dessert|Save dessert for last",
  "A subtle hint|Practically gives it away", "Proper greeting|Absurd greeting", "Name it in one word|Needs a whole paragraph",
  "Tiny splash|Soaking wet", "Would wear to work|Would wear on holiday", "Goes in a drawer|Gets a spot by the door",
  "A quick wave|A long goodbye", "Classic|Trendy", "Works in a pinch|Built to last", "First thing to pack|First thing to leave behind",
  "Gentle breeze|Hold onto your hat", "You know it from the smell|You know it from the sound", "Worth the hype|A hidden gem",
  "Comfort pick|Something completely new", "Easy to explain|Better to demonstrate", "Quiet enough for a baby|Loud enough for a parade",
  "A Saturday morning plan|A Friday night plan", "Need a timer|Can tell by feel", "Good with ketchup|Keep the ketchup away",
  "A harmless prank|Needs an apology", "Plan it months ahead|Decide at the last minute", "Fastest route|Prettiest route",
  "Could bring it on a plane|Would need a moving truck", "A snack you share|A snack you hide from everyone",
  "Barely counts as exercise|You'll feel it tomorrow", "Safe movie pick|Guaranteed to divide the room",
  "You can wing it|Read the instructions twice", "Cute nickname|Intimidating nickname", "Light jacket weather|Three-layer weather",
  "Better in a bowl|Better on a plate", "Most useful at home|Most useful on a trip", "Feels like a warm-up|Feels like a finale",
  "Small enough to lose|Too big to ignore", "Sounds fancy|Sounds homemade", "Take your time|You have five seconds",
  "Great first impression|Gets better once you know it", "Can be fixed with tape|Call a professional",
  "Only one color feels right|The more colors the better", "Pass it around|Keep it to yourself"
].map(pair=>pair.split("|"));

const spectrumSettings = { mode:"coop", rounds:6, deck:"mix", sound:true, names:["Team A","Team B"], group:"Group" };
const SPECTRUM_SCORES = [4,3,2];
const SPECTRUM_WEDGES = [-12.5,-7.5,-2.5,2.5,7.5,12.5];
let spectrumRound = null;
let spectrumCustom = [];
let spectrumTrophies = {};
let spectrumAudio = null;
let spectrumDrag = null;
let spectrumNotice = "";
let spectrumRecordsReady = false;

function spectrumPoints(distance) {
  const points=SPECTRUM_SCORES;
  return distance<=2.5+1e-8?points[0]:distance<=7.5+1e-8?points[1]:distance<=12.5+1e-8?points[2]:0;
}
function spectrumRandomCenter(){
  // Keep the complete scoring band on the 180-degree dial.
  return 12.5+Math.random()*75;
}
function spectrumEnabledDeck(deck){
  return deck==="custom"?spectrumCustom:deck==="built"?SPECTRUM_BUILTINS:[...spectrumCustom,...SPECTRUM_BUILTINS];
}
function spectrumPoint(pos,radius=150){
  const angle=(180-pos*1.8)*Math.PI/180;
  return [200+radius*Math.cos(angle),174-radius*Math.sin(angle)];
}
function spectrumWedge(start,end,radius){
  return `M 200 174 L ${spectrumPoint(start,radius).join(" ")} A ${radius} ${radius} 0 0 1 ${spectrumPoint(end,radius).join(" ")} Z`;
}
function spectrumDial(round){
  const visible=["clue","reveal"].includes(round.phase);
  const moving=round.phase==="spin-animation";
  const covered=!visible;
  const target=round.target;
  const needle=round.phase==="clue"?target:round.guess;
  const points=[2,3,4,3,2];
  const zones=visible?points.map((score,index)=>{
    const [x,y]=spectrumPoint(target+(SPECTRUM_WEDGES[index]+SPECTRUM_WEDGES[index+1])/2,125);
    return `<path class="spectrum-zone zone-${index}" d="${spectrumWedge(target+SPECTRUM_WEDGES[index],target+SPECTRUM_WEDGES[index+1],146)}"/><text class="spectrum-zone-score" x="${x}" y="${y}">${score}</text>`;
  }).join(""):"";
  const ticks=Array.from({length:21},(_,i)=>`<line x1="${spectrumPoint(i*5,153)[0]}" y1="${spectrumPoint(i*5,153)[1]}" x2="${spectrumPoint(i*5,i%5===0?165:160)[0]}" y2="${spectrumPoint(i*5,i%5===0?165:160)[1]}"/>`).join("");
  return `<svg id="spectrum-dial" class="spectrum-dial ${round.phase==="guess"?"is-draggable":""}" viewBox="0 0 400 192" role="img" aria-label="${covered?"Dial with hidden target":"Dial with revealed scoring bands"}">
    <defs><radialGradient id="spectrum-lid-light"><stop stop-color="#28394e"/><stop offset="1" stop-color="#151c31"/></radialGradient><clipPath id="spectrum-arc"><path d="${spectrumWedge(0,100,149)}"/></clipPath></defs>
    <path d="${spectrumWedge(0,100,169)}" class="spectrum-shell"/>
    <g class="spectrum-ticks">${ticks}</g>
    <path d="${spectrumWedge(0,100,149)}" class="spectrum-bed"/>
    ${moving?`<g clip-path="url(#spectrum-arc)"><g class="spectrum-rotor" style="--spectrum-rotation:${720+target*1.8}deg">${Array.from({length:24},(_,i)=>`<line x1="200" y1="174" x2="200" y2="19" stroke="${["#67d0bb","#b296fd","#f5c778","#4d5e7a"][i%4]}" stroke-width="8" transform="rotate(${i*15} 200 174)"/>`).join("")}</g></g>`:""}
    ${zones}
    ${covered&&!moving?`<path class="spectrum-lid" d="${spectrumWedge(0,100,149)}" fill="url(#spectrum-lid-light)"/><text class="spectrum-lid-label" x="200" y="79">TARGET HIDDEN</text>`:""}
    ${["clue","guess","side","reveal"].includes(round.phase)?`<path id="spectrum-needle" class="spectrum-needle" d="M 190 175 L 200 29 L 210 175 Z" transform="rotate(${needle*1.8-90} 200 174)"/>`:""}
    <circle cx="200" cy="174" r="15" class="spectrum-hub"/><circle cx="200" cy="174" r="5" class="spectrum-hub-center"/>
  </svg>`;
}

function unlockSpectrumAudio() {
  if(!spectrumSettings.sound)return;
  try {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    spectrumAudio ||= new Audio();
    if(spectrumAudio.state!=="running")spectrumAudio.resume().catch(()=>{});
  } catch {}
}
function spectrumCue(kind) {
  if(!spectrumSettings.sound || spectrumAudio?.state!=="running")return;
  const ctx=spectrumAudio, now=ctx.currentTime;
  const sfx={start:[370,550],pass:[180,92],move:[430],lock:[520,690],reveal:[392,494,587],perfect:[440,554,659,880],next:[494,370],trophy:[392,494,587,784]};
  if(kind==="spin"){
    const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.85),ctx.sampleRate),data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.38+.62*Math.abs(Math.sin(i*.016)));
    const player=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    player.buffer=buffer;player.loop=true;filter.type="bandpass";filter.frequency.setValueAtTime(1400,now);filter.frequency.exponentialRampToValueAtTime(320,now+1.05);
    gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.19,now+.12);gain.gain.exponentialRampToValueAtTime(.001,now+1.12);
    player.connect(filter).connect(gain).connect(ctx.destination);player.start(now);player.stop(now+1.14);
    return;
  }
  (sfx[kind]||[]).forEach((frequency,index)=>{
    const tone=ctx.createOscillator(),gain=ctx.createGain(),start=now+index*.07;
    const duration=kind==="move"?.035:kind==="pass"?.08:.14;
    tone.type=kind==="pass"?"triangle":"sine";tone.frequency.value=frequency;
    gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(kind==="move"?.04:.14,start+.008);
    gain.gain.exponentialRampToValueAtTime(.001,start+duration-.002);
    tone.connect(gain).connect(ctx.destination);tone.start(start);tone.stop(start+duration);
  });
}

function readSpectrumSetup(){
  const form=document.getElementById("spectrum-form");
  if(!form)return;
  const values=new FormData(form);
  spectrumSettings.mode=values.get("mode")==="team"?"team":"coop";
  const rounds=Number(values.get("rounds"));
  spectrumSettings.rounds=Number.isInteger(rounds)&&rounds>=1&&rounds<=12?rounds:0;
  spectrumSettings.deck=["mix","built","custom"].includes(values.get("deck"))?values.get("deck"):"mix";
  spectrumSettings.names=[String(values.get("team-a")||"").trim()||"Team A",String(values.get("team-b")||"").trim()||"Team B"];
  spectrumSettings.group=String(values.get("group")||"").trim()||"Group";
}
function shuffledSpectrumCards(deck){
  const cards=spectrumEnabledDeck(deck).slice();
  for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}
  return cards;
}
function startSpectrum(){
  readSpectrumSetup();
  if(!spectrumEnabledDeck(spectrumSettings.deck).length){
    document.getElementById("spectrum-setup-status").textContent="Add a custom scale first.";
    return;
  }
  const {mode,rounds,deck}=spectrumSettings;
  const names=mode==="team"?spectrumSettings.names:[spectrumSettings.group];
  spectrumRound={ mode, rounds, deck, turn:1, active:0, teams:names.map(name=>({name,points:0,streak:0,best:0})),
    cards:shuffledSpectrumCards(deck), phase:"spin", target:null, guess:50, result:null, card:null };
  spectrumNotice="";
  advanceSpectrumCard(spectrumRound);
  spectrumCue("start");renderSpectrum(true);
}
function advanceSpectrumCard(round){
  if(!round.cards.length){
    const previous=round.card;
    round.cards=shuffledSpectrumCards(round.deck);
    if(round.cards.length>1&&round.cards.at(-1)===previous)[round.cards[0],round.cards[round.cards.length-1]]=[round.cards.at(-1),round.cards[0]];
  }
  round.card=round.cards.pop();
}
function spinSpectrum(){
  const round=spectrumRound;
  if(round?.phase!=="spin")return;
  round.target=spectrumRandomCenter();round.phase="spin-animation";
  spectrumCue("spin");renderSpectrum();
  setTimeout(()=>{
    if(round===spectrumRound&&round.phase==="spin-animation"){round.phase="clue";spectrumCue("lock");renderSpectrum(true);}
  },matchMedia("(prefers-reduced-motion: reduce)").matches?300:1160);
}
function revealSpectrum(side=null){
  const round=spectrumRound;
  if(!round||!(round.mode==="team"?round.phase==="side":round.phase==="guess"))return;
  const active=round.teams[round.active],other=round.teams[1-round.active];
  const distance=Math.abs(round.target-round.guess),perfect=distance<=2.5+1e-8;
  const points=spectrumPoints(distance);
  const otherPoints=other&&!perfect&&((round.target<round.guess&&side==="left")||(round.target>round.guess&&side==="right"))?1:0;
  active.points+=points;active.streak=perfect?active.streak+1:0;active.best=Math.max(active.best,active.streak);
  if(other)other.points+=otherPoints;
  round.result={points,otherPoints,distance,perfect,extraTurn:Boolean(other&&!round.tournamentMatch&&perfect&&active.points<other.points)};
  round.phase="reveal";spectrumCue(perfect?"perfect":"reveal");renderSpectrum(true);
}
function nextSpectrum(){
  const round=spectrumRound;
  if(round?.phase!=="reveal")return;
  if(round.rounds&&round.turn>=round.rounds){
    if(round.tournamentMatch&&round.teams[0].points===round.teams[1].points)round.rounds+=2;
    else{finishSpectrum();return;}
  }
  if(round.mode==="team"&&!round.result.extraTurn)round.active=1-round.active;
  round.turn++;round.phase="spin";round.guess=50;round.target=null;round.result=null;
  advanceSpectrumCard(round);
  spectrumCue("next");renderSpectrum(true);
}
function spectrumRecordKey(round){return `${round.mode}:${round.rounds||"unlimited"}`;}
function finishSpectrum(){
  const round=spectrumRound;
  if(round?.phase!=="reveal")return;
  if(round.tournamentMatch){finishSpectrumTournamentMatch(round);return;}
  const key=spectrumRecordKey(round),record=spectrumTrophies[key]||{};
  for(const team of round.teams){
    if(!record.score||team.points>record.score.value)record.score={name:team.name,value:team.points};
    if(!record.streak||team.best>record.streak.value)record.streak={name:team.name,value:team.best};
  }
  spectrumTrophies[key]=record;store.set("weblib:spectrum-trophies",JSON.stringify(spectrumTrophies));
  round.phase="finished";spectrumCue("trophy");renderSpectrum(true);
}

function spectrumRules(mode){
  return `<details class="fold spectrum-rules"><summary>Rules & scoring</summary>
    <p>Give the phone to a clue giver. They spin to see the target, then give one clue aloud that fits somewhere between the two ends. No numbers or words printed on the scale. Tap <b>Cover & pass</b>. The clue giver stays quiet while everyone else sets the arrow.</p>
    <p>The colored bands score <b>2 / 3 / 4 / 3 / 2</b> from left to right. Outside the bands is 0. On a boundary, take the higher score. A hit in the gold center counts toward the team's perfect streak.</p>
    <p>${mode==="team"?"After locking the arrow, the other team can guess whether the target’s center is left or right. A correct side earns 1 point unless the arrow hit gold. Teams alternate, except a team that hits gold while still behind takes the next turn.":"Everyone shares one score. Rotate clue givers after each turn. The selected round count stays fixed, so center hits build your streak."}</p>
    <p>Trophies record the highest score and longest perfect streak separately for each mode and round setting on this device.</p>
  </details>`;
}
function spectrumTrophyMarkup(key){
  const record=spectrumTrophies[key];
  if(!record)return '<p class="spectrum-muted">Finish a match to set a trophy record.</p>';
  return `<div class="spectrum-trophies"><div><span>Highest score</span><strong>${record.score.value} pts</strong><small>${esc(record.score.name)}</small></div>
    <div><span>Perfect streak</span><strong>${record.streak.value} in a row</strong><small>${esc(record.streak.name)}</small></div></div>`;
}
function renderSpectrumSetup(){
  const mode=spectrumSettings.mode;
  const key=spectrumRecordKey(spectrumSettings);
  return `<div class="party-card spectrum-card">
    <div class="spectrum-head"><div><h2>Spectrum</h2><p>Pick a side, give a clue, and find the hidden spot.</p></div><button type="button" class="chip" data-spectrum="sound" aria-pressed="${spectrumSettings.sound}">Sound ${spectrumSettings.sound?"on":"off"}</button></div>
    <button type="button" class="chip tournament-entry" data-tournament="open">${spectrumTournament?"View tournament":"Tournament mode"}</button>
    <form id="spectrum-form">
      <div class="spectrum-fields">
        <label>Mode<select name="mode"><option value="coop" ${mode==="coop"?"selected":""}>Co-op</option><option value="team" ${mode==="team"?"selected":""}>Two teams</option></select></label>
        <label>Rounds<select name="rounds">${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${spectrumSettings.rounds===i+1?"selected":""}>${i+1}</option>`).join("")}<option value="0" ${!spectrumSettings.rounds?"selected":""}>Unlimited</option></select></label>
      </div>
      <label class="spectrum-field">Scales<select name="deck"><option value="mix" ${spectrumSettings.deck==="mix"?"selected":""}>Built-in + custom</option><option value="built" ${spectrumSettings.deck==="built"?"selected":""}>Built-in only · ${SPECTRUM_BUILTINS.length}</option><option value="custom" ${spectrumSettings.deck==="custom"?"selected":""}>Custom only · ${spectrumCustom.length}</option></select></label>
      <div class="spectrum-fields" ${mode!=="team"?"hidden":""}><label>Team 1<input name="team-a" maxlength="24" value="${esc(spectrumSettings.names[0])}"></label><label>Team 2<input name="team-b" maxlength="24" value="${esc(spectrumSettings.names[1])}"></label></div>
      <label class="spectrum-field" ${mode==="team"?"hidden":""}>Group name<input name="group" maxlength="24" value="${esc(spectrumSettings.group)}"></label>
      <p id="spectrum-setup-status" class="local-status" role="status">${esc(spectrumNotice)}</p>
      <button type="submit" class="party-primary">Start game</button>
    </form>
    <details class="fold spectrum-custom" ${spectrumNotice?"open":""}><summary>Custom scales · ${spectrumCustom.length}</summary>
      <form id="spectrum-custom-form">
        <div class="spectrum-fields"><label>Left end<input name="left" placeholder="e.g. Freezing cold" maxlength="55" required></label><label>Right end<input name="right" placeholder="e.g. Blazing hot" maxlength="55" required></label></div>
        <button type="submit" class="chip">Add scale</button>
      </form>
      ${spectrumCustom.length?`<ul class="spectrum-custom-list">${spectrumCustom.map(([left,right],i)=>`<li><span>${esc(left)} ↔ ${esc(right)}</span><button type="button" class="chip" data-spectrum="remove" data-index="${i}">Remove</button></li>`).join("")}</ul>`:""}
    </details>
    ${spectrumRules(mode)}
    <details class="fold"><summary>Trophy board</summary>${spectrumTrophyMarkup(key)}</details>
  </div>`;
}

function renderSpectrumRound(round) {
  const active=round.teams[round.active],other=round.teams[1-round.active];
  const scoreboard=`<div class="spectrum-scoreboard">${round.teams.map((team,index)=>`
    <div class="${index===round.active&&round.phase!=="finished"?"is-active":""}"><span>${esc(team.name)}</span>
    <strong>${team.points} <small>pts</small></strong><small>${team.streak} streak · ${team.best} best</small></div>`).join("")}</div>`;
  if(round.phase==="finished"){
    const sorted=round.teams.slice().sort((a,b)=>b.points-a.points);
    const title=round.mode==="coop"?"Game complete":sorted[0].points===sorted[1].points?"It’s a tie":`${sorted[0].name} wins`;
    return `<div class="party-card spectrum-card"><div class="spectrum-head"><div><h2>${esc(title)}</h2>
      <p>${round.turn} ${round.turn===1?"round":"rounds"} played</p></div></div>
      ${scoreboard}<h3 class="spectrum-trophy-title">Trophy board</h3>${spectrumTrophyMarkup(spectrumRecordKey(round))}
      <button type="button" class="party-primary" data-spectrum="setup">New game</button></div>`;
  }
  const instructions={
    spin:[`${active.name} · clue giver`,"Only the clue giver should look. Spin to find the secret spot."],
    "spin-animation":["Spinning…",""],
    clue:["Give your clue","Say one clue out loud, then cover the target before passing the phone."],
    pass:["Pass the phone",`${active.name} can take the phone now. The target is covered.`],
    guess:["Set your guess","Drag the arrow anywhere on the dial. Lock it when your group agrees."],
    side:[`${other?.name||""} · pick a side`,"Is the middle of the hidden target to the left or right of the locked arrow?"],
    reveal:[round.result?.perfect?"Perfect hit!":"Target revealed",""]
  };
  const [heading,description]=instructions[round.phase];
  const result=round.result;
  const action={
    spin:'<button type="button" class="party-primary" data-spectrum="spin">Spin wheel</button>',
    "spin-animation":'<button type="button" class="party-primary" disabled>Spinning…</button>',
    clue:'<button type="button" class="party-primary" data-spectrum="cover">Cover &amp; pass</button>',
    pass:'<button type="button" class="party-primary" data-spectrum="guess">Start guessing</button>',
    guess:`<label class="spectrum-slider">Fine-tune the arrow<input id="spectrum-slider" type="range" min="0" max="100" step="0.1" value="${round.guess}"></label><button type="button" class="party-primary" data-spectrum="lock">${round.mode==="team"?"Lock guess":"Lock & reveal"}</button>`,
    side:'<div class="spectrum-fields"><button type="button" class="party-primary" data-spectrum="left">Left</button><button type="button" class="party-primary" data-spectrum="right">Right</button></div><button type="button" class="chip spectrum-pass-side" data-spectrum="skip-side">Reveal without a side guess</button>',
    reveal:`<div class="spectrum-reveal-readout"><strong>+${result?.points||0} ${result?.points===1?"point":"points"}</strong>
      <span>${(result?.distance*1.8||0).toFixed(1)}° from the middle${other?` · ${esc(other.name)} +${result?.otherPoints||0}`:""}</span>
      ${result?.extraTurn?'<span>Perfect catch-up. Your team goes again.</span>':""}</div>
      <button type="button" class="party-primary" data-spectrum="next">${round.rounds&&round.turn>=round.rounds?(round.tournamentMatch&&round.teams[0].points===round.teams[1].points?"Start tiebreaker":"See results"):"Next round"}</button>
      ${round.rounds?"":'<button type="button" class="chip spectrum-pass-side" data-spectrum="finish">Finish game</button>'}`
  };
  return `<div class="party-card spectrum-card" data-phase="${round.phase}">
    <div class="spectrum-head"><div><p class="spectrum-round-label">${round.tournamentMatch&&round.turn>round.regulation?"Tiebreaker · ":""}Round ${round.turn}${round.rounds?" / "+round.rounds:""}</p><h2>${esc(heading)}</h2></div>
    <button type="button" class="chip" data-spectrum="sound" aria-pressed="${spectrumSettings.sound}">Sound ${spectrumSettings.sound?"on":"off"}</button></div>
    ${scoreboard}
    <div class="spectrum-scale"><span>${esc(round.card[0])}</span><span>${esc(round.card[1])}</span></div>
    ${spectrumDial(round)}
    ${description?`<p class="spectrum-step">${esc(description)}</p>`:""}
    ${action[round.phase]}
    ${round.tournamentMatch?'<button type="button" class="chip tournament-entry" data-tournament="bracket">View bracket</button>':spectrumRules(round.mode)}
  </div>`;
}

function renderSpectrum(focus=false){
  const root=document.getElementById("spectrum");
  if(!spectrumRecordsReady){root.textContent="Loading Spectrum…";return;}
  root.innerHTML=spectrumTournamentPanel==="setup"?renderTournamentSetup():
    spectrumTournamentPanel==="bracket"?renderTournamentBracket():
    spectrumRound?renderSpectrumRound(spectrumRound):renderSpectrumSetup();
  saveSpectrumTournament();
  if(focus) root.querySelector(".party-primary:not([disabled])")?.focus({preventScroll:true});
}
function setSpectrumGuess(value){
  const round=spectrumRound;
  if(round?.phase!=="guess")return;
  const angle=Math.max(0,Math.min(100,Math.round(value*10)/10));
  if(Math.floor(round.guess/5)!==Math.floor(angle/5))spectrumCue("move");
  round.guess=angle;
  document.getElementById("spectrum-slider").value=angle;
  document.getElementById("spectrum-needle").setAttribute("transform",`rotate(${angle*1.8-90} 200 174)`);
}
function moveSpectrumPointer(event, dial){
  const matrix=dial.getScreenCTM();
  if(!matrix)return;
  const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  const angle=Math.atan2(Math.max(0,174-point.y),point.x-200);
  setSpectrumGuess(100-angle*100/Math.PI);
}
function saveSpectrumScales(){
  store.set("weblib:spectrum-scales",JSON.stringify(spectrumCustom));
}

async function initSpectrum(){
  const root=document.getElementById("spectrum");
  root.addEventListener("submit",event=>{
    if(!["spectrum-form","spectrum-custom-form"].includes(event.target.id))return;
    event.preventDefault();
    unlockSpectrumAudio();
    if(event.target.id==="spectrum-form"){startSpectrum();return;}
    readSpectrumSetup();
    const values=new FormData(event.target),pair=[String(values.get("left")).trim(),String(values.get("right")).trim()];
    if(!pair.every(Boolean)||pair[0].toLowerCase()===pair[1].toLowerCase()){
      spectrumNotice="Enter two different ends for your scale.";renderSpectrum();return;
    }
    if(spectrumCustom.some(existing=>existing.map(word=>word.toLowerCase()).join("|")===pair.map(word=>word.toLowerCase()).join("|"))){
      spectrumNotice="You already added that scale.";renderSpectrum();return;
    }
    spectrumCustom.push(pair);spectrumNotice="Custom scale added.";saveSpectrumScales();spectrumCue("lock");renderSpectrum();
  });
  root.addEventListener("change",event=>{
    if(event.target.form?.id!=="spectrum-form")return;
    readSpectrumSetup();
    if(["mode","rounds"].includes(event.target.name))renderSpectrum();
  });
  root.addEventListener("input",event=>{
    if(event.target.id==="spectrum-slider")setSpectrumGuess(Number(event.target.value));
  });
  root.addEventListener("click",event=>{
    const button=event.target.closest("[data-spectrum]");
    if(!button)return;
    const action=button.dataset.spectrum,round=spectrumRound;
    if(action==="sound"){
      if(!round)readSpectrumSetup();
      spectrumSettings.sound=!spectrumSettings.sound;unlockSpectrumAudio();spectrumCue("lock");renderSpectrum();return;
    }
    unlockSpectrumAudio();
    if(action==="remove"){
      readSpectrumSetup();
      spectrumCustom.splice(Number(button.dataset.index),1);spectrumNotice="Custom scale removed.";saveSpectrumScales();renderSpectrum();
    } else if(action==="spin")spinSpectrum();
    else if(action==="cover"&&round?.phase==="clue"){round.phase="pass";spectrumCue("pass");renderSpectrum(true);}
    else if(action==="guess"&&round?.phase==="pass"){round.phase="guess";spectrumCue("next");renderSpectrum(true);}
    else if(action==="lock"&&round?.phase==="guess"){
      spectrumCue("lock");
      if(round.mode==="team"){round.phase="side";renderSpectrum(true);}
      else revealSpectrum();
    } else if(["left","right","skip-side"].includes(action))revealSpectrum(action);
    else if(action==="next")nextSpectrum();
    else if(action==="finish")finishSpectrum();
    else if(action==="setup"){spectrumRound=null;spectrumCue("next");renderSpectrum(true);}
  });
  root.addEventListener("pointerdown",event=>{
    const dial=event.target.closest(".is-draggable");
    if(!dial||event.button!==0||!event.isPrimary)return;
    spectrumDrag=event.pointerId;dial.setPointerCapture(event.pointerId);moveSpectrumPointer(event,dial);
  });
  root.addEventListener("pointermove",event=>{
    const dial=event.target.closest(".is-draggable");
    if(dial&&event.pointerId===spectrumDrag)moveSpectrumPointer(event,dial);
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"]) root.addEventListener(type,event=>{
    if(event.pointerId===spectrumDrag)spectrumDrag=null;
  });
  const [scales,trophies]=await Promise.all([store.get("weblib:spectrum-scales"),store.get("weblib:spectrum-trophies")]);
  try{
    const parsed=JSON.parse(scales);
    if(Array.isArray(parsed))spectrumCustom=parsed.filter(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(word=>typeof word==="string"&&word.trim()));
  }catch{}
  try{
    const parsed=JSON.parse(trophies);
    if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))spectrumTrophies=parsed;
  }catch{}
  await initSpectrumTournament(root);
  spectrumRecordsReady=true;
  if(partyGame==="spectrum")renderSpectrum();
}
