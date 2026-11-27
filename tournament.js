const SPECTRUM_TOURNAMENT_KEY = "weblib:spectrum-tournament";
const tournamentOptions = { names:"Team A\nTeam B\nTeam C", turns:3, deck:"mix" };
let spectrumTournament = null;
let spectrumTournamentPanel = null;
let tournamentRestoring = true;

function spectrumBracketSeeds(size) {
  let seeds=[1,2];
  for(let group=4;group<=size;group*=2)seeds=seeds.flatMap(seed=>[seed,group+1-seed]);
  return seeds;
}

function createSpectrumTournament(names, turns, deck) {
  const teams=names.map((name,index)=>({id:index+1,name}));
  const size=2**Math.ceil(Math.log2(teams.length));
  const seeds=spectrumBracketSeeds(size);
  const stages=[];
  for(let count=size/2;count>=1;count/=2) {
    const stage=stages.length;
    stages.push(Array.from({length:count},(_,index)=>({
      id:`${stage}:${index}`, stage, index, teams:stage===0?seeds.slice(index*2,index*2+2).map(seed=>teams[seed-1]?.id||null):[null,null],
      winner:null,scores:null,bye:false
    })));
  }
  const tournament={teams,stages,turns,deck};
  updateSpectrumBracket(tournament);
  return tournament;
}

function updateSpectrumBracket(tournament) {
  tournament.stages.forEach((matches,stage)=>matches.forEach(match=>{
    if(stage>0)match.teams=tournament.stages[stage-1].slice(match.index*2,match.index*2+2).map(child=>child.winner);
    if(stage===0&&match.teams.includes(null)){
      match.winner=match.teams.find(Boolean);
      match.bye=true;
    }
  }));
}

function spectrumNextMatch(tournament) {
  return tournament.stages.flat().find(match=>!match.winner&&match.teams.every(Boolean))||null;
}
function spectrumChampion(tournament) {
  return tournament.teams.find(team=>team.id===tournament.stages.at(-1)[0].winner)||null;
}
function spectrumBracketTeam(tournament,id){
  return tournament.teams.find(team=>team.id===id);
}

function applySpectrumMatchResult(tournament, match, scores) {
  if(!match||match.winner||!match.teams.every(Boolean)
    ||!Array.isArray(scores)||scores.length!==2||scores.some(score=>!Number.isSafeInteger(score)||score<0)||scores[0]===scores[1])return false;
  match.scores=scores;
  match.winner=match.teams[scores[0]>scores[1]?0:1];
  updateSpectrumBracket(tournament);
  return true;
}

function openSpectrumTournamentSetup() {
  if(spectrumTournament){spectrumTournamentPanel="bracket";renderSpectrum(true);return;}
  tournamentOptions.deck=spectrumSettings.deck;
  spectrumTournamentPanel="setup";renderSpectrum(true);
}
function startSpectrumTournament(form) {
  if(spectrumTournament)return;
  const fields=new FormData(form);
  tournamentOptions.names=String(fields.get("teams")||"");
  tournamentOptions.turns=Number(fields.get("turns"));
  tournamentOptions.deck=fields.get("deck");
  const names=tournamentOptions.names.split(/\r?\n/).map(name=>name.trim()).filter(Boolean);
  const error=document.getElementById("tournament-error");
  if(names.length<3){error.textContent="Enter at least three teams.";return;}
  if(names.some(name=>name.length>40)){error.textContent="Keep each name to 40 characters.";return;}
  if(new Set(names.map(name=>name.toLowerCase())).size!==names.length){error.textContent="Give each team a different name.";return;}
  if(!spectrumEnabledDeck(tournamentOptions.deck).length){error.textContent="Pick built-in scales or add some custom scales first.";return;}
  if(!Number.isInteger(tournamentOptions.turns)||tournamentOptions.turns<1||tournamentOptions.turns>6)return;
  for(let i=names.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[names[i],names[j]]=[names[j],names[i]];}
  spectrumTournament=createSpectrumTournament(names,tournamentOptions.turns,tournamentOptions.deck);
  spectrumTournamentPanel="bracket";
  spectrumCue("start");renderSpectrum(true);
}

function playNextSpectrumMatch() {
  if(!spectrumTournament)return;
  if(spectrumRound?.tournamentMatch){
    spectrumTournamentPanel=null;
    spectrumCue("next");renderSpectrum(true);return;
  }
  const match=spectrumNextMatch(spectrumTournament);
  if(!match)return;
  const rounds=spectrumTournament.turns*2;
  const deck=spectrumEnabledDeck(spectrumTournament.deck).length?spectrumTournament.deck:"built";
  const teams=match.teams.map(id=>({...spectrumBracketTeam(spectrumTournament,id),points:0,streak:0,best:0}));
  spectrumRound={mode:"team", rounds, regulation:rounds, deck, turn:1, active:0, teams, cards:shuffledSpectrumCards(deck),
    phase:"spin", target:null, guess:50, result:null, card:null, tournamentMatch:match.id};
  advanceSpectrumCard(spectrumRound);
  spectrumTournamentPanel=null;
  spectrumCue("start");renderSpectrum(true);
}

