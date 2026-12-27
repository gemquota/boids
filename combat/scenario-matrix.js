const livingCentipede=(world,id)=>world?.agents?.find(a=>String(a.id)===String(id)&&!a.dead&&a.kind==="centipede")||null;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:min));

export function startDuoMatrix(world,{duoCount=16,duration=1800,rosterIds=null}={}) {
  if(!Array.isArray(world?.agents))return{status:"invalid",reason:"missing-world"};
  const wanted=Math.max(1,Math.min(16,Math.floor(duoCount)||16));
  const roster=rosterIds?rosterIds.map(id=>livingCentipede(world,id)).filter(Boolean):world.agents.filter(a=>!a.dead&&a.kind==="centipede").slice(0,wanted*2);
  if(roster.length<wanted*2)return{status:"insufficient-roster",required:wanted*2,available:roster.length};
  const selected=roster.slice(0,wanted*2),matches=[];
  world.arena=null;world.arenaTournament=null;world.playerCombatStates={};
  for(const organism of selected)organism.playerControlled=false;
  for(let i=0;i<wanted;i++){
    const a=selected[i*2],b=selected[i*2+1],match={id:i+1,aId:a.id,bId:b.id,status:"active",remaining:clamp(duration,60,36000),duration:clamp(duration,60,36000),outcome:null};
    a.arenaTargetId=b.id;a.arenaDuoId=match.id;b.arenaTargetId=a.id;b.arenaDuoId=match.id;matches.push(match);
  }
  world.arenaTournament={status:"active",format:"16-duo",startedAt:world.tick||0,matches,score:{aWins:0,bWins:0,draws:0},history:[]};
  return{status:"started",tournament:world.arenaTournament};
}

export function advanceDuoMatrix(world,dt=1) {
  const tournament=world?.arenaTournament;
  if(!tournament||tournament.status!=="active")return tournament||null;
  for(const match of tournament.matches){
    if(match.status!=="active")continue;
    const a=livingCentipede(world,match.aId),b=livingCentipede(world,match.bId);
    match.remaining=Math.max(0,match.remaining-Math.max(0,Number(dt)||0));
    let outcome=null;
    if(!a&&!b)outcome="draw";else if(!b)outcome="a-win";else if(!a)outcome="b-win";
    else if(match.remaining<=0){const delta=(a.health??1)-(b.health??1);outcome=Math.abs(delta)<.025?"draw":delta>0?"a-win":"b-win";}
    if(outcome){
      match.status="complete";match.outcome=outcome;match.completedAt=world.tick||0;
      if(outcome==="a-win")tournament.score.aWins++;else if(outcome==="b-win")tournament.score.bWins++;else tournament.score.draws++;
      tournament.history.push({matchId:match.id,aId:match.aId,bId:match.bId,outcome,tick:world.tick||0});
      const participantA=world.agents.find(agent=>String(agent.id)===String(match.aId)),participantB=world.agents.find(agent=>String(agent.id)===String(match.bId));
      if(participantA){delete participantA.arenaTargetId;delete participantA.arenaDuoId;}if(participantB){delete participantB.arenaTargetId;delete participantB.arenaDuoId;}
    }
  }
  if(tournament.matches.every(m=>m.status==="complete")){tournament.status="complete";tournament.completedAt=world.tick||0;}
  return tournament;
}

export function configureAncientDuel(world,aId,bId,{segments=240}={}) {
  const a=livingCentipede(world,aId),b=livingCentipede(world,bId);
  if(!a||!b||a===b)return{status:"invalid"};
  const count=Math.floor(clamp(segments,240,480));
  for(const organism of [a,b]){
    organism.playerControlled=false;organism.segments=count;organism.age=Math.max(organism.age||0,1200);organism.lifeStage="ancient";
    organism.health=1;organism.injury=0;organism.dead=false;organism.energy=Math.max(organism.energy||0,2.2);
    organism.segmentTrail=[];organism.bodySegments=[];organism.segmentDamage=[];
    organism.arenaTargetId=organism===a?b.id:a.id;
  }
  world.arena={status:"idle",round:0,playerId:null,opponentId:null,remaining:0,duration:1800,score:{wins:0,losses:0,draws:0},history:[]};
  world.arenaTournament=null;
  return{status:"configured",combatants:[a.id,b.id],segments:count};
}
