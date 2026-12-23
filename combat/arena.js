const alive=(world,id)=>world?.agents?.find(a=>String(a.id)===String(id)&&!a.dead)??null;

export function createArenaState(){return{status:"idle",round:0,playerId:null,opponentId:null,remaining:0,duration:1800,score:{wins:0,losses:0,draws:0},history:[]};}

export function startArenaRound(world,playerId,opponentId,{duration=1800}={}){
 if(!world?.agents||String(playerId)===String(opponentId))return{status:"invalid",arena:world?.arena??createArenaState()};
 const player=alive(world,playerId),opponent=alive(world,opponentId);
 if(!player||!opponent||player.kind!=="centipede"||opponent.kind!=="centipede")return{status:"invalid",arena:world.arena??createArenaState()};
 const previous=world.arena??createArenaState();
 const round=previous.round+1;
 world.arena={...previous,status:"active",round,playerId:player.id,opponentId:opponent.id,duration:Math.max(60,Math.floor(duration)),remaining:Math.max(60,Math.floor(duration)),startedAt:world.tick||0,completedAt:null};
 player.lockedTargetId=opponent.id;
 opponent.arenaTargetId=player.id;
 return{status:"started",arena:world.arena};
}

export function advanceArenaRound(world,dt=1){
 const arena=world?.arena;
 if(!arena||arena.status!=="active")return arena??null;
 const player=alive(world,arena.playerId),opponent=alive(world,arena.opponentId);
 arena.remaining=Math.max(0,arena.remaining-Math.max(0,Number(dt)||0));
 let outcome=null;
 if(!player&&!opponent)outcome="draw";
 else if(!opponent)outcome="win";
 else if(!player)outcome="loss";
 else if(arena.remaining<=0){
  const hp=(player.health??1)-(opponent.health??1);
  outcome=Math.abs(hp)<.025?"draw":hp>0?"win":"loss";
 }
 if(outcome){
  arena.status="complete";arena.outcome=outcome;arena.completedAt=world.tick||0;
  arena.score[outcome==="win"?"wins":outcome==="loss"?"losses":"draws"]++;
  arena.history.push({round:arena.round,outcome,playerHealth:player?.health??0,opponentHealth:opponent?.health??0,tick:world.tick||0});
  if(arena.history.length>32)arena.history.shift();
  if(player)player.lockedTargetId=null;
  if(opponent)delete opponent.arenaTargetId;
 }
 return arena;
}

export function startNextArenaRound(world,options={}){
 const arena=world?.arena;
 if(!arena||arena.status!=="complete")return{status:"not-ready",arena:arena??createArenaState()};
 const player=alive(world,arena.playerId);
 if(!player)return{status:"player-unavailable",arena};
 let opponent=alive(world,arena.opponentId);
 if(!opponent)opponent=world.agents.filter(a=>!a.dead&&a.kind==="centipede"&&String(a.id)!==String(player.id))
  .sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0]??null;
 if(!opponent)return{status:"no-opponent",arena};
 return startArenaRound(world,player.id,opponent.id,{duration:options.duration??arena.duration});
}
