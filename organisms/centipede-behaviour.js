// Target arbitration and steering for the evolved centipede controller.
// Percepts are private observations; confidence and target class matter more
// than blindly following whichever ray happened to report the nearest object.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:min));
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function selectCentipedePercept(agent){
  const senses=(agent?.senses||[]).filter(s=>s&&s.confidence>.06&&Number.isFinite(s.distance)&&Number.isFinite(s.bearing));
  if(!senses.length)return null;
  const hungry=(Number(agent.energy)||0)<.9;
  const carnivore=(Number(agent.traits?.carnivory)||0)>.18;
  const aggression=clamp(Number(agent.traits?.aggression??.5),0,1);
  const radius=Math.max(1,Number(agent.radius)||3);
  let best=null,bestScore=-Infinity;
  for(const s of senses){
    const distance=Math.max(0,s.distance),confidence=clamp(s.confidence,0,1);
    const plant=s.kind==="plant";
    const largeThreat=!plant&&s.kind!=="water"&&s.size>radius*1.2;
    let priority=plant?(hungry?1.5:.35):largeThreat?2.3+aggression*.5:(carnivore&&hungry?1.25:.62);
    if(s.visible)priority*=1.12;
    const proximity=1/(1+distance/Math.max(24,radius*8));
    const score=confidence*priority*(.35+.65*proximity);
    if(score>bestScore){best=s;bestScore=score}
  }
  return best?{...best,selectionScore:bestScore}:null;
}

export function centipedeSteeringIntent(agent,outputs=[.5,.5,.5,.5],percept=null){
  const out=Array.from({length:4},(_,i)=>clamp(Number(outputs[i]??.5),0,1));
  const heading=Math.atan2(Number(agent?.vy)||0,Number(agent?.vx)||1);
  const maneuverability=clamp(Number(agent?.traits?.maneuverability??1),.35,1.8);
  const confidence=clamp(Number(percept?.confidence)||0,0,1);
  const plant=percept?.kind==="plant";
  const threat=!!percept&&!plant&&percept.kind!=="water"&&Number(percept.size)>(Number(agent?.radius)||3)*1.2;
  const hungry=(Number(agent?.energy)||0)<.9;
  const drive=percept?(plant?(hungry?out[2]*.85:0):(threat?-out[3]:out[2]*clamp(Number(agent?.traits?.aggression??.5),0,1))):0;
  const bearing=percept?clamp(Number(percept.bearing)||0,-Math.PI,Math.PI):0;
  const neuralTurn=(out[0]-.5)*.22*maneuverability;
  const targetTurn=bearing*drive*.18*confidence;
  const threatBrake=threat?Math.max(0,1-confidence*.4):0;
  const headingOut=heading+clamp(neuralTurn+targetTurn,-.42,.42);
  const thrust=clamp(.28+out[1]*.88+(percept ? .08*confidence : 0)-threatBrake*.12,.18,1.35);
  return{heading:headingOut,thrust,targetClass:!percept?"none":plant?"food":threat?"threat":"organism",confidence};
}
