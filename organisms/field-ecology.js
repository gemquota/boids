// Bounded field-based ecology. Work scales with habitat fields + plants + carcass chunks,
// never with every plant/carcass pair.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const indexAt=(env,x,y)=>{
 const gx=clamp(Math.floor((x/Math.max(1,env.width))*env.cols),0,env.cols-1);
 const gy=clamp(Math.floor((y/Math.max(1,env.height))*env.rows),0,env.rows-1);
 return gy*env.cols+gx;
};
export function advanceFieldEcology(env,plants=[],carcasses=[],dt=1){
 if(!env?.fields?.length||!(dt>0))return{rainfall:0,detritus:0,canopy:0};
 const fields=env.fields,cols=env.cols,rows=env.rows;
 for(const f of fields){
  f.canopyShade=0;f.detritusBoost=0;
  f.humus=Math.max(0,(f.humus||0)*Math.max(0,1-.000012*dt));
  f.detritus=Math.max(0,(f.detritus||0)*Math.max(0,1-.00008*dt));
  f.windX=Number.isFinite(f.windX)?f.windX:0;
  f.windY=Number.isFinite(f.windY)?f.windY:0;
 }
 let rainfall=0,detritus=0,canopy=0;
 const clouds=env.clouds||[];
 for(const cloud of clouds){
  const phase=env.clock*.00007+(cloud.id||0)*1.7;
  const windX=.035+Math.sin(phase)*.025,windY=Math.cos(phase*.73)*.018;
  cloud.vx=(cloud.vx||0)*.96+windX*.04;
  cloud.vy=(cloud.vy||0)*.96+windY*.04;
  cloud.x+=cloud.vx*dt;cloud.y+=cloud.vy*dt;
  if(cloud.x<0)cloud.x+=env.width;if(cloud.x>env.width)cloud.x-=env.width;
  if(cloud.y<0)cloud.y+=env.height;if(cloud.y>env.height)cloud.y-=env.height;
  const moisture=clamp(cloud.moisture||0,0,1);
  const rain=Math.max(0,moisture-.52)*.0009*dt;
  if(rain>0){
   const index=indexAt(env,cloud.x,cloud.y),gx=index%cols,gy=Math.floor(index/cols);
   for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){
    const x=gx+ox,y=gy+oy;if(x<0||x>=cols||y<0||y>=rows)continue;
    const f=fields[y*cols+x],weight=ox===0&&oy===0?1:.35;
    if(!f.water)f.moisture=clamp(f.moisture+rain*weight,.02,1);
    f.windX=windX;f.windY=windY;
   }
   cloud.moisture=Math.max(.2,moisture-rain*.12);rainfall+=rain;
  }
 }
 // Canopy is accumulated into nearby habitat cells, not compared pairwise.
 for(const plant of plants){
  if(!plant||plant.energy<=.015)continue;
  const index=indexAt(env,plant.x,plant.y),gx=index%cols,gy=Math.floor(index/cols);
  const height=plant.traits?.canopyHeight??.75;
  const biomass=Math.min(1.8,(plant.nodes?.length||1)*.035+height*.12);
  const radius=height>1.2?2:1;
  for(let oy=-radius;oy<=radius;oy++)for(let ox=-radius;ox<=radius;ox++){
   const x=gx+ox,y=gy+oy;if(x<0||x>=cols||y<0||y>=rows)continue;
   const f=fields[y*cols+x];if(f.water)continue;
   const distance=Math.hypot(ox,oy),weight=Math.max(0,1-distance/(radius+1));
   f.canopyShade=clamp(f.canopyShade+biomass*weight*.16,0,.92);
  }
  canopy+=biomass;
 }
 // Convert carcass mass lost since the previous ecology pass into soil detritus.
 for(const chunk of carcasses){
  if(!chunk||!Number.isFinite(chunk.x)||!Number.isFinite(chunk.y))continue;
  const previous=Number.isFinite(chunk.ecologyMass)?chunk.ecologyMass:(chunk.initialMass??chunk.mass??0);
  const loss=Math.max(0,previous-(chunk.mass||0));
  chunk.ecologyMass=chunk.mass||0;
  if(loss<=0)continue;
  const index=indexAt(env,chunk.x,chunk.y),f=fields[index];
  if(!f.water){const returned=loss*.72;f.detritus=(f.detritus||0)+returned;f.humus=(f.humus||0)+returned*.18;detritus+=returned}
 }
 for(const f of fields){
  if(f.water)continue;
  f.detritusBoost=clamp((f.detritus||0)*.8+(f.humus||0)*.35,0,1.5);
  // Humus slowly returns mineral nutrients to the soil.
  f.nutrients=clamp((f.nutrients||0)+(f.humus||0)*.000018*dt,0,1);
 }
 for(const plant of plants){
  if(!plant)continue;
  const f=fields[indexAt(env,plant.x,plant.y)];
  plant.localShade=f?.canopyShade||0;
  plant.localDetritusBoost=f?.detritusBoost||0;
 }
 return{rainfall,detritus,canopy};
}
