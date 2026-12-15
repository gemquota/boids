import{decodeChromosome}from"./genome.js";
// Expanded heritable boid phenotype. Traits drive both physical form and organism economics.
export const TRAIT_DEFAULTS=Object.freeze({
 speed:.5,perception:1,metabolism:1,fertility:1,hue:195,size:1,mass:1,segmentGrowth:1,
 aggression:.16,attack:.55,damage:.35,defense:1,attackSpeed:.7,tracking:.7,carnivory:0,
 sexDrive:1,maturity:1,gestation:1,clutchSize:1.35,parentalCare:.8,courtship:1,seasonality:.6,flee:1,visionRange:1,visionArc:1,maneuverability:1,attackCost:1,fusionAffinity:.5,coordination:.7,fusionArchitecture:.5,parasitism:.2,grooming:.45,tolerance:.4,symbiosis:.2,legLength:1,antennaLength:1,bodyFlexibility:1,bodyLength:1,bodyWidth:1,bodyHeight:1,segmentCount:1,segmentSize:1,segmentUniformity:.85,segmentSpacing:1,headSize:1,tailLength:1,exoskeletonThickness:1,armourCoverage:.35,growthEfficiency:1,maturationRate:1,developmentalFlexibility:1,regionalGrowth:1,legCount:1,legThickness:1,legCurvature:1,legSpacing:1,antennaThickness:1,eyeCount:1,eyeSize:1,pigmentSaturation:0.65,pigmentLightness:0.48,pigmentContrast:0.5,patternComplexity:0.2,stripeDensity:0.25,spotDensity:0.15,countershading:0.15,iridescence:0,bioluminescence:0,fluorescence:0,warningColour:0,camouflage:0,seasonalColourShift:0,maximumLength:1,metabolicEfficiency:1,maintenanceEfficiency:1,locomotorEfficiency:1,repairEfficiency:1,regenerationRate:1,regenerationCapacity:1,energyReserve:0.35,reproductiveInvestment:1,mateSelectivity:0.5,geneticCompatibility:1,fertilisationEfficiency:1,eggSize:1,eggshellThickness:1,eggProtection:0.5,broodSynchrony:0.5,juvenileGrowth:1,juvenileIndependence:0.5,infantAttachment:1,broodCohesion:0.5,reproductiveLongevity:1,sexualDimorphism:0.5,nestConstruction:1,nestDefence:0.5,offspringRecognition:0.5,geneticDiversityPreference:0.5
});
export const TRAIT_KEYS=Object.freeze(Object.keys(TRAIT_DEFAULTS));
export const TRAIT_LIMITS={hue:[0,360],speed:[.35,2.4],perception:[.35,2.2],metabolism:[.3,2.4],fertility:[.2,2],size:[.45,1.8],mass:[.35,2.4],aggression:[0,2],attack:[.15,2.5],damage:[.1,2.5],defense:[.25,2.5],attackSpeed:[.2,2.5],tracking:[.1,2],carnivory:[0,1],sexDrive:[0,2],maturity:[.5,1.8],gestation:[.5,2],clutchSize:[1,4],parentalCare:[0,2],courtship:[.3,2],seasonality:[0,1],flee:[0,2],visionRange:[.3,2.2],visionArc:[.35,1.5],maneuverability:[.25,2.2],attackCost:[.25,2.5],segmentGrowth:[.35,2.5],legLength:[.5,2],antennaLength:[.5,2],bodyFlexibility:[.4,1.8],bodyLength:[.5,2],bodyWidth:[.5,2],bodyHeight:[.5,2],segmentCount:[.5,2],segmentSize:[.5,2],segmentUniformity:[.1,1],segmentSpacing:[.5,1.8],headSize:[.5,2],tailLength:[.4,2.2],exoskeletonThickness:[.4,2],armourCoverage:[0,1],growthEfficiency:[.4,2],maturationRate:[.4,2],developmentalFlexibility:[.4,2],regionalGrowth:[0,2],legCount:[.5,2],legThickness:[.4,2],legCurvature:[0,2],legSpacing:[.4,2],antennaThickness:[.4,2],eyeCount:[1,3],eyeSize:[.4,2],pigmentSaturation:[0,1],pigmentLightness:[.15,.85],pigmentContrast:[0,1],patternComplexity:[0,1],stripeDensity:[0,1],spotDensity:[0,1],countershading:[0,1],iridescence:[0,1],bioluminescence:[0,1],fluorescence:[0,1],warningColour:[0,1],camouflage:[0,1],seasonalColourShift:[0,1],maximumLength:[1,3],metabolicEfficiency:[0.5,1.8],maintenanceEfficiency:[0.5,1.8],locomotorEfficiency:[0.5,1.8],repairEfficiency:[0,2],regenerationRate:[0,2],regenerationCapacity:[0,2],energyReserve:[0.1,0.8],reproductiveInvestment:[0.25,2],mateSelectivity:[0,2],geneticCompatibility:[0,2],fertilisationEfficiency:[0.1,2],eggSize:[0.5,2],eggshellThickness:[0.4,2],eggProtection:[0,2],broodSynchrony:[0,1],juvenileGrowth:[0.5,2],juvenileIndependence:[0,2],infantAttachment:[0,2],broodCohesion:[0,2],reproductiveLongevity:[0.5,2],sexualDimorphism:[0,2],nestConstruction:[0,2],nestDefence:[0,2],offspringRecognition:[0,2],geneticDiversityPreference:[0,2],parasitism:[0,1],grooming:[0,1],tolerance:[0,1],symbiosis:[0,1],fusionAffinity:[0,2],coordination:[0,2],fusionArchitecture:[0,1]};
const LIMITS=TRAIT_LIMITS;
export function createTraits(random=Math.random){
 const out={};for(const key of TRAIT_KEYS){const [lo,hi]=LIMITS[key];const base=TRAIT_DEFAULTS[key];out[key]=key==="hue"?Math.max(0,Math.min(360,base+(random()-.5)*90)):key==="carnivory"?0:key==="fusionArchitecture"?random():Math.max(lo,Math.min(hi,base*(.72+random()*.56)))}return out;
}
export function inheritTraits(a,b,random=Math.random){
 const out={};for(const key of TRAIT_KEYS){const [lo,hi]=LIMITS[key],av=Number(a?.[key]??TRAIT_DEFAULTS[key]),bv=Number(b?.[key]??av);let value=random()<.5?av:bv;
  if(random()<(key==="carnivory"?.018:.11)){if(key==="carnivory")value=random()<.5?Math.max(.18,random()*.55):Math.min(1,Math.max(.25,value+random()*.35));else value+=(random()-.5)*(key==="hue"?28:Math.max(.08,(hi-lo)*.11));}
  out[key]=key==="hue"?((value%360)+360)%360:Math.max(lo,Math.min(hi,value));
 }
 // Explicit biomechanical trade-offs: tiny fast forms are light but pay higher mass-normalised upkeep.
 const size=out.size;out.mass=Math.max(.35,Math.min(2.4,out.mass*.65+size*.35));
 out.speed=Math.max(.35,Math.min(2.4,out.speed*(1.08-.12*size)));
 out.metabolism=Math.max(.3,Math.min(2.4,out.metabolism*(.72+.28/Math.max(.5,size))*(.82+.18*out.speed)));
 return out;
}
export function phenotype(traits={}){
 const t={...TRAIT_DEFAULTS,...traits},size=t.size*Math.max(.72,Math.min(1.12,1.18-.2*t.speed));
 const bodyWidth=t.bodyWidth,bodyLength=t.bodyLength,bodyHeight=t.bodyHeight;
 return{
  radius:1.4*size*t.segmentSize*Math.sqrt(bodyWidth*bodyHeight),
  mass:Math.max(.0625,t.mass*size*size*bodyWidth*bodyHeight*.25),
  length:1.1*size*(.72+t.attack*.34)*bodyLength,
  width:1.6*size*(.62+t.defense*.48)*bodyWidth,
  height:.65*size*(.72+t.size*.28)*bodyHeight,heightScale:bodyHeight,
  tail:.55*size*(.65+t.speed*.3)*t.tailLength,
  fin:.25*size*(.5+t.maneuverability*.5),
  metabolicCost:t.metabolism*(.72+.28/Math.max(.4,size))*(.85+.15*t.speed),
  attackPower:t.attack*t.damage,turnRate:t.maneuverability/(.65+size*.35),
  legLength:t.legLength,antennaLength:t.antennaLength,bodyFlexibility:t.bodyFlexibility,
  segmentSpacingScale:t.segmentSpacing*bodyLength,segmentUniformity:t.segmentUniformity,
  headScale:t.headSize,exoskeletonThickness:t.exoskeletonThickness,
  armourCoverage:t.armourCoverage,growthEfficiency:t.growthEfficiency,
  maturationRate:t.maturationRate,developmentalFlexibility:t.developmentalFlexibility,
  regionalGrowth:t.regionalGrowth,segmentCountScale:t.segmentCount,legCount:t.legCount,legThickness:t.legThickness,legCurvature:t.legCurvature,legSpacing:t.legSpacing,antennaThickness:t.antennaThickness,eyeCount:t.eyeCount,eyeSize:t.eyeSize,physiology:Object.freeze({metabolicEfficiency:t.metabolicEfficiency,maintenanceEfficiency:t.maintenanceEfficiency,locomotorEfficiency:t.locomotorEfficiency,repairEfficiency:t.repairEfficiency,regenerationRate:t.regenerationRate,regenerationCapacity:t.regenerationCapacity,energyReserve:t.energyReserve,reproductiveInvestment:t.reproductiveInvestment,mateSelectivity:t.mateSelectivity,geneticCompatibility:t.geneticCompatibility,fertilisationEfficiency:t.fertilisationEfficiency,eggSize:t.eggSize,eggshellThickness:t.eggshellThickness,eggProtection:t.eggProtection,broodSynchrony:t.broodSynchrony,juvenileGrowth:t.juvenileGrowth,juvenileIndependence:t.juvenileIndependence,infantAttachment:t.infantAttachment,broodCohesion:t.broodCohesion,reproductiveLongevity:t.reproductiveLongevity,sexualDimorphism:t.sexualDimorphism,nestConstruction:t.nestConstruction,nestDefence:t.nestDefence,offspringRecognition:t.offspringRecognition,geneticDiversityPreference:t.geneticDiversityPreference}),appearance:Object.freeze({saturation:t.pigmentSaturation,lightness:t.pigmentLightness,contrast:t.pigmentContrast,complexity:t.patternComplexity,stripeDensity:t.stripeDensity,spotDensity:t.spotDensity,countershading:t.countershading,iridescence:t.iridescence,bioluminescence:t.bioluminescence,fluorescence:t.fluorescence,warningColour:t.warningColour,camouflage:t.camouflage,seasonalShift:t.seasonalColourShift})
 };
}
export function describeGenome(traits={}){return TRAIT_KEYS.map(key=>({key,value:Number(traits[key]??TRAIT_DEFAULTS[key])}))}


