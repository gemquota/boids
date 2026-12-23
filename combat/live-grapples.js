import { createCombatCommand } from "./adapter-contract.js";
import { applyCombatCommands, createCombatHostState } from "./host-adapter.js";

const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:min));
const headingOf=a=>Math.atan2(Number.isFinite(a.vy)?a.vy:0,Number.isFinite(a.vx)?a.vx:0);
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

/**
 * Advances active back-mounts against live Boids organism state.
 * Called after core movement/collision so restraints affect the next step.
 */
export function advanceLiveGrapples(world,dt=1){
  if(!world?.agents)return{active:0,bites:0,escapes:0};
  const host=world.combatHostState??(world.combatHostState=createCombatHostState());
  const byId=new Map(world.agents.map(a=>[String(a.id),a]));
  const commands=[];
  let active=0,bites=0,escapes=0;
  const step=Math.max(0,Math.min(8,Number(dt)||0));
  for(const victim of world.agents){
    const mount=victim.combatMount;
    if(!mount)continue;
    const rider=byId.get(String(mount.riderId));
    if(victim.dead||!rider||rider.dead||String(rider.combatRiding?.victimId)!==String(victim.id)){
      if(rider){delete rider.combatRiding;delete rider.grappling}
      delete victim.combatMount;delete victim.grappledBy;continue;
    }
    active++;
    const heading=headingOf(victim),speed=Math.hypot(victim.vx||0,victim.vy||0);
    const radius=Math.max(2,(victim.radius||3)*(victim.massScale||1));
    const side=(mount.side||1);
    const body=victim.bodySegments||[];
    const anchor=body[Math.min(body.length-1,Math.max(1,Math.floor(body.length*.22)))]||victim;
    const nextBody=body[Math.min(body.length-1,Math.max(1,Math.floor(body.length*.22))+1)];
    const bodyHeading=nextBody?Math.atan2(anchor.y-nextBody.y,anchor.x-nextBody.x):heading;
    const offset=radius*.48;
    const desiredX=anchor.x-Math.cos(bodyHeading)*offset-Math.sin(bodyHeading)*offset*.45*side;
    const desiredY=anchor.y-Math.sin(bodyHeading)*offset+Math.cos(bodyHeading)*offset*.45*side;
    rider.x+=(desiredX-rider.x)*Math.min(1,.72*step);
    rider.y+=(desiredY-rider.y)*Math.min(1,.72*step);
    rider.vx=(rider.vx||0)*.25+(victim.vx||0)*.75;
    rider.vy=(rider.vy||0)*.25+(victim.vy||0)*.75;

    // The mounted victim loses acceleration and turning authority, but can still fight.
    const restraint=mount.phase==="neckBite"?.68:mount.phase==="coiling"?.76:.84;
    victim.vx*=Math.pow(restraint,step);
    victim.vy*=Math.pow(restraint,step);
    victim.spin=(victim.spin||0)*Math.pow(.72,step);
    mount.phaseTimer=(mount.phaseTimer||0)+step;
    mount.biteTimer=(mount.biteTimer||0)+step;
    mount.latchTimer=Math.max(0,(mount.latchTimer??46)-step);

    // Repeated, alternating turns build a genuine escape rather than an instant buttonless release.
    const previous=Number.isFinite(mount.prevHeading)?mount.prevHeading:heading;
    const delta=wrapAngle(heading-previous),magnitude=Math.abs(delta);
    if(magnitude>.055){
      const sign=Math.sign(delta),flipped=mount.lastTurnSign&&sign!==mount.lastTurnSign;
      mount.shakeProgress=clamp((mount.shakeProgress||0)+magnitude*(flipped?17:7)*step,0,100);
      if(flipped)mount.turnFlips=(mount.turnFlips||0)+1;
      mount.lastTurnSign=sign;
    }
    mount.prevHeading=heading;

    if(mount.phase==="scramble"&&mount.phaseTimer>=18){
      mount.phase="coiling";mount.phaseTimer=0;mount.latchTimer=46;
    }else if(mount.phase==="coiling"&&mount.phaseTimer>=42){
      mount.phase="neckBite";mount.phaseTimer=0;mount.latched=true;
    }
    rider.combatRiding.phase=mount.phase;
    // NPC victims make periodic escape attempts. Strong, agile prey shake
    // more effectively; player-controlled victims retain direct input control.
    if(!victim.playerControlled&&mount.phase!=="scramble"){
      mount.aiStruggleTimer=(mount.aiStruggleTimer||0)+step;
      if(mount.aiStruggleTimer>=28){
        mount.aiStruggleTimer%=28;
        const strength=(victim.traits?.defense||1)*.55+(victim.traits?.maneuverability||1)*.65;
        const restraintPower=(rider.traits?.attack||1)*.72+(rider.traits?.size||1)*.18;
        const gain=clamp(2+(strength-restraintPower)*2.2,1,9);
        mount.shakeProgress=clamp((mount.shakeProgress||0)+gain,0,100);
        commands.push(createCombatCommand("grapple-damage",victim.id,rider.id,{
          amount:Math.max(.002,(victim.traits?.attack||1)*.006),source:"ai-mounted-struggle"
        }));
      }
    }
    if(mount.phase==="neckBite"&&mount.biteTimer>=18){
      const count=Math.max(1,Math.floor(mount.biteTimer/18));
      mount.biteTimer-=count*18;
      for(let i=0;i<count;i++){
        const biteIndex=mount.biteCount=(mount.biteCount||0)+1;
        commands.push({...createCombatCommand("grapple-damage",rider.id,victim.id,{
          amount:Math.max(.01,(rider.traits?.attack||1)*(rider.traits?.damage||.4)*.12),
          source:"live-back-mount-bite",phase:mount.phase,biteIndex
        }),id:`mount-bite:${world.tick}:${rider.id}:${victim.id}:${biteIndex}`});
        bites++;
      }
      mount.shakeProgress=Math.max(0,mount.shakeProgress-5);
    }

    // Core movement bounces at the world edge. Repeated edge contact lets the victim scrape the rider off.
    const edge=radius*1.8;
    const scraping=victim.x<edge||victim.y<edge||victim.x>world.width-edge||victim.y>world.height-edge;
    mount.scrapeCooldown=Math.max(0,(mount.scrapeCooldown||0)-step);
    if(scraping&&mount.scrapeCooldown<=0){
      mount.scrapeCooldown=24;
      mount.shakeProgress=clamp((mount.shakeProgress||0)+34,0,100);
      commands.push(createCombatCommand("grapple-damage",victim.id,rider.id,{
        amount:Math.max(.01,(victim.traits?.attack||1)*.08),source:"live-wall-scrape"
      }));
    }
    if(mount.shakeProgress>=100){
      commands.push({...createCombatCommand("back-mount-release",victim.id,rider.id,{
        throwAway:true,launchSpeed:8,stunFrames:38,reason:"victim-escape"
      }),id:`mount-escape:${world.tick}:${victim.id}:${rider.id}`});
      escapes++;
    }
    // Keep the mounted pair coherent at low speed without freezing their shared motion.
    if(speed<.025){rider.vx=victim.vx||0;rider.vy=victim.vy||0}
  }
  if(commands.length)applyCombatCommands(world,commands,host);
  return{active,bites,escapes,commands:commands.length};
}
