// Activity visualization catalogue and deterministic canvas renderer.
// Signals are derived from authoritative organism state; this module never mutates it.
export const ACTIVITY_VISUAL_CATALOG = Object.freeze([
 {id:"feeding",label:"Feeding",group:"behaviour",color:"#8dff9b",shape:"progress-ring",source:"activity + feedProgress",status:"live"},
 {id:"drinking",label:"Drinking",group:"behaviour",color:"#63d8ff",shape:"double-pulse",source:"activity + thirst",status:"live"},
 {id:"huddling",label:"Huddling",group:"social",color:"#c6a5ff",shape:"shared-halo",source:"activity",status:"live"},
 {id:"hunting",label:"Hunting",group:"behaviour",color:"#ff9a61",shape:"target-ring",source:"predatory target state",status:"catalogued"},
 {id:"mating",label:"Mating",group:"reproduction",color:"#ff83b8",shape:"paired-orbit",source:"reproduction pair state",status:"catalogued"},
 {id:"nesting",label:"Nesting",group:"reproduction",color:"#e5c77c",shape:"concentric-nest",source:"nesting state",status:"catalogued"},
 {id:"fleeing",label:"Fleeing",group:"behaviour",color:"#ff6969",shape:"outward-chevron",source:"threat response",status:"catalogued"},
 {id:"exploring",label:"Exploring",group:"behaviour",color:"#80e4cf",shape:"dashed-orbit",source:"exploration state",status:"catalogued"},
 {id:"probing",label:"Sensory probing",group:"senses",color:"#7de7ff",shape:"antenna-arcs",source:"active probe state",status:"catalogued"},
 {id:"defending",label:"Defending",group:"behaviour",color:"#ff795f",shape:"shield-ring",source:"defensive posture",status:"catalogued"},
 {id:"fusing",label:"Fusion",group:"fusion",color:"#d6a0ff",shape:"converging-rings",source:"fusion transition",status:"catalogued"},
 {id:"resting",label:"Resting",group:"behaviour",color:"#a7b7c8",shape:"slow-breath",source:"low-activity state",status:"catalogued"},
 {id:"injury",label:"Injury",group:"physiology",color:"#ff5757",shape:"broken-ring",source:"injury / health",status:"derived"},
 {id:"low-energy",label:"Low energy",group:"physiology",color:"#ffcf70",shape:"depleting-arc",source:"energy",status:"derived"},
 {id:"thirst",label:"Thirst",group:"physiology",color:"#63caff",shape:"droplet-ring",source:"thirst",status:"derived"},
 {id:"thermal-stress",label:"Thermal stress",group:"physiology",color:"#ff9b70",shape:"heat-wave",source:"thermal stress",status:"derived"},
 {id:"cold-stress",label:"Cold stress",group:"physiology",color:"#91caff",shape:"frost-ring",source:"cold stress",status:"derived"},
 {id:"locomotion",label:"Locomotion",group:"movement",color:"#9be5c1",shape:"velocity-vector",source:"velocity",status:"derived"},
 {id:"collision",label:"Collision",group:"interaction",color:"#f2f7ff",shape:"impact-wave",source:"impactFlash",status:"live"},
 {id:"terrain-contact",label:"Terrain contact",group:"interaction",color:"#c5b28a",shape:"ground-arc",source:"foot contact events",status:"catalogued"},
 {id:"plant-contact",label:"Plant contact",group:"interaction",color:"#8dff9b",shape:"bending-ripple",source:"plant collision events",status:"catalogued"},
 {id:"organism-contact",label:"Organism contact",group:"interaction",color:"#ffb477",shape:"contact-pulse",source:"body collision events",status:"catalogued"},
 {id:"vibration",label:"Substrate vibration",group:"senses",color:"#b6a0ff",shape:"wavefront",source:"vibration memory",status:"catalogued"},
 {id:"chemical-trail",label:"Chemical trail",group:"senses",color:"#a4ef8e",shape:"gradient-orbit",source:"pheromone gradient",status:"catalogued"},
 {id:"reproduction",label:"Reproduction",group:"reproduction",color:"#ff91c7",shape:"paired-pulse",source:"reproduction event",status:"catalogued"},
 {id:"death",label:"Death",group:"physiology",color:"#87949b",shape:"fading-ring",source:"dead",status:"derived"}
]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const tickSafe=(agent,event)=>Math.max(0,(agent._visualTick??event.tick??0)-(event.tick??0));
const TAU=Math.PI*2;
function arc(ctx,r,start,end,color,width=1.2,alpha=1){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.beginPath();ctx.arc(0,0,r,start,end);ctx.stroke();}
export function deriveActivitySignals(agent){
 const signals=[];
 if(agent.dead){signals.push({id:"death",strength:1});return signals;}
 if(["feeding","drinking","huddling"].includes(agent.activity))signals.push({id:agent.activity,strength:1,progress:agent.activity==="feeding"?clamp(agent.feedProgress||0,0,1):clamp(agent.thirst||0,0,1)});
 if((agent.injury||0)>.04||(agent.health??1)<.82)signals.push({id:"injury",strength:clamp(Math.max(agent.injury||0,1-(agent.health??1)),0,1)});
 if((agent.energy??1)<.55)signals.push({id:"low-energy",strength:clamp((.55-(agent.energy??1))/.55,0,1)});
 if((agent.thirst||0)>.45)signals.push({id:"thirst",strength:clamp((agent.thirst-.45)/.8,0,1)});
 const thermal=Math.max(agent.thermalStress||0,agent.coldStress||0);
 if(thermal>.12)signals.push({id:agent.coldStress>agent.thermalStress?"cold-stress":"thermal-stress",strength:clamp(thermal,0,1)});
 const speed=Math.hypot(agent.vx||0,agent.vy||0);
 if(speed>.12&&!agent.nesting)signals.push({id:"locomotion",strength:clamp(speed/2,0,1),angle:Math.atan2(agent.vy||0,agent.vx||0)});
 if(agent.impactFlash)signals.push({id:"collision",strength:clamp(agent.impactFlash.impulse||.5,0,1),age:Math.max(0,(agent._visualTick??agent.impactFlash.tick)-agent.impactFlash.tick)});
 if(agent.activity==="hunting")signals.push({id:"hunting",strength:.8});
 if(agent.activity==="mating")signals.push({id:"mating",strength:.8});
 if(agent.nesting)signals.push({id:"nesting",strength:.8});
 for(const signal of agent.activityVisuals||[])if(ACTIVITY_VISUAL_CATALOG.some(item=>item.id===signal.id))signals.push({...signal});
 for(const event of agent.visualEvents||[])if(ACTIVITY_VISUAL_CATALOG.some(item=>item.id===event.id)){const age=Math.max(0,tickSafe(agent,event));if(age<18)signals.push({...event,age,strength:clamp(event.strength??1,0,1)*(1-age/18)});}
 return signals;
}
export function drawActivityVisualization(ctx,agent,tick,{scale=1,enabled=true,detail=1}={}){
 if(!enabled||!ctx||!agent)return[];
 const signals=deriveActivitySignals({...agent,_visualTick:tick});
 if(!signals.length)return signals;
 const base=Math.max(3,(agent.radius||3)+3)/Math.max(.35,scale);
 ctx.save();ctx.translate(agent.x,agent.y);
 for(let i=0;i<signals.length;i++){
  const s=signals[i],r=base+2+i*2.5,pulse=.5+.5*Math.sin(tick*.13+i*1.7),strength=clamp(s.strength??.5,0,1);
  ctx.save();
  if(s.id==="feeding"){arc(ctx,r,0,TAU,"rgba(0,0,0,.8)",1.5);arc(ctx,r,-Math.PI/2,-Math.PI/2+TAU*clamp(s.progress||0,0,1),"#8dff9b",1.8,.55+strength*.4);if(agent.feedPulse>0)arc(ctx,r+2,0,TAU,"#8dff9b",1.2,clamp(agent.feedPulse,0,1)*pulse);}
  else if(s.id==="drinking"){arc(ctx,r,-Math.PI*.8,Math.PI*.8,"#63d8ff",1.4,.35+strength*.55);arc(ctx,r+2,Math.PI*.15,Math.PI*.85,"#b5efff",.9,pulse*.65);}
  else if(s.id==="huddling"){arc(ctx,r,-Math.PI*.2,Math.PI*1.2,"#c6a5ff",1.2,.35+pulse*.35);arc(ctx,r+3,0,TAU,"#c6a5ff",.7,.2);}
  else if(s.id==="injury"){arc(ctx,r, -.7,2.5,"#ff5757",2,.35+strength*.6);arc(ctx,r+2,2.9,5.1,"#ff9a9a",.8,.3);}
  else if(s.id==="low-energy"){arc(ctx,r,-Math.PI/2,-Math.PI/2+TAU*(1-strength),"#ffcf70",2,.8); }
  else if(s.id==="thirst"){arc(ctx,r,-Math.PI/2,-Math.PI/2+TAU*strength,"#63caff",1.8,.7); }
  else if(s.id==="thermal-stress"||s.id==="cold-stress"){arc(ctx,r,-Math.PI*.75,Math.PI*.75,s.id==="cold-stress"?"#91caff":"#ff9b70",1.3,.25+strength*.55); }
  else if(s.id==="locomotion"){ctx.globalAlpha=.35+strength*.3;ctx.strokeStyle="#9be5c1";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(Math.cos(s.angle||0)*r,Math.sin(s.angle||0)*r);ctx.lineTo(Math.cos(s.angle||0)*(r+5+strength*5),Math.sin(s.angle||0)*(r+5+strength*5));ctx.stroke();}
  else if(s.id==="collision"){const age=s.age||0,fade=clamp(1-age/8,0,1),wave=r+2+age*1.5;arc(ctx,wave,0,TAU,"#f2f7ff",1.1,fade*.8);}
  else if(s.id==="death"){arc(ctx,r,0,TAU,"#87949b",1,.35);}
  else if(s.id==="hunting"||s.id==="mating"||s.id==="nesting"){const color=ACTIVITY_VISUAL_CATALOG.find(v=>v.id===s.id).color;arc(ctx,r,-Math.PI*.65,Math.PI*.65,color,1.4,.7);arc(ctx,r+2,Math.PI*.35,Math.PI*1.3,color,.8,.35);}
  else {const item=ACTIVITY_VISUAL_CATALOG.find(v=>v.id===s.id),color=item?.color||"#dce8ee",age=s.age||0;arc(ctx,r+Math.min(8,age*.35),-.8,2.8,color,1.15,.25+strength*.55);if(detail>0.7){for(let dot=0;dot<3;dot++){const theta=dot*TAU/3+tick*.025;ctx.globalAlpha=.45*strength;ctx.fillStyle=color;ctx.beginPath();ctx.arc(Math.cos(theta)*(r+3),Math.sin(theta)*(r+3),.7,0,TAU);ctx.fill();}}}
  ctx.restore();
 }
 ctx.restore();return signals;
}
