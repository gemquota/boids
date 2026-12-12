// Procedural landscape, branching watershed, latitude, seasons and day/night climate.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hashNoise=(x,y,seed)=>{const n=Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453;return n-Math.floor(n)};
const valueNoise=(x,y,seed)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),a=hashNoise(ix,iy,seed),b=hashNoise(ix+1,iy,seed),c=hashNoise(ix,iy+1,seed),d=hashNoise(ix+1,iy+1,seed);return(a+(b-a)*sx)+((c+(d-c)*sx)-(a+(b-a)*sx))*sy};
const fbm=(x,y,seed)=>valueNoise(x,y,seed)*.56+valueNoise(x*2.03,y*2.03,seed+17)*.28+valueNoise(x*4.07,y*4.07,seed+37)*.16;
export const ENVIRONMENT_PRESETS=Object.freeze({
 temperate:{temperature:0,moisture:0,nutrients:0,coast:.13,tributaries:3},
 tropical:{temperature:.14,moisture:.1,nutrients:.08,coast:.16,tributaries:3},
 arid:{temperature:.1,moisture:-.22,nutrients:-.08,coast:.09,tributaries:1},
 alpine:{temperature:-.2,moisture:.03,nutrients:.12,coast:.12,tributaries:4},
 wetland:{temperature:.04,moisture:.24,nutrients:.12,coast:.2,tributaries:4}
});
const mainY=x=>.5+.13*Math.sin(x*7.4)+.07*Math.sin(x*17.1);
const tributaryY=(index,x)=>index===0?.16+.42*x+.035*Math.sin(x*13):index===1?.86-.31*x+.03*Math.sin(x*11+1.4):index===2?.28+.16*Math.sin(x*8):.72-.2*x+.025*Math.sin(x*15+2);
export function dawnClock(dayLength=28800){return Math.max(0,Number(dayLength)||28800)*.25}
export function createEnvironment(width,height,seed=31,{cols=48,rows=30,preset="temperate",nightCooling=.42}={}){
 const profile=ENVIRONMENT_PRESETS[preset]||ENVIRONMENT_PRESETS.temperate;
 let state=seed>>>0;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const coastWidth=width*profile.coast,coastDepth=Math.min(width,height)*.075,fields=[],river=[],tributaries=[],lakes=[];
 const coastRadius=(angle)=>.91+.055*Math.sin(3*angle+seed*.013)+.032*Math.sin(7*angle-seed*.021)+.018*Math.sin(13*angle+seed*.009)-.105*Math.exp(-Math.pow((angle-(.72+seed%17*.012))/.19,2))-.075*Math.exp(-Math.pow((angle-(3.8+seed%11*.014))/.16,2))+.055*Math.exp(-Math.pow((angle-(2.25+seed%13*.01))/.14,2));
 const coastline=Array.from({length:160},(_,i)=>{const angle=i/160*Math.PI*2,r=coastRadius(angle);return{x:(.5+Math.cos(angle)*.48*r)*width,y:(.5+Math.sin(angle)*.48*r)*height}});
 const isLand=(nx,ny)=>{const angle=Math.atan2((ny-.5)/.48,(nx-.5)/.48),distance=Math.hypot((nx-.5)/.48,(ny-.5)/.48);return distance<coastRadius(angle)};
 const lakeSpecs=[[.34,.035,.025],[.73,.022,.018]];
 for(let li=0;li<lakeSpecs.length;li++){const [x,rx,ry]=lakeSpecs[li],cx=x*width,cy=mainY(x)*height+.025*height,phase=seed*.017+li*2.31,outline=Array.from({length:48},(_,i)=>{const angle=i/48*Math.PI*2,warp=1+.105*Math.sin(angle*3+phase)+.055*Math.sin(angle*5-phase*.7)+.025*Math.sin(angle*9+phase*1.3);return{x:cx+Math.cos(angle)*rx*width*warp,y:cy+Math.sin(angle)*ry*height*warp}});lakes.push({x:cx,y:cy,rx:rx*width,ry:ry*height,outline,phase})}
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const nx=x/(cols-1),ny=y/(rows-1),latitude=Math.abs(ny-.5)*2;
  const mainDistance=Math.abs(ny-mainY(nx)),tributaryDistance=Math.min(...Array.from({length:profile.tributaries},(_,i)=>Math.abs(ny-tributaryY(i,nx))));
  const inLake=lakes.some(l=>{const dx=(nx*width-l.x)/l.rx,dy=(ny*height-l.y)/l.ry,angle=Math.atan2(dy,dx),edge=1+.105*Math.sin(angle*3+l.phase)+.055*Math.sin(angle*5-l.phase*.7)+.025*Math.sin(angle*9+l.phase*1.3);return Math.hypot(dx,dy)<edge});
  const land=isLand(nx,ny);
  const water=!land||mainDistance<.018||(nx>.14&&tributaryDistance<.009)||inLake;
  const broad=fbm(nx*5.2+3,ny*5.2-2,seed),regional=fbm(nx*11+19,ny*11+7,seed+91),detail=fbm(nx*27-4,ny*27+13,seed+173);
  const elevation=clamp(.24+latitude*.13+mainDistance*.48+(broad-.5)*.42+(regional-.5)*.18+(detail-.5)*.07,0,1);
  const riverWet=Math.max(0,.34-Math.min(mainDistance,tributaryDistance)*3.2);
  const baseTemperature=clamp(.98-latitude*.88+(broad-.5)*.19+(regional-.5)*.07+profile.temperature*.38,0,1);
  const baseMoisture=clamp(.19+(1-latitude)*.34+riverWet+(broad-.5)*.38+(regional-.5)*.22+(detail-.5)*.08+profile.moisture*.42+(water?.12:0),0,1);
  const coastAngle=Math.atan2((ny-.5)/.48,(nx-.5)/.48),coastRadiusAtPoint=coastRadius(coastAngle),coastMargin=coastRadiusAtPoint-Math.hypot((nx-.5)/.48,(ny-.5)/.48),coastal=land&&coastMargin<.105,sheltered=Math.sin(coastAngle*3+seed*.013)>-.25;
  const biome=water?"water":coastal&&coastMargin<.035&&baseMoisture>.43&&elevation<.58&&sheltered?"mangrove":coastal&&coastMargin<.065&&elevation<.61?"beach":elevation>.76&&baseTemperature<.48?"alpine":elevation>.61&&baseMoisture<.43?"rocky-arid":baseMoisture<.2?"desert":baseMoisture<.34?"dry-scrub":baseMoisture>.72&&riverWet>.12?"wetland":baseMoisture>.61&&latitude<.27?"equatorial-rainforest":baseMoisture>.57&&latitude>.2&&latitude<.72?"temperate-rainforest":baseMoisture>.66?"tropical":baseMoisture>.48?"temperate":"floodplain";
  fields.push({elevation,latitude,water,coastal,coastMargin,biome,baseTemperature,baseMoisture,temperature:baseTemperature,moisture:baseMoisture,nutrients:clamp(.18+(water?.16:0)+profile.nutrients*.35+broad*.22+random()*.24,0,1),light:.5});
 }
 for(let i=0;i<cols;i++){const x=i/(cols-1),y=mainY(x);if(isLand(x,y))river.push({x:x*width,y:y*height})}
 const starts=[.16,.86,.32,.72],merges=[.48,.69,.84,.58],curves=[.08,-.09,.055,-.045];
 for(let index=0;index<profile.tributaries;index++){const path=[],start=starts[index],merge=merges[index],curve=curves[index];for(let i=0;i<=48;i++){const t=i/48,x=.12+(merge-.12)*t,y=start+(mainY(merge)-start)*t+Math.sin(t*Math.PI)*curve+.025*Math.sin(t*8*Math.PI+start*12)*(1-t);if(isLand(x,y))path.push({x:x*width,y:y*height})}if(path.length>1)tributaries.push(path)}
  const clouds=Array.from({length:36},(_,id)=>({id,x:random()*width,y:random()*height,vx:(.08+random()*.16)*(random()<.5?-1:1),scale:.7+random()*1.4,moisture:.35+random()*.6}));
 return{version:4,preset,width,height,cols,rows,fields,river,tributaries,lakes,clouds,seed,state,clock:0,dayLength:14400,nightCooling,seasonLength:72000,season:0,day:0,year:0,coastWidth,coastDepth,coastline};
}
export function sampleEnvironment(env,x,y){
 // Agent coordinates can briefly become non-finite during recovery from an invalid
 // movement state. Keep a bad sample from taking down the entire animation loop.
 if(!env||!Array.isArray(env.fields)||!env.fields.length)return{elevation:.5,latitude:0,water:false,baseTemperature:.5,baseMoisture:.4,temperature:.5,moisture:.4,nutrients:.3,light:.5,daylight:.5,season:0,day:0,year:0};
 const width=Number.isFinite(env.width)&&env.width>0?env.width:1,height=Number.isFinite(env.height)&&env.height>0?env.height:1;
 const cols=Math.max(1,Number.isFinite(env.cols)?Math.floor(env.cols):1),rows=Math.max(1,Number.isFinite(env.rows)?Math.floor(env.rows):1);
 const px=Number.isFinite(x)?clamp(x,0,width):width*.5,py=Number.isFinite(y)?clamp(y,0,height):height*.5;
 const gx=clamp(Math.floor(px/width*cols),0,cols-1),gy=clamp(Math.floor(py/height*rows),0,rows-1);
 const f=env.fields[gy*cols+gx]||env.fields.find(Boolean)||{elevation:.5,latitude:0,water:false,baseTemperature:.5,baseMoisture:.4,temperature:.5,moisture:.4,nutrients:.3,light:.5};
 const latitude=Number.isFinite(f.latitude)?f.latitude:0,baseTemperature=Number.isFinite(f.baseTemperature)?f.baseTemperature:.5;
 const season=Number.isFinite(env.season)?env.season:0,clock=Number.isFinite(env.clock)?env.clock:0,dayLength=Number.isFinite(env.dayLength)&&env.dayLength>0?env.dayLength:28800;
 const seasonIndex=Math.floor(season)%4,dayPhase=(clock%dayLength)/dayLength,solar=Math.max(0,Math.sin((dayPhase-.25)*Math.PI*2));
 const seasonal=Math.sin(seasonIndex*Math.PI/2)*(.08+.16*latitude),temperature=clamp(baseTemperature+seasonal-(1-solar)*(Number.isFinite(env.nightCooling)?env.nightCooling:.42),0,1);
 return{...f,latitude,temperature,light:solar*(1-latitude*.25),daylight:solar,season,day:Number.isFinite(env.day)?env.day:0,year:Number.isFinite(env.year)?env.year:0};
}
export function advanceEnvironment(env,dt=1){
 env.clock+=dt;for(const cloud of env.clouds||[]){cloud.x+=cloud.vx*dt;if(cloud.x< -env.width*.08)cloud.x=env.width*1.08;if(cloud.x>env.width*1.08)cloud.x=-env.width*.08;cloud.moisture=clamp(cloud.moisture+Math.sin(env.clock*.00013+cloud.id)*.0008,.25,1)}env.day=Math.floor(env.clock/env.dayLength);env.year=Math.floor(env.clock/(env.seasonLength*4));env.season=(env.clock%(env.seasonLength*4))/env.seasonLength;
 const seasonIndex=Math.floor(env.season)%4,phase=(env.clock%env.seasonLength)/env.seasonLength,dayPhase=(env.clock%env.dayLength)/env.dayLength,solar=Math.max(0,Math.sin((dayPhase-.25)*Math.PI*2));
 env.daylight=solar;for(const f of env.fields){const seasonalRain=Math.sin(seasonIndex*Math.PI/2)*.035;f.light=solar*(1-f.latitude*.25);f.moisture=clamp(f.baseMoisture+seasonalRain+(f.water?.08:0),.02,1);f.temperature=clamp(f.baseTemperature+Math.sin(seasonIndex*Math.PI/2)*(.08+.16*f.latitude)-(1-solar)*(Number.isFinite(env.nightCooling)?env.nightCooling:.42),0,1)}
 return{day:env.day,year:env.year,season:seasonIndex,daylight:solar,seasonProgress:phase};
}
export function environmentSummary(env){
 const water=env.fields.filter(f=>f.water).length,mean=k=>env.fields.reduce((n,f)=>n+f[k],0)/env.fields.length;
 return{preset:env.preset,day:env.day,year:env.year,season:Math.floor(env.season)%4,waterCoverage:water/env.fields.length,meanMoisture:mean("moisture"),meanTemperature:mean("temperature"),meanElevation:mean("elevation"),meanLight:mean("light")};
}

