// Procedural soft-body morphology and collision primitives for centipedes.
// Geometry is deterministic from traits, body points and tick; rendering remains read-only.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
export function organicSegmentProfile(index,count,traits={},seed=0){const t=index/Math.max(1,count-1),phase=seed*.001+index*1.71,variation=1+Math.sin(phase)*.055+Math.sin(phase*.37)*.035;const taper=1-.28*t;const asymmetry=1+clamp(traits.asymmetry??.04,0,.2)*Math.sin(phase*1.3);return{radius:Math.max(.1,(traits.bodyRadius??1)*taper*variation*asymmetry),plateScale:clamp((traits.armor??1)*(.94+.08*Math.sin(phase*.7)),.3,2),flexibility:clamp((traits.bodyFlexibility??1)*(.96+.08*Math.cos(phase)),.4,1.8),phase};}
export function sampleBodySpline(points,t){if(!points?.length)return{x:0,y:0,angle:0};if(points.length===1)return{...points[0],angle:0};const u=clamp(t,0,1)*(points.length-1),i=Math.min(points.length-2,Math.floor(u)),f=u-i,a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];const cat=(p0,p1,p2,p3)=>.5*((2*p1)+(-p0+p2)*f+(2*p0-5*p1+4*p2-p3)*f*f+(-p0+3*p1-3*p2+p3)*f*f*f);const x=cat(a.x,b.x,c.x,d.x),y=cat(a.y,b.y,c.y,d.y),dx=c.x-b.x,dy=c.y-b.y;return{x,y,angle:Math.atan2(dy,dx)};}
export function organicBodySurface(points,traits={},seed=0,samples=64){const out=[];for(let i=0;i<samples;i++){const t=i/Math.max(1,samples-1),p=sampleBodySpline(points,t),profile=organicSegmentProfile(t*(points.length-1),points.length,traits,seed);out.push({...p,radius:profile.radius,plateScale:profile.plateScale,phase:profile.phase});}return out;}
export function proceduralGaitPhase(tick,segment,side,traits={}){const speed=clamp(traits.gaitFrequency??1,.25,2);return tick*.22*speed-segment*.68+(side<0?Math.PI:0)+(traits.gaitPhase||0);}
export function appendagePose(anchor,segment,side,tick,traits={}){const phase=proceduralGaitPhase(tick,segment,side,traits),stride=Math.cos(phase),lift=Math.max(0,Math.sin(phase));const length=clamp(traits.legLength??1,.5,2);return{hip:{x:anchor.x,y:anchor.y},knee:{x:anchor.x-stride*length*2+side*length,y:anchor.y+side*length*.9-lift*length*.3},foot:{x:anchor.x-stride*length*3+side*length*1.5,y:anchor.y+side*length*1.7-lift*length},phase,lift,stride};}
export function circleContact(a,b){const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),r=Math.max(0,a.radius||0)+Math.max(0,b.radius||0);if(d>=r)return null;const n=d>1e-8?{x:dx/d,y:dy/d}:{x:1,y:0};return{normal:n,depth:r-d,point:{x:a.x+n.x*(a.radius||0),y:a.y+n.y*(a.radius||0)}};}
export function resolveCircleContact(a,b,{restitution=.12,friction=.35}={}){const c=circleContact(a,b);if(!c)return null;const ia=1/Math.max(.001,a.mass||1),ib=1/Math.max(.001,b.mass||1),sum=ia+ib;a.x-=c.normal.x*c.depth*ia/sum;a.y-=c.normal.y*c.depth*ia/sum;b.x+=c.normal.x*c.depth*ib/sum;b.y+=c.normal.y*c.depth*ib/sum;const rvx=(b.vx||0)-(a.vx||0),rvy=(b.vy||0)-(a.vy||0),vn=rvx*c.normal.x+rvy*c.normal.y;if(vn<0){const j=-(1+clamp(restitution,0,1))*vn/sum,ix=j*c.normal.x,iy=j*c.normal.y;a.vx=(a.vx||0)-ix*ia;a.vy=(a.vy||0)-iy*ia;b.vx=(b.vx||0)+ix*ib;b.vy=(b.vy||0)+iy*ib;const tx=-c.normal.y,ty=c.normal.x,vt=rvx*tx+rvy*ty,f=Math.max(-j*friction,Math.min(j*friction,-vt/sum));a.vx-=f*tx*ia;a.vy-=f*ty*ia;b.vx+=f*tx*ib;b.vy+=f*ty*ib;}return c;}
export function circleSegmentContact(body,segment){const dx=segment.bx-segment.ax,dy=segment.by-segment.ay,l2=dx*dx+dy*dy||1,t=clamp(((body.x-segment.ax)*dx+(body.y-segment.ay)*dy)/l2,0,1),x=segment.ax+t*dx,y=segment.ay+t*dy;return circleContact(body,{x,y,radius:segment.radius||0});}
export function resolveTerrainContact(body,terrain,{iterations=2,margin=0}={}){let contacts=0;for(let i=0;i<iterations;i++){const sample=terrain(body.x,body.y)||{},depth=(sample.height??0)+(body.radius||0)+margin-(body.z??0);if(depth<=0)break;body.z=(sample.height??0)+(body.radius||0)+margin;const nx=-(sample.slopeX||0),ny=-(sample.slopeY||0),n=Math.hypot(nx,ny)||1;const ux=nx/n,uy=ny/n,vn=(body.vx||0)*ux+(body.vy||0)*uy;if(vn<0){body.vx-=vn*ux;body.vy-=vn*uy;}contacts++;}return contacts;}
export function resolvePlantContact(agent,plant){const contact=circleContact(agent,plant);if(!contact)return null;const softness=clamp(plant.softness??.65,0,1),effective=contact.depth*(1-softness*.75);agent.x-=contact.normal.x*effective*.65;agent.y-=contact.normal.y*effective*.65;agent.vx=(agent.vx||0)-contact.normal.x*effective*.015;agent.vy=(agent.vy||0)-contact.normal.y*effective*.015;plant.bendX=(plant.bendX||0)+contact.normal.x*effective*.04;plant.bendY=(plant.bendY||0)+contact.normal.y*effective*.04;return{...contact,depth:effective};}
export function segmentCollisionPairs(bodies,cellSize=32){const grid=new Map(),key=(x,y)=>Math.floor(x/cellSize)+':'+Math.floor(y/cellSize),pairs=[];for(let bi=0;bi<bodies.length;bi++){const body=bodies[bi];for(let si=0;si<body.points.length;si++){const p=body.points[si],k=key(p.x,p.y);if(!grid.has(k))grid.set(k,[]);grid.get(k).push({bi,si,body,p});}}for(const cell of grid.values())for(let i=0;i<cell.length;i++)for(let j=i+1;j<cell.length;j++){const a=cell[i],b=cell[j];if(a.bi===b.bi&&Math.abs(a.si-b.si)<=1)continue;pairs.push([a,b]);}return pairs;}
export function contactDamage(impulse,threshold=.5,scale=.08){return clamp((Math.max(0,impulse)-threshold)*scale,0,.5);}

