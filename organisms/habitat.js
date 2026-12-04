// Connected suitable habitat patches and refugia for terrestrial organisms.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function updateHabitatRefugia(env,{threshold=.48}={}){
 const {cols,rows,fields}=env;
 if(!Number.isInteger(cols)||!Number.isInteger(rows)||!Array.isArray(fields)||fields.length!==cols*rows)throw new TypeError("Invalid habitat field grid");
 const suitable=fields.map(f=>{
  const temperature=clamp(1-Math.abs((f.temperature??f.baseTemperature??.5)-.58)/.58,0,1);
  const moisture=clamp(1-Math.abs((f.moisture??f.baseMoisture??.4)-.52)/.52,0,1);
  const nutrients=clamp((f.nutrients??.3)/.7,0,1);
  return !f.water?clamp(temperature*.4+moisture*.38+nutrients*.22,0,1):0;
 });
 const visited=new Uint8Array(fields.length),patches=[];let nextId=1;
 for(let start=0;start<fields.length;start++){
  if(visited[start]||suitable[start]<threshold)continue;
  const queue=[start],members=[];visited[start]=1;
  for(let head=0;head<queue.length;head++){
   const index=queue[head],x=index%cols,y=Math.floor(index/cols);members.push(index);
   for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
    if(nx<0||ny<0||nx>=cols||ny>=rows)continue;
    const n=ny*cols+nx;if(!visited[n]&&suitable[n]>=threshold){visited[n]=1;queue.push(n)}
   }
  }
  patches.push({id:nextId++,size:members.length,cells:members});
 }
 const refugeByCell=new Int32Array(fields.length);
 for(const patch of patches)for(const index of patch.cells)refugeByCell[index]=patch.id;
 fields.forEach((field,index)=>{field.suitability=suitable[index];field.refugeId=refugeByCell[index]||null;field.refugeSize=field.refugeId?patches[field.refugeId-1].size:0});
 const suitableCells=suitable.filter(v=>v>=threshold).length,largest=Math.max(0,...patches.map(p=>p.size));
 env.refugia={threshold,patchCount:patches.length,suitableCells,largestPatch:largest,fragmentation:suitableCells?1-largest/suitableCells:0};
 return env.refugia;
}
