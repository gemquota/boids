// Head-centred centipede HUD. Read-only: all values come from the organism or explicit display-only proxies.
export const ACTIVITY_VISUAL_CATALOG = Object.freeze([
 {id:"feeding",label:"Feeding",group:"behaviour",source:"activity + feedProgress",status:"live",shape:"head-hud"},
 {id:"drinking",label:"Drinking",group:"behaviour",source:"activity + thirst",status:"live",shape:"head-hud"},
 {id:"huddling",label:"Socializing",group:"social",source:"activity",status:"live",shape:"head-hud"},\n {id:"grooming",label:"Grooming",group:"behaviour",source:"surface debris and irritation maintenance",status:"live",shape:"head-hud"},
 {id:"hunting",label:"Hunting",group:"behaviour",source:"predatory target state",status:"catalogued",shape:"head-hud"},
 {id:"mating",label:"Mating",group:"reproduction",source:"reproduction pair state",status:"live",shape:"head-hud"},
 {id:"nesting",label:"Nesting",group:"reproduction",source:"nesting state",status:"catalogued",shape:"head-hud"},
 {id:"fleeing",label:"Fleeing",group:"behaviour",source:"threat response",status:"catalogued",shape:"head-hud"},
 {id:"exploring",label:"Exploring",group:"behaviour",source:"exploration state",status:"catalogued",shape:"head-hud"},
 {id:"probing",label:"Sensory probing",group:"senses",source:"active probe state",status:"catalogued",shape:"head-hud"},
 {id:"defending",label:"Defending",group:"behaviour",source:"defensive posture",status:"catalogued",shape:"head-hud"},
 {id:"fusing",label:"Fusion",group:"fusion",source:"fusion transition",status:"catalogued",shape:"head-hud"},
 {id:"resting",label:"Resting",group:"behaviour",source:"low-activity state",status:"catalogued",shape:"head-hud"},
 {id:"injury",label:"Injury",group:"physiology",source:"injury / health",status:"derived",shape:"head-hud"},
 {id:"low-energy",label:"Low energy",group:"physiology",source:"energy",status:"derived",shape:"head-hud"},
 {id:"thirst",label:"Thirst",group:"physiology",source:"thirst",status:"derived",shape:"head-hud"},
 {id:"thermal-stress",label:"Thermal stress",group:"physiology",source:"thermal stress",status:"derived",shape:"head-hud"},
 {id:"cold-stress",label:"Cold stress",group:"physiology",source:"cold stress",status:"derived",shape:"head-hud"},
 {id:"locomotion",label:"Locomotion",group:"movement",source:"velocity",status:"derived",shape:"head-hud"},
 {id:"collision",label:"Collision",group:"interaction",source:"impactFlash",status:"live",shape:"head-hud"},
 {id:"terrain-contact",label:"Terrain contact",group:"interaction",source:"foot contact events",status:"catalogued",shape:"head-hud"},
 {id:"plant-contact",label:"Plant contact",group:"interaction",source:"plant collision events",status:"catalogued",shape:"head-hud"},
 {id:"organism-contact",label:"Organism contact",group:"interaction",source:"body collision events",status:"catalogued",shape:"head-hud"},
 {id:"vibration",label:"Substrate vibration",group:"senses",source:"vibration memory",status:"catalogued",shape:"head-hud"},
 {id:"chemical-trail",label:"Chemical trail",group:"senses",source:"pheromone gradient",status:"catalogued",shape:"head-hud"},
 {id:"reproduction",label:"Reproduction",group:"reproduction",source:"reproduction event",status:"catalogued",shape:"head-hud"},
 {id:"death",label:"Death",group:"physiology",source:"dead",status:"derived",shape:"head-hud"}
]);
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const finite=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
function ring(ctx,r,start,end,color,width=1.2,alpha=1){
 ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";
 ctx.beginPath();ctx.arc(0,0,r,start,end);ctx.stroke();
}
function conditionArc(ctx,r,value,color,center,span,width,alpha=1){
 const v=clamp(value,0,1);
 // Small on-screen organisms can collapse the inner HUD rings. Canvas arc()
 // rejects negative radii, so skip invalid geometry before touching the context.
 if(!Number.isFinite(r)||r<=0||!Number.isFinite(width)||width<=0||v<=.015)return;
 const start=center-span*.5;
 ctx.save();ctx.lineCap="round";
 ctx.globalAlpha=alpha*.16;ctx.strokeStyle=color;ctx.lineWidth=width;
 ctx.beginPath();ctx.arc(0,0,r,start,start+span);ctx.stroke();
 ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width*1.12;
 ctx.beginPath();ctx.arc(0,0,r,start,start+span*v);ctx.stroke();
 ctx.restore();
}
function drawChevron(ctx,angle,r,size,color,alpha){
 ctx.save();ctx.rotate(angle);ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=1.15;ctx.lineCap="round";ctx.lineJoin="round";
 ctx.beginPath();ctx.moveTo(r-size,-size*.72);ctx.lineTo(r,r*0);ctx.lineTo(r-size,size*.72);ctx.stroke();ctx.restore();
}
function drawSocialGlyph(ctx,kind,pulse){
 const s=3.1+pulse*.65;ctx.save();ctx.globalAlpha=.9+pulse*.1;ctx.strokeStyle="#f08fbd";ctx.fillStyle="#f08fbd";ctx.lineWidth=.9;
 if(kind==="mating"){
  ctx.beginPath();ctx.moveTo(0,s*1.35);ctx.bezierCurveTo(-s*.55,s*.8,-s*1.55,s*.05,-s*.9,-s*.65);ctx.bezierCurveTo(-s*.45,-s*1.1,0,-s*.65,0,-s*.35);ctx.bezierCurveTo(0,-s*.65,s*.45,-s*1.1,s*.9,-s*.65);ctx.bezierCurveTo(s*1.55,s*.05,s*.55,s*.8,0,s*1.35);ctx.fill();
 }else if(kind==="fusing"){
  ctx.fillRect(-s*.22,-s, s*.44,s*2);ctx.fillRect(-s,-s*.22,s*2,s*.44);
 }else{
  ctx.beginPath();ctx.moveTo(-s,-s*.65);ctx.lineTo(s,-s*.65);ctx.lineTo(s,s*.45);ctx.lineTo(-s*.25,s*.45);ctx.lineTo(-s*.75,s*1.0);ctx.lineTo(-s*.55,s*.45);ctx.lineTo(-s,s*.45);ctx.closePath();ctx.fill();
 }
 ctx.restore();
}
function activityProgress(agent){
 if(agent.activity==="feeding"&&Number.isFinite(agent.feedProgress))return clamp(agent.feedProgress,0,1);
 if(agent.activity==="mating"&&Number.isFinite(agent.courtshipProgress))return clamp(agent.courtshipProgress,0,1);
 if(agent.activity==="fusing"&&Number.isFinite(agent.fusionProgress))return clamp(agent.fusionProgress,0,1);
 return null;
}
function stageProgress(agent){
 // Display-only age bands aligned to the current juvenile/adult transition at age 900.
 // These bands do not alter reproduction, growth, lifespan or simulation state.
 const age=Math.max(0,finite(agent.age));
 const bounds=[900,6000,12000,18000];
 const index=age<bounds[0]?0:age<bounds[1]?1:age<bounds[2]?2:3;
 const start=index===0?0:bounds[index-1],end=bounds[index]??24000;
 return clamp((age-start)/Math.max(1,end-start),0,1);
}
function drawHeadHud(ctx,agent,tick,scale){
 const zoom=Number.isFinite(scale)&&scale>0?scale:1,inv=1/zoom,radius=Math.max(2,finite(agent.radius,3)),outer=Math.max(24,radius*3.4)*inv;
 const phase=tick*.16+(agent.id||0)*.71,pulse=.5+.5*Math.sin(phase);
 const speed=Math.hypot(finite(agent.vx),finite(agent.vy)),moveAngle=Math.atan2(finite(agent.vy),finite(agent.vx));
 const senses=agent.senses||[],senseStrength=clamp(senses.reduce((sum,s)=>sum+clamp(s.confidence??0,0,1),0)/Math.max(1,senses.length),0,1);
 const active=!!agent.activity&&!agent.dead,progress=activityProgress(agent);
 const intentColor="#83d58d",social=agent.activity==="mating"?"mating":agent.activity==="grooming"?"grooming":(agent.activity==="fusing"||agent.fusionTransition||agent.fusionProgress>0)?"fusing":(agent.activity==="huddling"||agent.socialGroupId!=null)?"social":null;
 ctx.save();ctx.translate(agent.x,agent.y);
 // Movement V marks occupy an implied outer circle; sensing ticks share it, slightly inward.
 if(speed>.025){
  const count=clamp(Math.round(2+speed*2),2,5);
  for(let i=0;i<count;i++)drawChevron(ctx,moveAngle+(i-(count-1)/2)*.28,outer,2.3*inv,"#65d9d2",.48+clamp(speed/2,0,1)*.45);
 }
 const senseCount=Math.min(5,Math.max(2,senses.length?Math.ceil(senses.length/3):3));
 for(let i=0;i<senseCount;i++){
  const a=moveAngle+(i-(senseCount-1)/2)*.34;
  ctx.save();ctx.rotate(a);ctx.globalAlpha=.24+senseStrength*.65;ctx.strokeStyle="#b99aff";ctx.lineWidth=.9;
  ctx.beginPath();ctx.moveTo(outer-4.2*inv,-1.1*inv);ctx.lineTo(outer-4.2*inv,1.1*inv);ctx.stroke();ctx.restore();
 }
 // Green intent ring: measured progress when available, breathing pulse otherwise.
 if(active){
  const r=outer-7*inv,alpha=.52+pulse*.32;
  ring(ctx,r,0,TAU,"#83d58d",.75*inv,.18);
  if(progress!==null)ring(ctx,r,-Math.PI/2,-Math.PI/2+TAU*progress,intentColor,1.7*inv,alpha);
  else ring(ctx,r,-Math.PI/2,-Math.PI/2+TAU*(.22+.18*pulse),intentColor,1.6*inv,alpha);
 }
 // Social state is one solid, pulsing glyph at the shared head origin.
 if(social){ctx.save();ctx.scale(inv,inv);ctx.translate(0,0);drawSocialGlyph(ctx,social,pulse);ctx.restore();}
 // Compact condition bars. Hunger is a pressure estimate from the existing energy reserve,
 // because the live model has no independent hunger accumulator yet.
 const energy=clamp(finite(agent.energy,1)/2.8,0,1);
 const hunger=Number.isFinite(agent.hunger)?clamp(agent.hunger,0,1):clamp((.82-finite(agent.energy,1))/.82,0,1);
 const thirst=clamp(finite(agent.thirst)/1.5,0,1);
 const health=clamp(finite(agent.health,1),0,1);
 const stage=stageProgress(agent);
 // Prefer an authoritative mood value; otherwise show a clearly display-only valence estimate from current needs and condition.
 const moodScore=Number.isFinite(agent.mood)?clamp(agent.mood,-1,1):clamp((finite(agent.energy,1)-.9)*.55-finite(agent.thirst)*.42-(1-health)*.65-Math.max(finite(agent.thermalStress),finite(agent.coldStress))*.3+(agent.activity==="huddling"?.12:0),-1,1);
 const mood=(moodScore+1)*.5;
 // Context-sensitive condition arcs sit inside the radial HUD rather than forming
 // a second rectangular dashboard around the organism.
 const inner=Math.max(2.5*inv,outer-11.2*inv),secondary=Math.max(1.25*inv,inner-2.4*inv),arcWidth=Math.min(1.55*inv,inner*.32),arcSpan=.76;
 if(energy<.88)conditionArc(ctx,inner,1-energy,"#f0d35f",-Math.PI/2,arcSpan,arcWidth,.9);
 if(stage>.035)conditionArc(ctx,secondary,stage,"#b99aff",-Math.PI/2- .73,arcSpan*.82,arcWidth*.82,.72);
 if(hunger>.12)conditionArc(ctx,inner,hunger,"#f0a04b",Math.PI,arcSpan,arcWidth,.92);
 if(thirst>.12)conditionArc(ctx,inner,thirst,"#54a9f5",0,arcSpan,arcWidth,.92);
 if(health<.985)conditionArc(ctx,inner,1-health,"#ed626b",Math.PI/2,arcSpan,arcWidth,1);
 if(Math.abs(moodScore)>.18)conditionArc(ctx,secondary,Math.abs(moodScore),"#ed8fbd",Math.PI/2+.78,arcSpan*.82,arcWidth*.82,.78);
 ctx.restore();
}
export function deriveActivitySignals(agent){
 const signals=[];
 if(agent.dead)return[{id:"death",strength:1}];
 if(agent.activity)signals.push({id:agent.activity,strength:1,progress:activityProgress(agent)});
 if((agent.injury||0)>.04||(agent.health??1)<.82)signals.push({id:"injury",strength:clamp(Math.max(agent.injury||0,1-(agent.health??1)),0,1)});
 if((agent.energy??1)<.55)signals.push({id:"low-energy",strength:clamp((.55-(agent.energy??1))/.55,0,1)});
 if((agent.thirst||0)>.45)signals.push({id:"thirst",strength:clamp((agent.thirst-.45)/1.05,0,1)});
 const thermal=Math.max(agent.thermalStress||0,agent.coldStress||0);
 if(thermal>.12)signals.push({id:agent.coldStress>agent.thermalStress?"cold-stress":"thermal-stress",strength:clamp(thermal,0,1)});
 const speed=Math.hypot(agent.vx||0,agent.vy||0);
 if(speed>.12&&!agent.nesting)signals.push({id:"locomotion",strength:clamp(speed/2,0,1),angle:Math.atan2(agent.vy||0,agent.vx||0)});
 if(agent.impactFlash)signals.push({id:"collision",strength:clamp(agent.impactFlash.impulse||.5,0,1),age:Math.max(0,(agent._visualTick??agent.impactFlash.tick)-agent.impactFlash.tick)});
 for(const signal of agent.activityVisuals||[])if(ACTIVITY_VISUAL_CATALOG.some(item=>item.id===signal.id))signals.push({...signal});
 for(const event of agent.visualEvents||[])if(ACTIVITY_VISUAL_CATALOG.some(item=>item.id===event.id)){const age=Math.max(0,(agent._visualTick??event.tick??0)-(event.tick??0));if(age<18)signals.push({...event,age,strength:clamp(event.strength??1,0,1)*(1-age/18)});}
 return signals;
}
export function drawActivityVisualization(ctx,agent,tick,{scale=1,enabled=true}={}){
 if(!enabled||!ctx||!agent)return[];
 const signals=deriveActivitySignals({...agent,_visualTick:tick});
 if(agent.dead){drawHeadHud(ctx,agent,tick,scale);return signals;}
 drawHeadHud(ctx,agent,tick,scale);
 return signals;
}