/**
 * Continuous terrain query for physical locomotion and contact systems.
 * Bilinear elevation sampling avoids the visible/physical cell snapping of
 * sampleEnvironment while retaining the coarse environmental field storage.
 */
export function terrainSurfaceAt(env,x,y){
 if(!env||!Array.isArray(env.fields)||!env.fields.length)return{elevation:.5,water:false,moisture:.4,biome:"temperate",slopeX:0,slopeY:0,slope:0,traction:.72};
 const width=Math.max(1,env.width||1),height=Math.max(1,env.height||1),cols=Math.max(1,env.cols|0),rows=Math.max(1,env.rows|0);
 const gx=clamp((Number.isFinite(x)?x:width*.5)/width*(cols-1),0,cols-1),gy=clamp((Number.isFinite(y)?y:height*.5)/height*(rows-1),0,rows-1);
 const x0=Math.floor(gx),y0=Math.floor(gy),x1=Math.min(cols-1,x0+1),y1=Math.min(rows-1,y0+1),tx=gx-x0,ty=gy-y0;
 const at=(ix,iy)=>env.fields[iy*cols+ix]||env.fields[0]||{};
 const a=at(x0,y0),b=at(x1,y0),c=at(x0,y1),d=at(x1,y1);
 const mix=(v0,v1,t)=>v0+(v1-v0)*t;
 const sample=k=>mix(mix(Number(a[k])||0,Number(b[k])||0,tx),mix(Number(c[k])||0,Number(d[k])||0,tx),ty);
 const elevation=sample("elevation"),moisture=sample("moisture"),water=!!(at(Math.round(gx),Math.round(gy)).water);
 const dx=Math.max(1,width/Math.max(1,cols-1)),dy=Math.max(1,height/Math.max(1,rows-1));
 const slopeX=(sampleAt(gx+1,gy)-sampleAt(gx-1,gy))/(2*dx),slopeY=(sampleAt(gx,gy+1)-sampleAt(gx,gy-1))/(2*dy),slope=Math.hypot(slopeX,slopeY);
 function sampleAt(sx,sy){const xx=clamp(sx,0,cols-1),yy=clamp(sy,0,rows-1),ix=Math.floor(xx),iy=Math.floor(yy),jx=Math.min(cols-1,ix+1),jy=Math.min(rows-1,iy+1),fx=xx-ix,fy=yy-iy;return mix(mix(Number(at(ix,iy).elevation)||0,Number(at(jx,iy).elevation)||0,fx),mix(Number(at(ix,jy).elevation)||0,Number(at(jx,jy).elevation)||0,fx),fy)}
 const biome=at(Math.round(gx),Math.round(gy)).biome||"temperate";
 const base=({water:.08,beach:.72,mangrove:.52,wetland:.48,floodplain:.62,desert:.82,"dry-scrub":.78,"rocky-arid":.91,alpine:.68,"equatorial-rainforest":.73,"temperate-rainforest":.76})[biome]??.8;
 const traction=water?.08:clamp(base*(1-Math.max(0,moisture-.58)*.72)*(1-Math.min(.7,slope*900)),.18,.96);
 return{elevation,water,moisture,biome,slopeX,slopeY,slope,traction,roughness:clamp(.2+slope*700+(biome==="rocky-arid"?.35:0),.05,1)};
}
