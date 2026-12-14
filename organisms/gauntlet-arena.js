// Symmetric physical combat arena for the starting gauntlet.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const inside=(p,x,y)=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h;
export function createGauntletArena(width,height){
 const w=width,h=height;
 const sticky=[];
 for(const sx of [.25,.75])for(const sy of [.25,.75])sticky.push({x:(sx-.125)*w,y:(sy-.125)*h,w:.25*w,h:.25*h});
 const walls=[];
 // Four mirrored corner alcoves. Each pair forms an inward-facing L.
 for(const sx of [1,-1])for(const sy of [1,-1]){
  const x=sx>0?.16*w:.84*w,y=sy>0?.16*h:.84*h;
  walls.push({x1:x,y1:y,x2:x,y2:y+sy*.13*h},{x1:x,y1:y,x2:x+sx*.13*w,y2:y});
 }
 const ravines=[.25,.75].map(x=>({x:x*w,width:w*.026,bridges:[.045*h,.5*h,.955*h],bridgeHalf:h*.035}));
 const geysers=[
  {x:.5*w,y:.19*h,phase:0},{x:.5*w,y:.81*h,phase:60},
  {x:.37*w,y:.5*h,phase:120},{x:.63*w,y:.5*h,phase:180}
 ].map((g,i)=>({...g,radius:Math.min(w,h)*.055,period:240,duration:48,id:i}));
 const grass=[
  {x:.095*w,y:.36*h,w:.16*w,h:.12*h},{x:.745*w,y:.36*h,w:.16*w,h:.12*h},
  {x:.095*w,y:.52*h,w:.16*w,h:.12*h},{x:.745*w,y:.52*h,w:.16*w,h:.12*h}
 ];
 const fruit=[
  {id:"northwest",x:.075*w,y:.075*h},{id:"northeast",x:.925*w,y:.075*h},
  {id:"southwest",x:.075*w,y:.925*h},{id:"southeast",x:.925*w,y:.925*h}
 ];
 return{width:w,height:h,sticky,walls,ravines,geysers,grass,fruit};
}
function collideWall(agent,wall){
 const r=Math.max(2,(agent.radius||3)*(agent.massScale||1)*.72);
 const dx=wall.x2-wall.x1,dy=wall.y2-wall.y1,len2=dx*dx+dy*dy;
 const t=len2?clamp(((agent.x-wall.x1)*dx+(agent.y-wall.y1)*dy)/len2,0,1):0;
 const px=wall.x1+dx*t,py=wall.y1+dy*t,ox=agent.x-px,oy=agent.y-py,d=Math.hypot(ox,oy);
 if(d>=r)return;
 const nx=d>.001?ox/d:(dy?1:0),ny=d>.001?oy/d:(dy?0:1),push=r-d;
 agent.x+=nx*push;agent.y+=ny*push;
 const vn=(agent.vx||0)*nx+(agent.vy||0)*ny;
 if(vn<0){agent.vx-=nx*vn*1.35;agent.vy-=ny*vn*1.35}
}
export function prepareGauntletArena(world,arena){
 if(!arena)return;
 for(const a of world.agents||[]){if(a.dead)continue;const sticky=arena.sticky.some(p=>inside(p,a.x,a.y));if(sticky&&!a.gauntletSticky){a.vx=(a.vx||0)*.25;a.vy=(a.vy||0)*.25}a.gauntletSticky=sticky;a.hiddenInGrass=arena.grass.some(p=>inside(p,a.x,a.y))}
}
export function updateGauntletArena(world,arena,dt=1){
 if(!arena)return;
 const tick=world.tick||0;
 for(const a of world.agents||[]){
  if(a.dead)continue;
  const r=Math.max(2,(a.radius||3)*(a.massScale||1)*.72);
  a.x=clamp(a.x,r,arena.width-r);a.y=clamp(a.y,r,arena.height-r);
  const sticky=arena.sticky.some(p=>inside(p,a.x,a.y));if(sticky&&!a.gauntletSticky){a.vx=(a.vx||0)*.25;a.vy=(a.vy||0)*.25}a.gauntletSticky=sticky;
  a.hiddenInGrass=arena.grass.some(p=>inside(p,a.x,a.y));
  for(const wall of arena.walls)collideWall(a,wall);
  for(const ravine of arena.ravines){
   const dx=Math.abs(a.x-ravine.x),onBridge=ravine.bridges.some(y=>Math.abs(a.y-y)<ravine.bridgeHalf);
   if(dx<ravine.width*.5+r&&!onBridge){
    const side=a.x<ravine.x?-1:1;a.x=ravine.x+side*(ravine.width*.5+r);
    if(a.vx*side<0)a.vx=-a.vx*.28;
   }
  }
  for(const geyser of arena.geysers){
   const active=((tick+geyser.phase)%geyser.period+geyser.period)%geyser.period<geyser.duration;
   if(!active)continue;
   const d=Math.hypot(a.x-geyser.x,a.y-geyser.y);
   if(d<geyser.radius+r){
    const falloff=1-d/(geyser.radius+r),damage=.00125*falloff*dt;
    if(a.kind==="centipede"&&Number.isFinite(a.hp)){a.hp=Math.max(0,a.hp-damage*Math.max(.01,a.maxHp||1));a.health=a.hp/Math.max(.01,a.maxHp||1)}else a.health=Math.max(0,(a.health??1)-damage);
    a.injury=Math.min(1,(a.injury||0)+damage*1.4);
    const nx=(a.x-geyser.x)/(d||1),ny=(a.y-geyser.y)/(d||1);
    a.vx=(a.vx||0)+nx*.16*falloff;a.vy=(a.vy||0)+ny*.16*falloff;
    a.lastHazard="fire-geyser";
   }
  }
 }
}
export function drawGauntletArena(ctx,arena,tick=0){
 if(!ctx||!arena)return;
 ctx.save();
 // Yellow adhesive mats, exactly four mirrored quarter-arena patches.
 for(const p of arena.sticky){ctx.fillStyle="rgba(242,197,43,.24)";ctx.strokeStyle="rgba(255,218,73,.72)";ctx.lineWidth=1.2;ctx.fillRect(p.x,p.y,p.w,p.h);ctx.strokeRect(p.x,p.y,p.w,p.h);ctx.fillStyle="rgba(255,226,94,.17)";for(let x=p.x+5;x<p.x+p.w;x+=10)for(let y=p.y+5;y<p.y+p.h;y+=10){ctx.beginPath();ctx.arc(x,y,1,0,Math.PI*2);ctx.fill()}}
 // Ravines are dark, impassable cuts; three bridges cross each one.
 for(const r of arena.ravines){ctx.fillStyle="#10131b";ctx.fillRect(r.x-r.width/2,0,r.width,arena.height);ctx.fillStyle="#59636a";for(const y of r.bridges){ctx.fillRect(r.x-r.width*.9,y-r.bridgeHalf,r.width*1.8,r.bridgeHalf*2);ctx.strokeStyle="#aab7b5";ctx.lineWidth=1;ctx.strokeRect(r.x-r.width*.9,y-r.bridgeHalf,r.width*1.8,r.bridgeHalf*2);for(let x=r.x-r.width*.75;x<r.x+r.width*.75;x+=6){ctx.beginPath();ctx.moveTo(x,y-r.bridgeHalf);ctx.lineTo(x,y+r.bridgeHalf);ctx.stroke()}}}
 // Corner walls and a bright perimeter make the rectangular arena legible.
 ctx.strokeStyle="#b5c7c8";ctx.lineWidth=Math.max(1,arena.width*.0025);for(const wall of arena.walls){ctx.beginPath();ctx.moveTo(wall.x1,wall.y1);ctx.lineTo(wall.x2,wall.y2);ctx.stroke()}
 ctx.strokeStyle="#d4e2df";ctx.lineWidth=Math.max(1,arena.width*.003);ctx.strokeRect(0,0,arena.width,arena.height);
 // Tall grass gives cover and a visible habitat cue.
 for(const p of arena.grass){ctx.fillStyle="rgba(43,111,66,.35)";ctx.fillRect(p.x,p.y,p.w,p.h);ctx.strokeStyle="rgba(109,190,99,.7)";ctx.lineWidth=1;for(let x=p.x+3;x<p.x+p.w;x+=5){ctx.beginPath();ctx.moveTo(x,p.y+p.h);ctx.quadraticCurveTo(x-4,p.y+p.h*.4,x+Math.sin(x)*3,p.y+3);ctx.stroke()}}
 // Intermittent fire columns use the same deterministic phase as damage.
 for(const g of arena.geysers){const phase=((tick+g.phase)%g.period+g.period)%g.period,active=phase<g.duration;ctx.fillStyle="rgba(230,83,35,.18)";ctx.beginPath();ctx.arc(g.x,g.y,g.radius,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#b95c37";ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(g.x,g.y,g.radius*.72,0,Math.PI*2);ctx.stroke();if(active){const pulse=.72+.28*Math.sin(tick*.9+g.id);ctx.fillStyle="rgba(255,105,30,.25)";ctx.beginPath();ctx.arc(g.x,g.y,g.radius*pulse,0,Math.PI*2);ctx.fill();for(let i=0;i<9;i++){const a=i/9*Math.PI*2+tick*.035,reach=g.radius*(.55+.45*Math.sin(tick*.21+i));ctx.strokeStyle=i%2?"#ff9a38":"#ffe17b";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(g.x+Math.cos(a)*4,g.y+Math.sin(a)*4);ctx.quadraticCurveTo(g.x+Math.cos(a+.2)*reach*.6,g.y+Math.sin(a+.2)*reach*.6,g.x+Math.cos(a)*reach,g.y+Math.sin(a)*reach);ctx.stroke()}}}
 ctx.restore();
}
