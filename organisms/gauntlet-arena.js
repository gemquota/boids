// Symmetric indoor combat room. No habitat, terrain, or vegetation.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const inside=(p,x,y)=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h;
export function createGauntletArena(width,height){
 const w=width,h=height,armW=w*.14,armH=h*.14;
 const sticky=[{x:w*.43,y:0,w:armW,h:h*.36},{x:w*.43,y:h*.64,w:armW,h:h*.36},{x:0,y:h*.43,w:w*.36,h:armH},{x:w*.64,y:h*.43,w:w*.36,h:armH}];
 const walls=[],thickness=Math.max(.5,Math.min(w,h)*.035);
 for(const sx of [1,-1])for(const sy of [1,-1]){
  const x=sx>0?.2*w:.8*w,y=sy>0?.2*h:.8*h;
  walls.push({x1:x,y1:sy>0?.055*h:.945*h,x2:x,y2:y,thickness},{x1:sx>0?.055*w:.945*w,y1:y,x2:x,y2:y,thickness});
 }
 const ravines=[.32,.68].map(y=>({y:y*h,height:h*.035,bridges:[.045*w,.5*w,.955*w],bridgeHalf:w*.035}));
 const geysers=[{x:.5*w,y:.16*h,phase:0},{x:.5*w,y:.84*h,phase:60},{x:.16*w,y:.5*h,phase:120},{x:.84*w,y:.5*h,phase:180}].map((g,i)=>({...g,radius:Math.min(w,h)*.045,period:240,duration:48,id:i}));
 const fruit=[{id:"northwest",x:.17*w,y:.17*h},{id:"northeast",x:.83*w,y:.17*h},{id:"southwest",x:.17*w,y:.83*h},{id:"southeast",x:.83*w,y:.83*h}];
 return{width:w,height:h,sticky,walls,ravines,geysers,grass:[],fruit,wallThickness:thickness};
}
function collideWall(agent,wall){
 const r=Math.max(.75,(agent.radius||3)*(agent.massScale||1)*.72)+wall.thickness*.5,dx=wall.x2-wall.x1,dy=wall.y2-wall.y1,len2=dx*dx+dy*dy;
 const t=len2?clamp(((agent.x-wall.x1)*dx+(agent.y-wall.y1)*dy)/len2,0,1):0,px=wall.x1+dx*t,py=wall.y1+dy*t,ox=agent.x-px,oy=agent.y-py,d=Math.hypot(ox,oy);
 if(d>=r)return;
 const nx=d>.001?ox/d:(dy?1:0),ny=d>.001?oy/d:(dy?0:1),push=r-d;agent.x+=nx*push;agent.y+=ny*push;
 const vn=(agent.vx||0)*nx+(agent.vy||0)*ny;if(vn<0){agent.vx-=nx*vn*1.35;agent.vy-=ny*vn*1.35}
}
export function prepareGauntletArena(world,arena){if(!arena)return;for(const a of world.agents||[]){if(a.dead)continue;const sticky=arena.sticky.some(p=>inside(p,a.x,a.y));if(sticky&&!a.gauntletSticky){a.vx=(a.vx||0)*.25;a.vy=(a.vy||0)*.25}a.gauntletSticky=sticky;a.hiddenInGrass=false}}
export function updateGauntletArena(world,arena,dt=1){
 if(!arena)return;const tick=world.tick||0;
 for(const a of world.agents||[]){if(a.dead)continue;const r=Math.max(.75,(a.radius||3)*(a.massScale||1)*.72);a.x=clamp(a.x,r,arena.width-r);a.y=clamp(a.y,r,arena.height-r);
  const sticky=arena.sticky.some(p=>inside(p,a.x,a.y));if(sticky&&!a.gauntletSticky){a.vx=(a.vx||0)*.25;a.vy=(a.vy||0)*.25}a.gauntletSticky=sticky;
  for(const wall of arena.walls)collideWall(a,wall);
  for(const ravine of arena.ravines){const dy=Math.abs(a.y-ravine.y),onBridge=ravine.bridges.some(x=>Math.abs(a.x-x)<ravine.bridgeHalf);if(dy<ravine.height*.5+r&&!onBridge){const side=a.y<ravine.y?-1:1;a.y=ravine.y+side*(ravine.height*.5+r);if(a.vy*side<0)a.vy=-a.vy*.28}}
  for(const g of arena.geysers){const active=((tick+g.phase)%g.period+g.period)%g.period<g.duration;if(!active)continue;const d=Math.hypot(a.x-g.x,a.y-g.y);if(d<g.radius+r){const falloff=1-d/(g.radius+r),damage=.00125*falloff*dt;if(a.kind==="centipede"&&Number.isFinite(a.hp)){a.hp=Math.max(0,a.hp-damage*Math.max(.01,a.maxHp||1));a.health=a.hp/Math.max(.01,a.maxHp||1)}else a.health=Math.max(0,(a.health??1)-damage);a.injury=Math.min(1,(a.injury||0)+damage*1.4);const nx=(a.x-g.x)/(d||1),ny=(a.y-g.y)/(d||1);a.vx=(a.vx||0)+nx*.16*falloff;a.vy=(a.vy||0)+ny*.16*falloff;a.lastHazard="fire-geyser"}}
 }
}
export function drawGauntletArena(ctx,arena,tick=0){
 if(!ctx||!arena)return;ctx.save();ctx.fillStyle="#20272d";ctx.fillRect(0,0,arena.width,arena.height);
 const step=Math.max(1,Math.min(arena.width,arena.height)*.045);ctx.fillStyle="rgba(255,255,255,.025)";for(let x=0;x<arena.width;x+=step)for(let y=0;y<arena.height;y+=step)ctx.fillRect(x+.5,y+.5,step-1,step-1);
 ctx.strokeStyle="rgba(150,175,184,.22)";ctx.lineWidth=Math.max(1,arena.width*.0015);ctx.strokeRect(0,0,arena.width,arena.height);
 for(const p of arena.sticky){ctx.fillStyle="rgba(242,197,43,.27)";ctx.strokeStyle="rgba(255,218,73,.78)";ctx.lineWidth=1.2;ctx.fillRect(p.x,p.y,p.w,p.h);ctx.strokeRect(p.x,p.y,p.w,p.h);ctx.fillStyle="rgba(255,226,94,.15)";for(let x=p.x+1;x<p.x+p.w;x+=2)for(let y=p.y+1;y<p.y+p.h;y+=2){ctx.beginPath();ctx.arc(x,y,1,0,Math.PI*2);ctx.fill()}}
 for(const r of arena.ravines){ctx.fillStyle="#080d13";ctx.fillRect(0,r.y-r.height/2,arena.width,r.height);ctx.fillStyle="#59636a";for(const x of r.bridges){ctx.fillRect(x-r.bridgeHalf,r.y-r.height*.9,r.bridgeHalf*2,r.height*1.8);ctx.strokeStyle="#aab7b5";ctx.lineWidth=1;ctx.strokeRect(x-r.bridgeHalf,r.y-r.height*.9,r.bridgeHalf*2,r.height*1.8);for(let y=r.y-r.height*.75;y<r.y+r.height*.75;y+=5){ctx.beginPath();ctx.moveTo(x-r.bridgeHalf,y);ctx.lineTo(x+r.bridgeHalf,y);ctx.stroke()}}}
 ctx.strokeStyle="#b5c7c8";ctx.lineCap="square";ctx.lineJoin="miter";for(const wall of arena.walls){ctx.lineWidth=wall.thickness;ctx.beginPath();ctx.moveTo(wall.x1,wall.y1);ctx.lineTo(wall.x2,wall.y2);ctx.stroke()}
 for(const g of arena.geysers){const phase=((tick+g.phase)%g.period+g.period)%g.period,active=phase<g.duration;ctx.fillStyle="rgba(230,83,35,.18)";ctx.beginPath();ctx.arc(g.x,g.y,g.radius,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#b95c37";ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(g.x,g.y,g.radius*.72,0,Math.PI*2);ctx.stroke();if(active){const pulse=.72+.28*Math.sin(tick*.9+g.id);ctx.fillStyle="rgba(255,105,30,.25)";ctx.beginPath();ctx.arc(g.x,g.y,g.radius*pulse,0,Math.PI*2);ctx.fill();for(let i=0;i<9;i++){const angle=i/9*Math.PI*2+tick*.035,reach=g.radius*(.55+.45*Math.sin(tick*.21+i));ctx.strokeStyle=i%2?"#ff9a38":"#ffe17b";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(g.x+Math.cos(angle)*4,g.y+Math.sin(angle)*4);ctx.quadraticCurveTo(g.x+Math.cos(angle+.2)*reach*.6,g.y+Math.sin(angle+.2)*reach*.6,g.x+Math.cos(angle)*reach,g.y+Math.sin(angle)*reach);ctx.stroke()}}}
 ctx.restore();
}
