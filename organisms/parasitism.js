import {
  attachOrganisms, detachOrganism, updateAttachmentRelationships,
  cephalicManeAnchor
} from "./attachments.js";

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const massOf=agent=>Math.max(.001,Number(agent?.mass??agent?.baseMass??1));
const radiusOf=agent=>Math.max(1,Number(agent?.radius??agent?.phenotype?.radius??2));
const living=agent=>Boolean(agent&&!agent.dead);

function shiftBody(agent,dx,dy){
  for(const key of ["segmentTrail","trail","bodySegments"]){
    const points=agent[key];
    if(Array.isArray(points))for(const point of points){point.x+=dx;point.y+=dy}
  }
}

// Parasites remain independent organisms. They retain their own genomes, energy,
// neural state and identity while temporarily riding a host's cephalic mane.
export function updateParasitism(world,dt=1,{random=Math.random,contactTicks=18,maxGuests=6}={}){
  const agents=world.agents||[],byId=new Map(agents.map(agent=>[agent.id,agent]));
  const safeDt=Math.max(0,Number(dt)||0);
  world.attachments??=[];
  world.parasiteEvents??=[];
  const lifecycle=updateAttachmentRelationships(world,safeDt);
  const activeGuests=new Set(world.attachments.map(item=>item.guestId));
  for(const agent of agents)if(agent.parasiteHostId!=null&&!activeGuests.has(agent.id)){agent.parasiteHostId=null;agent.parasiteTargetId=null;if(agent.activity==="parasitic")agent.activity=null}
  let attached=0,detached=lifecycle.detached,feeding=0,groomed=0;

  // Candidate discovery is spatially bounded; no all-pairs organism scan.
  const cell=96,grid=new Map();
  for(const agent of agents){
    if(!living(agent))continue;
    const key=Math.floor(agent.x/cell)+":"+Math.floor(agent.y/cell);
    if(!grid.has(key))grid.set(key,[]);
    grid.get(key).push(agent);
  }
  const nearby=(x,y)=>{
    const out=[],gx=Math.floor(x/cell),gy=Math.floor(y/cell);
    for(let cy=gy-1;cy<=gy+1;cy++)for(let cx=gx-1;cx<=gx+1;cx++){
      for(const agent of grid.get(cx+":"+cy)||[])out.push(agent);
    }
    return out;
  };
  const occupied=new Set(world.attachments.map(item=>item.guestId));

  for(const guest of agents){
    if(!living(guest)||occupied.has(guest.id))continue;
    const traits=guest.traits||{};
    const drive=Number(traits.parasitism)||0;
    if(drive<.19||guest.age<180||guest.energy<.48) {
      guest.parasiteContactTicks=0;guest.parasiteTargetId=null;continue;
    }
    let best=null;
    for(const host of nearby(guest.x,guest.y)){
      if(host===guest||!living(host))continue;
      const ratio=massOf(guest)/massOf(host);
      if(ratio>.24||massOf(host)<massOf(guest)*3.8)continue;
      const dx=guest.x-host.x,dy=guest.y-host.y;
      const distance=Math.hypot(dx,dy);
      const reach=radiusOf(host)+radiusOf(guest)+5;
      if(distance>reach)continue;
      // Acquisition is restricted to the head's rear blind zone, not arbitrary body contact.
      const speed=Math.hypot(host.vx||0,host.vy||0);
      const forwardX=speed>.05?(host.vx||0)/speed:1;
      const forwardY=speed>.05?(host.vy||0)/speed:0;
      const rearProjection=dx*forwardX+dy*forwardY;
      const lateralProjection=-dx*forwardY+dy*forwardX;
      if(rearProjection>radiusOf(host)*.65||Math.abs(lateralProjection)>radiusOf(host)*1.7)continue;
      const tolerance=clamp(Number(host.traits?.tolerance)||0,0,1);
      const score=massOf(host)/massOf(guest)*(1.15-tolerance*.28)-distance*.025;
      if(!best||score>best.score)best={host,score};
    }
    if(!best){guest.parasiteContactTicks=Math.max(0,(guest.parasiteContactTicks||0)-safeDt*.35);if(guest.parasiteContactTicks===0)guest.parasiteTargetId=null;continue}
    if(guest.parasiteTargetId!==best.host.id){guest.parasiteTargetId=best.host.id;guest.parasiteContactTicks=0}
    guest.parasiteContactTicks=(guest.parasiteContactTicks||0)+safeDt;
    if(guest.parasiteContactTicks>=contactTicks){
      const result=attachOrganisms(world,best.host,guest,{
        kind:"parasitism",zone:"cephalic-dorsolateral",maxGuests,
        maxGuestHostRatio:.24
      });
      if(result.ok){
        guest.parasiteHostId=best.host.id;
        guest.parasiteContactTicks=0;
        occupied.add(guest.id);
        world.parasiteEvents.push({type:"attached",hostId:best.host.id,guestId:guest.id,tick:world.tick||0});
      }
    }
  }

  // Follow the host after movement, then exchange a small, explicit amount of energy.
  // Parasite and host are never collapsed into a single organism or mass account.
  for(const relationship of [...world.attachments]){
    if(relationship.kind!=="parasitism")continue;
    const host=byId.get(relationship.hostId),guest=byId.get(relationship.guestId);
    if(!living(host)||!living(guest)){
      detachOrganism(world,relationship.id,"organism-unavailable");detached++;
      if(guest){guest.parasiteHostId=null;guest.parasiteTargetId=null}
      continue;
    }
    relationship.anchor=cephalicManeAnchor(host,relationship.slot);
    const anchor=relationship.anchor,dx=anchor.x-guest.x,dy=anchor.y-guest.y;
    shiftBody(guest,dx,dy);
    guest.x=anchor.x;guest.y=anchor.y;
    guest.vx=host.vx||0;guest.vy=host.vy||0;
    guest.spin=host.spin||0;
    guest.parasiteHostId=host.id;
    guest.parasiteTargetId=host.id;
    guest.activity="parasitic";
    guest.attachedPrey=null;

    const parasiteDrive=clamp(Number(guest.traits?.parasitism)||0,0,1);
    const symbiosis=clamp(Number(guest.traits?.symbiosis)||0,0,1);
    const hostTolerance=clamp(Number(host.traits?.tolerance)||0,0,1);
    const drain=(.000055+.00016*parasiteDrive)*(1-symbiosis*.62)*(1-hostTolerance*.35)*safeDt;
    const transferred=Math.min(Math.max(0,host.energy||0),drain);
    host.energy=Math.max(0,(host.energy||0)-transferred);
    guest.energy=Math.min(2.8,(guest.energy||0)+transferred*.88);
    host.parasiteIrritation=(host.parasiteIrritation||0)+transferred*(1.2-hostTolerance*.5);
    guest.parasiteFeeding=(guest.parasiteFeeding||0)+transferred;
    feeding+=transferred;

    host.groomingCooldown=Math.max(0,(host.groomingCooldown||0)-safeDt);
    if(host.groomingCooldown<=0){
      const grooming=clamp(Number(host.traits?.grooming)||0,0,1);
      const chance=(.0012+grooming*.0055)*(1-hostTolerance*.58)*safeDt;
      if(random()<chance){
        const hostRelationships=world.attachments.filter(item=>item.kind==="parasitism"&&item.hostId===host.id);
        const victim=hostRelationships.sort((a,b)=>(byId.get(b.guestId)?.traits?.parasitism||0)-(byId.get(a.guestId)?.traits?.parasitism||0))[0];
        if(victim){
          const removedGuest=byId.get(victim.guestId);
          detachOrganism(world,victim.id,"host-grooming");
          if(removedGuest){
            removedGuest.parasiteHostId=null;removedGuest.parasiteTargetId=null;
            removedGuest.activity=null;removedGuest.fleeing=true;
            const angle=Math.atan2(removedGuest.y-host.y,removedGuest.x-host.x);
            removedGuest.vx=(host.vx||0)+Math.cos(angle)*.8;
            removedGuest.vy=(host.vy||0)+Math.sin(angle)*.8;
          }
          host.groomingCooldown=90;
          host.parasiteIrritation=0;
          world.parasiteEvents.push({type:"groomed",hostId:host.id,guestId:victim.guestId,tick:world.tick||0});
          detached++;groomed++;
        }
      }
    }
    attached++;
  }

  if(world.parasiteEvents.length>300)world.parasiteEvents.splice(0,world.parasiteEvents.length-300);
  return {attached,detached,groomed,transferredEnergy:feeding,active:world.attachments.filter(item=>item.kind==="parasitism").length};
}