function finishSpectrumTournamentMatch(round) {
  if(!spectrumTournament||spectrumRound!==round)return;
  const match=spectrumTournament.stages.flat().find(entry=>entry.id===round.tournamentMatch);
  if(!applySpectrumMatchResult(spectrumTournament,match,round.teams.map(team=>team.points)))return;
  spectrumRound=null;spectrumTournamentPanel="bracket";
  spectrumCue(spectrumChampion(spectrumTournament)?"trophy":"reveal");
  renderSpectrum(true);
}

function renderTournamentSetup(){
  return `<div class="party-card spectrum-card tournament-card">
    <h2>Tournament</h2>
    <p>Enter your teams and play through a knockout bracket. Every completed match sends one team forward.</p>
    <form id="tournament-form">
      <label class="spectrum-field" for="tournament-teams">Team names · one per line</label>
      <textarea id="tournament-teams" name="teams" rows="5" required>${esc(tournamentOptions.names)}</textarea>
      <div class="spectrum-fields">
        <label>Clues per team<select name="turns">${Array.from({length:6},(_,index)=>{
          const turns=index+1;return `<option value="${turns}" ${tournamentOptions.turns===turns?"selected":""}>${turns} · ${turns*2} total</option>`;
        }).join("")}</select></label>
        <label>Scales<select name="deck"><option value="mix" ${tournamentOptions.deck==="mix"?"selected":""}>Built-in + custom</option><option value="built" ${tournamentOptions.deck==="built"?"selected":""}>Built-in only</option><option value="custom" ${tournamentOptions.deck==="custom"?"selected":""}>Custom only</option></select></label>
      </div>
      <p id="tournament-error" class="local-status" role="status"></p>
      <button type="submit" class="party-primary">Create bracket</button>
    </form>
    <details class="fold spectrum-rules"><summary>Tournament rules</summary>
      <p>Teams are shuffled into the bracket. If the team count leaves open slots, selected teams advance with a bye. A center hit is worth 4 points, with 3 and 2 in the outer bands. Teams alternate clues and get the same number of turns. In a tie, each gets one extra turn. Repeat until there’s a winner.</p>
    </details>
    <button type="button" class="chip tournament-entry" data-tournament="back">Back to Spectrum</button>
  </div>`;
}

function spectrumStageName(total,stage){
  return ["Final","Semifinals","Quarterfinals"][total-1-stage]||`Round ${stage+1}`;
}

function renderTournamentTree(tournament,next){
  const matches=tournament.stages;
  const width=158,gutter=27,step=width+gutter;
  const rowHeight=79,matchHeight=62,top=38;
  const graphWidth=matches.length*step-gutter, graphHeight=top+matches[0].length*rowHeight;
  const center=(stage,index)=>top+((index+.5)*2**stage)*rowHeight;
  const lines=matches.slice(0,-1).flatMap((stage,index)=>stage.map(match=>{
    const x=index*step+width,y=center(index,match.index),mid=x+gutter*.49;
    const parentY=center(index+1,Math.floor(match.index/2));
    return `<path d="M ${x} ${y} H ${mid} V ${parentY} H ${(index+1)*step}" class="${match.winner?"is-fed":""}"/>`;
  })).join("");
  return `<div class="tournament-tree-scroll" tabindex="0" aria-label="Tournament bracket. Scroll to see all stages.">
    <div class="tournament-tree" style="--tree-width:${graphWidth}px;--tree-height:${graphHeight}px">
      <svg class="tournament-edges" width="${graphWidth}" height="${graphHeight}" aria-hidden="true">${lines}</svg>
      ${matches.map((stage,index)=>`<section aria-label="${spectrumStageName(matches.length,index)}">
        <h3 class="tournament-stage-label" style="left:${index*step}px">${spectrumStageName(matches.length,index)}</h3>
        ${stage.map(match=>`<div class="tournament-match ${next?.id===match.id?"is-next":""}" data-match="${match.id}" style="--match-width:${width}px;--match-height:${matchHeight}px;--match-x:${index*step}px;--match-y:${center(index,match.index)-matchHeight/2}px">
          ${match.teams.map((id,slot)=>{
            const name=spectrumBracketTeam(tournament,id)?.name||(match.bye?"Bye":"Awaiting winner");
            return `<div class="${id&&id===match.winner?"is-winner":""}${!id?" is-empty":""}"><span title="${esc(name)}">${esc(name)}</span><strong>${match.scores?.[slot]??(id===match.winner&&match.bye?"↗":"")}</strong></div>`;
          }).join("")}</div>`).join("")}
      </section>`).join("")}
    </div></div>`;
}

