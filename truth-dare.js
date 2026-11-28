const TRUTH_DARE_AUDIENCES = {
  family: "Family",
  friends: "Friends",
  couples: "Couples",
  adult: "Explicit Friends (18+)"
};
const truthDareSetup = { mode:"friends", deck:"all", names:"", flirty:false, adults:false };
let truthDareRound = null;

function availableTruthDareDecks(mode,flirty) {
  return TRUTH_DARE_DECKS.filter(deck=>deck.mode===mode&&(deck.id!=="flirty-funny"||flirty));
}

function readTruthDareSetup(form) {
  const values=new FormData(form);
  const mode=values.get("mode");
  if(!Object.hasOwn(TRUTH_DARE_AUDIENCES,mode))return;
  const changedMode=truthDareSetup.mode!==mode;
  truthDareSetup.mode=mode;
  truthDareSetup.flirty=mode==="adult"&&values.has("flirty");
  truthDareSetup.adults=mode==="adult"&&!changedMode&&values.has("adults");
  truthDareSetup.names=String(values.get("names")||"");
  const decks=availableTruthDareDecks(mode,truthDareSetup.flirty);
  truthDareSetup.deck=decks.some(deck=>deck.id===values.get("deck"))?values.get("deck"):"all";
}

function truthDareDeckCards(decks,kind) {
  return decks.flatMap(deck=>deck[kind].map(text=>({text,deck:deck.label})));
}

function shuffleTruthDareCards(cards,last) {
  const queue=cards.slice();
  for(let i=queue.length-1;i>0;i--){
    const swap=Math.floor(Math.random()*(i+1));
    [queue[i],queue[swap]]=[queue[swap],queue[i]];
  }
  if(queue.length>1&&queue.at(-1)?.text===last){
    [queue[0],queue[queue.length-1]]=[queue.at(-1),queue[0]];
  }
  return queue;
}

function startTruthDare(form) {
  readTruthDareSetup(form);
  if(truthDareSetup.mode==="adult"&&!truthDareSetup.adults){
    document.getElementById("truth-dare-status").textContent="Confirm everyone playing is 18 or older to open this deck.";
    return;
  }
  const decks=availableTruthDareDecks(truthDareSetup.mode,truthDareSetup.flirty);
  const selected=truthDareSetup.deck==="all"?decks:decks.filter(deck=>deck.id===truthDareSetup.deck);
  if(!selected.length)return;
  const cards={truth:truthDareDeckCards(selected,"truth"),dare:truthDareDeckCards(selected,"dare")};
  truthDareRound={
    turn:1,
    names:truthDareSetup.names.split(/\r?\n/).map(name=>name.trim()).filter(Boolean),
    group:TRUTH_DARE_AUDIENCES[truthDareSetup.mode],
    card:null,cards,
    piles:{truth:shuffleTruthDareCards(cards.truth),dare:shuffleTruthDareCards(cards.dare)},
    last:{truth:null,dare:null}
  };
  renderTruthDare(true);
}

function drawTruthDareCard(kind) {
  const round=truthDareRound;
  if(!round||round.card||!Object.hasOwn(round.piles,kind))return;
  if(!round.piles[kind].length)round.piles[kind]=shuffleTruthDareCards(round.cards[kind],round.last[kind]);
  const card=round.piles[kind].pop();
  round.last[kind]=card.text;
  round.card={...card,kind};
  renderTruthDare(true);
}