/**
 * Apply terrain-dependent traction to the authoritative organism velocity.
 * This is deliberately a small bounded response, not a second movement solver.
 */
export function applySubstrateResponse(agent,surface,dt=1){
 if(!agent||agent.dead||!surface)return{traction:1,slip:0};
 const traction=clamp(surface.traction??.8,.08,1),slip=1-traction,step=clamp(dt,0,2);
 const damping=clamp(1-slip*.075*step,.82,1);
 agent.vx=(agent.vx||0)*damping;agent.vy=(agent.vy||0)*damping;
 // A slight downhill bias lets steep terrain influence movement without
 // inventing a separate vertical physics state in this top-down world.
 const slope=Math.min(.004,Math.max(0,surface.slope||0)*.8),speed=Math.hypot(agent.vx,agent.vy);
 if(speed>.015&&slope>.00001){
  const uphill=(agent.vx*(surface.slopeX||0)+agent.vy*(surface.slopeY||0))/speed;
  if(uphill>0){const load=clamp(uphill*220,0,.22);agent.vx*=1-load*step*.12;agent.vy*=1-load*step*.12}
  else if(surface.slopeX||surface.slopeY){agent.vx-=(surface.slopeX||0)/Math.max(1e-6,surface.slope)*slope*slip*step;agent.vy-=(surface.slopeY||0)/Math.max(1e-6,surface.slope)*slope*slip*step}
 }
 agent.surfaceTraction=traction;agent.surfaceSlip=slip;
 return{traction,slip};
}