function renderTournamentBracket(){
  const tournament=spectrumTournament;
  const next=spectrumNextMatch(tournament),winner=spectrumChampion(tournament);
  const playing=Boolean(spectrumRound?.tournamentMatch);
  const completed=tournament.stages.flat().filter(match=>match.scores).length;
  const names=next?.teams.map(id=>spectrumBracketTeam(tournament,id).name);
  return `<div class="party-card spectrum-card tournament-card">
    <h2>${winner?"Tournament complete":"Tournament bracket"}</h2>
    <p>${tournament.teams.length} teams · ${completed} of ${tournament.teams.length-1} matches played</p>
    ${winner?`<div class="tournament-champion"><span>Champion</span><strong>${esc(winner.name)}</strong></div>`:""}
    ${renderTournamentTree(tournament,next)}
    ${next?`<p class="tournament-next-label">${playing?"Match in progress":"Next match"} · <b>${esc(names[0])}</b> vs <b>${esc(names[1])}</b></p>
      <button type="button" class="party-primary" data-tournament="play">${playing?"Resume match":"Play next match"}</button>`:""}
    <button type="button" class="chip tournament-entry" data-tournament="back">Back to Spectrum</button>
    ${winner?'<button type="button" class="chip tournament-entry" data-tournament="new">New tournament</button>':""}
  </div>`;
}

function saveSpectrumTournament() {
  if(tournamentRestoring||!spectrumTournament)return;
  const {teams,stages,turns,deck}=spectrumTournament;
  let match=spectrumRound?.tournamentMatch?spectrumRound:null;
  if(match?.phase==="spin-animation")match={...match,phase:"spin",target:null};
  const results=stages.flat().filter(item=>item.scores).map(item=>({id:item.id,scores:item.scores}));
  store.set(SPECTRUM_TOURNAMENT_KEY,JSON.stringify({names:teams.map(team=>team.name),turns,deck,results,match}));
}

async function initSpectrumTournament(root){
  root.addEventListener("submit",event=>{
    if(event.target.id!=="tournament-form")return;
    event.preventDefault();unlockSpectrumAudio();startSpectrumTournament(event.target);
  });
  root.addEventListener("click",event=>{
    const action=event.target.closest("[data-tournament]")?.dataset.tournament;
    if(!action)return;
    unlockSpectrumAudio();
    if(action==="open"){readSpectrumSetup();openSpectrumTournamentSetup();}
    if(action==="bracket"){spectrumTournamentPanel="bracket";renderSpectrum(true);}
    if(action==="play")playNextSpectrumMatch();
    if(action==="back"){
      const wasSetup=spectrumTournamentPanel==="setup";
      if(!wasSetup&&spectrumRound?.tournamentMatch){spectrumTournamentPanel=null;renderSpectrum(true);return;}
      spectrumTournamentPanel=null;renderSpectrum(true);
    }
    if(action==="new"&&spectrumChampion(spectrumTournament)){
      spectrumTournament=null;spectrumTournamentPanel="setup";
      store.set(SPECTRUM_TOURNAMENT_KEY,"");renderSpectrum(true);
    }
  });
  try{
    const saved=JSON.parse(await store.get(SPECTRUM_TOURNAMENT_KEY));
    if(saved&&Array.isArray(saved.names)&&saved.names.length>=3&&saved.names.every(name=>typeof name==="string"&&name.trim())&&
      Number.isInteger(saved.turns)&&saved.turns>=1&&saved.turns<=6&&["mix","built","custom"].includes(saved.deck)){
      spectrumTournament=createSpectrumTournament(saved.names,saved.turns,saved.deck);
      for(const result of Array.isArray(saved.results)?saved.results:[]){
        const entry=spectrumTournament.stages.flat().find(item=>item.id===result.id);
        applySpectrumMatchResult(spectrumTournament,entry,result.scores);
      }
      const active=saved.match;
      if(active&&active.tournamentMatch===spectrumNextMatch(spectrumTournament)?.id&&
        ["spin","clue","pass","guess","side","reveal"].includes(active.phase)&&Array.isArray(active.teams)&&Array.isArray(active.cards)&&Array.isArray(active.card)){
        spectrumRound=active;spectrumTournamentPanel="bracket";
      }
    }
  }catch{}
  tournamentRestoring=false;
}