// Express inherited alleles first, then apply regulatory genes and context signals.
export function expressChromosome(sequence,fallbackTraits={},context={}){
 return expressProgram(compileChromosome(sequence),fallbackTraits,context);
}


// Environmental signals are explicit inputs, never hidden global state.
// Values are normalised to [-1, 1]. Missing or invalid signals are neutral.
const SIGNAL_FOR_TRAIT=Object.freeze({
 speed:"temperature",metabolism:"temperature",size:"development",mass:"development",
 aggression:"stress",attack:"stress",damage:"stress",defense:"stress",flee:"stress",
 perception:"light",visionRange:"light",visionArc:"light",fertility:"nutrients",
 clutchSize:"nutrients",parentalCare:"nutrients",segmentGrowth:"moisture",bodyLength:"development",bodyWidth:"development",bodyHeight:"development",segmentCount:"development",segmentSize:"development",segmentSpacing:"development",headSize:"development",tailLength:"development",growthEfficiency:"nutrients",maturationRate:"development",developmentalFlexibility:"stress",regionalGrowth:"development",exoskeletonThickness:"stress",armourCoverage:"stress",legCount:"development",legThickness:"development",legCurvature:"development",legSpacing:"development",antennaThickness:"development",eyeCount:"development",eyeSize:"development",pigmentSaturation:"light",pigmentLightness:"light",pigmentContrast:"light",patternComplexity:"light",stripeDensity:"light",spotDensity:"light",countershading:"light",iridescence:"light",bioluminescence:"light",fluorescence:"light",warningColour:"stress",camouflage:"environment",seasonalColourShift:"temperature",maximumLength:"development",metabolicEfficiency:"nutrients",maintenanceEfficiency:"temperature",locomotorEfficiency:"development",repairEfficiency:"stress",regenerationRate:"nutrients",regenerationCapacity:"development",energyReserve:"nutrients",reproductiveInvestment:"nutrients"
});
const signalValue=(context,key)=>{
 const value=Number(context?.[key]);
 return Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;
};
export function compileChromosome(sequence){
 const genes=decodeChromosome(sequence||"");
 const alleles=Object.create(null),effects=Object.create(null);
 for(const gene of genes){
  if(gene.type==="trait"&&Object.hasOwn(TRAIT_DEFAULTS,gene.name))alleles[gene.name]=gene.value;
  else if(gene.type==="regulator"){
   const key=TRAIT_KEYS[gene.target];if(key)effects[key]=(effects[key]||0)+gene.value;
  }
 }
 return Object.freeze({alleles:Object.freeze(alleles),effects:Object.freeze(effects)});
}
export function expressProgram(program,fallbackTraits={},context={}){
 const traits={...TRAIT_DEFAULTS,...fallbackTraits,...program?.alleles},expressed={};
 for(const [key,baseEffect] of Object.entries(program?.effects||{})){
  const signal=SIGNAL_FOR_TRAIT[key],environment=signal?signalValue(context,signal):0;
  // Environmental state gates inherited regulatory strength without changing the genome.
  const effect=baseEffect*(1+environment*.75);
  const [lo,hi]=TRAIT_LIMITS[key],base=traits[key]??TRAIT_DEFAULTS[key];
  const value=key==="hue"?base+effect*30:base*Math.exp(Math.max(-1,Math.min(1,effect)));
  traits[key]=key==="hue"?((value%360)+360)%360:Math.max(lo,Math.min(hi,value));
  expressed[key]=effect;
 }
 return{traits,regulatoryEffects:expressed};
}