function renderTruthDareSetup() {
  const {mode,deck,names,flirty,adults}=truthDareSetup;
  const decks=availableTruthDareDecks(mode,flirty);
  const total=decks.reduce((sum,item)=>sum+item.truth.length+item.dare.length,0);
  return `<div class="party-card truth-dare-card">
    <h2>Truth or Dare</h2><p>Pick a pile, read the card, and pass the phone when you’re ready.</p>
    <form id="truth-dare-form">
      <div class="spectrum-fields">
        <label for="truth-dare-mode">Group<select id="truth-dare-mode" name="mode">${Object.entries(TRUTH_DARE_AUDIENCES).map(([value,label])=>`<option value="${value}" ${mode===value?"selected":""}>${label}</option>`).join("")}</select></label>
        <label for="truth-dare-deck">Deck<select id="truth-dare-deck" name="deck"><option value="all">All · ${total} cards</option>${decks.map(item=>`<option value="${item.id}" ${deck===item.id?"selected":""}>${item.label} · ${item.truth.length+item.dare.length}</option>`).join("")}</select></label>
      </div>
      ${mode==="adult"?`<div class="truth-dare-adult">
        <label><input type="checkbox" name="adults" ${adults?"checked":""} required> Everyone playing is 18 or older</label>
        <label><input type="checkbox" name="flirty" ${flirty?"checked":""}> Include flirty cards</label>
      </div>`:""}
      <details class="fold" ${names.trim()?"open":""}><summary>Player names (optional)</summary>
        <label for="truth-dare-names">One name per line</label>
        <textarea id="truth-dare-names" name="names" rows="4" placeholder="Maya&#10;Sam">${esc(names)}</textarea>
      </details>
      <p id="truth-dare-status" class="local-status" role="status"></p>
      <button type="submit" class="party-primary">Start game</button>
    </form>
  </div>`;
}

function renderTruthDareRound(round) {
  const name=round.names[(round.turn-1)%round.names.length];
  const title=name?`${name}’s turn`:`Turn ${round.turn}`;
  const card=round.card;
  const label=card?.kind==="truth"?"Truth":"Dare";
  return `<div class="party-card truth-dare-card">
    <div class="truth-dare-head"><div><p>${round.group}</p><h2>${esc(title)}</h2></div>
    <button type="button" class="chip" data-truth-dare="end">End game</button></div>
    ${card?`<div class="truth-dare-face is-${card.kind}">
      <div class="truth-dare-face-label"><span>${label}</span><span>${esc(card.deck)}</span></div>
      <p tabindex="-1" id="truth-dare-prompt">${esc(card.text)}</p>
    </div>
    <div class="truth-dare-actions">
      <button type="button" class="chip" data-truth-dare="pass">Pass card</button>
      <button type="button" class="party-primary" data-truth-dare="next">Next player</button>
    </div>`:`<p class="truth-dare-pick">Draw from either pile.</p>
    <div class="truth-dare-piles">
      <button type="button" class="truth-dare-pile is-truth" data-truth-dare="truth"><span class="truth-dare-symbol" aria-hidden="true">?</span><strong>Truth</strong><span>Draw a question</span></button>
      <button type="button" class="truth-dare-pile is-dare" data-truth-dare="dare"><span class="truth-dare-symbol" aria-hidden="true">✦</span><strong>Dare</strong><span>Draw a challenge</span></button>
    </div>`}
  </div>`;
}

function renderTruthDare(focus=false) {
  const root=document.getElementById("truth-dare");
  root.innerHTML=truthDareRound?renderTruthDareRound(truthDareRound):renderTruthDareSetup();
  if(focus)root.querySelector("#truth-dare-prompt, .truth-dare-pile, .party-primary")?.focus({preventScroll:true});
}

function initTruthDare() {
  const root=document.getElementById("truth-dare");
  root.addEventListener("submit",event=>{
    if(event.target.id!=="truth-dare-form")return;
    event.preventDefault();
    startTruthDare(event.target);
  });
  root.addEventListener("change",event=>{
    if(event.target.form?.id!=="truth-dare-form")return;
    readTruthDareSetup(event.target.form);
    if(["mode","flirty"].includes(event.target.name))renderTruthDare();
  });
  root.addEventListener("click",event=>{
    const action=event.target.closest("[data-truth-dare]")?.dataset.truthDare;
    if(!truthDareRound||!action)return;
    if(action==="truth"||action==="dare"){drawTruthDareCard(action);return;}
    if(action==="end"){
      truthDareRound=null;
      truthDareSetup.adults=false;
    } else if(truthDareRound.card&&action==="pass"){
      truthDareRound.card=null;
    } else if(truthDareRound.card&&action==="next"){
      truthDareRound.turn++;
      truthDareRound.card=null;
    } else return;
    renderTruthDare(true);
  });
}
