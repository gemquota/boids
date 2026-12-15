import test from "node:test";
import assert from "node:assert/strict";
import { updateReproduction } from "../organisms/reproduction.js";
import { updateDevelopment } from "../organisms/development.js";

function organism(id, sex, overrides = {}) {
  return {
    id, sex, x: 100 + id * 4, y: 100, vx: 0, vy: 0,
    age: 1200, energy: 1.5, health: 1, dead: false,
    traits: {
      maturity: 1, fertility: 1, sexDrive: 1, courtship: 1,
      gestation: 1, clutchSize: 1.35, parentalCare: 0.8,
      seasonality: 0, ...overrides.traits
    },
    ...Object.fromEntries(Object.entries(overrides).filter(([key]) => key !== "traits"))
  };
}

function world(agents) {
  return { agents, nextId: Math.max(...agents.map(agent => agent.id)) + 1, width: 500, height: 500, tick: 0 };
}

test("courtship, conception and gestation preserve the sire's genome if he dies before birth", () => {
  const mother = organism(1, "female", { genome: "maternal-genome", traits: { fertility: 1.2 } });
  const father = organism(2, "male", { genome: "paternal-genome", traits: { fertility: 0.9 } });
  const simulation = world([mother, father]);
  const inheritedSires = [];

  for (let tick = 0; tick < 181; tick++) {
    simulation.tick = tick;
    updateReproduction(simulation, 1, {
      random: () => 0.25,
      inheritTraits: (maternal, paternal) => ({ ...maternal, inheritedPaternalFertility: paternal.fertility }),
      inheritOrganism: (maternal, paternal) => {
        inheritedSires.push(paternal.id);
        return { genome: "offspring-genome", paternalGenome: paternal.genome };
      }
    });
  }

  assert.ok(mother.pregnancy, "successful courtship should establish pregnancy");
  assert.equal(mother.pregnancy.fatherId, father.id);
  assert.equal(mother.pregnancy.fatherSnapshot.genome, "paternal-genome");

  father.dead = true;
  for (let tick = 181; tick <= 1800; tick++) {
    simulation.tick = tick;
    updateReproduction(simulation, 1, {
      random: () => 0.25,
      inheritTraits: (maternal, paternal) => ({ ...maternal, inheritedPaternalFertility: paternal.fertility }),
      inheritOrganism: (maternal, paternal) => {
        inheritedSires.push(paternal.id);
        return { genome: "offspring-genome", paternalGenome: paternal.genome };
      }
    });
  }

  const child = simulation.agents.find(agent => agent.id === 3);
  assert.ok(child, "gestation should produce an offspring");
  assert.deepEqual(child.parents, [mother.id, father.id]);
  assert.equal(child.fatherId, father.id);
  assert.equal(child.paternalGenome, "paternal-genome");
  assert.equal(child.traits.inheritedPaternalFertility, 0.9);
  assert.deepEqual(inheritedSires, [father.id]);
  assert.equal(simulation.births, 1);
});

test("same-sex adults do not form reproductive pairs", () => {
  const simulation = world([
    organism(1, "male"),
    organism(2, "male", { x: 104 })
  ]);

  for (let tick = 0; tick < 240; tick++) {
    simulation.tick = tick;
    updateReproduction(simulation, 1, { random: () => 0.25 });
  }

  assert.equal(simulation.agents[0].matePartner ?? null, null);
  assert.equal(simulation.agents[1].matePartner ?? null, null);
  assert.equal(simulation.births || 0, 0);
});

test("close kin are excluded from mate choice", () => {
  const simulation = world([
    organism(1, "female", { parents: [90, 91] }),
    organism(2, "male", { x: 104, parents: [90, 91] })
  ]);

  updateReproduction(simulation, 1, { random: () => 0.25, maxKinship: 0.0625 });

  assert.equal(simulation.agents[0].matePartner ?? null, null);
  assert.equal(simulation.agents[1].matePartner ?? null, null);
  assert.equal(simulation.births || 0, 0);
});

test("abandoned courtship pairs expire instead of chasing indefinitely", () => {
  const first = organism(1, "female", { matePartner: 2, reproductiveTarget: 2, reproductiveState: "courtship" });
  const second = organism(2, "male", { x: 180, matePartner: 1, reproductiveTarget: 1, reproductiveState: "courtship" });
  const simulation = world([first, second]);

  updateReproduction(simulation, 101, { random: () => 0.25, pairingTimeout: 100 });

  assert.equal(first.matePartner ?? null, null);
  assert.equal(second.matePartner ?? null, null);
  assert.equal(first.reproductiveTarget ?? null, null);
  assert.equal(second.reproductiveTarget ?? null, null);
  assert.equal(first.courtshipProgress, 0);
  assert.equal(second.courtshipProgress, 0);
});

test("mate discovery uses the configured spatial radius", () => {
  const first = organism(1, "female");
  const second = organism(2, "male", { x: 240 });
  const simulation = world([first, second]);

  updateReproduction(simulation, 1, { random: () => 0.25, mateSearchRadius: 100 });

  assert.equal(first.matePartner ?? null, null);
  assert.equal(second.matePartner ?? null, null);
});

test("gestation produces visible eggs, paired nest roles and back-riding hatchlings",()=>{
 const mother=organism(1,"female",{pregnancy:{fatherId:2,remaining:0,clutchSize:2}}),father=organism(2,"male");
 const simulation=world([mother,father]);
 updateReproduction(simulation,1,{random:()=>.25,environmentAt:()=>({temperature:.7,moisture:.7}),inheritTraits:(a)=>({...a})});
 assert.equal(simulation.nests.length,1);assert.equal(simulation.nests[0].eggs.length,2);
 assert.equal(mother.nestRole,"incubator");assert.equal(father.nestRole,"patroller");
 for(let tick=0;tick<700;tick++){simulation.tick++;updateReproduction(simulation,1,{random:()=>.25,environmentAt:()=>({temperature:.7,moisture:.7}),inheritTraits:(a)=>({...a})})}
 const infants=simulation.agents.filter(a=>a.infantStage);
 assert.equal(infants.length,2);assert.ok(infants.every(a=>a.infantCarrierId===mother.id));
 assert.ok(infants.every(a=>a.activity==="riding"));
});

test("orphaned nests continue incubating and hatch without a living parent",()=>{
 const mother=organism(1,"female"),father=organism(2,"male");
 mother.dead=true;father.dead=true;
 const simulation=world([mother,father]);
 simulation.nests=[{id:1,x:210,y:190,motherId:1,fatherId:2,motherSnapshot:{id:1,traits:{fertility:1}},fatherSnapshot:{id:2,traits:{fertility:1}},inbreedingCoefficient:0,eggs:[{id:1,incubationAge:0,incubationDuration:1,viability:1}]}];
 simulation.nextNestId=2;simulation.nextEggId=2;
 const result=updateReproduction(simulation,2,{random:()=>.25,environmentAt:()=>({temperature:.7,moisture:.7}),inheritTraits:(a)=>({...a}),inheritOrganism:()=>({genome:"orphan-genome"})});
 const child=simulation.agents.find(a=>a.id===3);
 assert.equal(result.births,1);
 assert.ok(child);
 assert.deepEqual(child.parents,[1,2]);
 assert.equal(child.infantStage,false);
 assert.equal(child.reproductiveState,"juvenile");
 assert.equal(child.x,208);
 assert.equal(simulation.nests.length,0);
});

test("back-riding infant transfers to the surviving parent when its carrier dies",()=>{
 const mother=organism(1,"female"),father=organism(2,"male");
 mother.dead=true;
 const infant={...organism(3,"female",{age:20}),infantStage:true,infantCarrierId:1,infantUntil:720,motherId:1,fatherId:2,parents:[1,2]};
 const simulation=world([mother,father,infant]);
 updateReproduction(simulation,1,{random:()=>.25});
 assert.equal(infant.infantStage,true);
 assert.equal(infant.infantCarrierId,father.id);
 assert.equal(infant.activity,"riding");
});

test("pregnancy places the nest at the selected safe birth site",()=>{
 const mother=organism(1,"female",{pregnancy:{fatherId:2,remaining:0,clutchSize:1}}),father=organism(2,"male");
 const simulation=world([mother,father]);
 let requestedFor=null;
 updateReproduction(simulation,1,{random:()=>.25,findBirthSite:(parent)=>{requestedFor=parent.id;return{x:42,y:68}}});
 assert.equal(requestedFor,mother.id);
 assert.equal(simulation.nests[0].x,42);
 assert.equal(simulation.nests[0].y,68);
});

test("eggs fail instead of hatching in persistently cold and dry nest conditions",()=>{
 const mother=organism(1,"female"),father=organism(2,"male");
 const simulation=world([mother,father]);
 simulation.nests=[{id:1,x:104,y:100,motherId:mother.id,fatherId:father.id,motherSnapshot:{...mother},fatherSnapshot:{...father},eggs:[{id:1,incubationAge:0,incubationDuration:400,viability:1}]}];
 mother.nestId=1;father.nestId=1;
 for(let tick=0;tick<700;tick++)updateReproduction(simulation,1,{random:()=>.25,environmentAt:()=>({temperature:.05,moisture:.05})});
 assert.equal(simulation.births||0,0);
 assert.equal(simulation.failedEggs,1);
 assert.equal(simulation.nests.length,0);
});


test("living parents construct a persistent nest shell and pay a small energy cost",()=>{
 const mother=organism(1,"female",{nestId:1,nestRole:"incubator",energy:1.5});
 const father=organism(2,"male",{nestId:1,nestRole:"patroller",energy:1.5});
 const simulation=world([mother,father]);
 simulation.nests=[{id:1,x:108,y:100,motherId:1,fatherId:2,motherSnapshot:{...mother},fatherSnapshot:{...father},eggs:[{id:1,incubationAge:0,incubationDuration:10000,viability:1}],constructionProgress:0}];
 const before=mother.energy+father.energy;
 updateReproduction(simulation,100,{environmentAt:()=>({temperature:.5,moisture:.5,nutrients:1}),random:()=>.5});
 const nest=simulation.nests[0];
 assert.ok(nest.constructionProgress>0&&nest.constructionProgress<=1);
 assert.equal(nest.coverage,nest.constructionProgress);
 assert.equal(nest.materialUnits,nest.constructionProgress*8);
 assert.ok(nest.constructionLayers>=0);
 assert.ok(mother.energy+father.energy<before);
});

test("completed nest shelter reduces environmental egg viability loss and orphan nests retain construction",()=>{
 const makeNest=(coverage)=>({
  id:1,x:100,y:100,motherId:1,fatherId:2,
  motherSnapshot:organism(1,"female"),fatherSnapshot:organism(2,"male"),
  eggs:[{id:1,incubationAge:0,incubationDuration:10000,viability:1}],
  constructionProgress:coverage,coverage
 });
 const exposed=world([organism(1,"female",{dead:true}),organism(2,"male",{dead:true})]);
 exposed.nests=[makeNest(0)];
 const sheltered=world([organism(1,"female",{dead:true}),organism(2,"male",{dead:true})]);
 sheltered.nests=[makeNest(1)];
 const harsh=()=>({temperature:0,moisture:0,nutrients:0});
 updateReproduction(exposed,10,{environmentAt:harsh,random:()=>.5});
 updateReproduction(sheltered,10,{environmentAt:harsh,random:()=>.5});
 assert.ok(sheltered.nests[0].eggs[0].viability>exposed.nests[0].eggs[0].viability);
 assert.equal(sheltered.nests[0].constructionProgress,1);
});


test("parents actively defend a nest against nearby predators and clear the alarm when danger leaves",()=>{
 const mother=organism(1,"female",{nestId:1,nestRole:"incubator"});
 const father=organism(2,"male",{nestId:1,nestRole:"patroller"});
 const threat=organism(3,"male",{x:140,traits:{carnivory:.9,aggression:.9}});
 const simulation=world([mother,father,threat]);
 simulation.nests=[{id:1,x:108,y:100,motherId:1,fatherId:2,motherSnapshot:{...mother},fatherSnapshot:{...father},constructionProgress:.5,eggs:[{id:1,incubationAge:0,incubationDuration:10000,viability:1}]}];
 updateReproduction(simulation,1,{random:()=>.5});
 assert.equal(simulation.nests[0].alert,true);
 assert.equal(simulation.nests[0].threatId,threat.id);
 assert.equal(simulation.nests[0].defenceCooldown,36);
 assert.equal(father.combatIntent?.motive,"defense");
 assert.equal(father.combatIntent?.targetId,threat.id);
 assert.equal(father.nestDefending,true);
 assert.equal(father.activity,"defending-nest");
 threat.x=420;threat.y=420;
 updateReproduction(simulation,1,{random:()=>.5});
 assert.equal(simulation.nests[0].alert,false);
 assert.equal(father.nestDefending,false);
 assert.equal(father.activity,"patrolling");
});


test("reproductive genes alter egg structure, nest protection, and infant attachment",()=>{
 const mother=organism(1,"female",{pregnancy:{fatherId:2,remaining:0,clutchSize:2},traits:{eggSize:1.8,eggshellThickness:1.7,infantAttachment:1.8,nestDefence:2,eggProtection:2}});
 const father=organism(2,"male",{traits:{nestConstruction:1.8}});
 const simulation=world([mother,father]);
 updateReproduction(simulation,1,{random:()=>.25,environmentAt:()=>({temperature:.7,moisture:.7}),inheritTraits:(a)=>({...a})});
 const nest=simulation.nests[0];
 assert.equal(nest.eggs.length,2);
 assert.ok(nest.eggs.every(egg=>egg.size===1.8&&egg.shellThickness===1.7));
 assert.ok(nest.eggs.every(egg=>egg.incubationDuration>450));
 for(let tick=0;tick<1000;tick++){simulation.tick++;updateReproduction(simulation,1,{random:()=>.25,environmentAt:()=>({temperature:.7,moisture:.7}),inheritTraits:(a)=>({...a})})}
 const infants=simulation.agents.filter(a=>a.infantStage);
 assert.ok(infants.length>0);
 assert.ok(infants.every(child=>child.infantUntil===1296));
});


test("reproductive longevity extends the adult breeding window", () => {
  const female = organism(1, "female", { age: 20000, traits: { reproductiveLongevity: 2 } });
  const male = organism(2, "male", { age: 20000, x: 108, traits: { reproductiveLongevity: 2 } });
  const simulation = world([female, male]);
  updateReproduction(simulation, 1, { random: () => 0.25 });
  assert.equal(female.matePartner, male.id);
  assert.equal(male.matePartner, female.id);
});

test("low fertilisation efficiency can prevent conception after courtship", () => {
  const female = organism(1, "female", { matePartner: 2, courtshipProgress: 180, traits: { fertilisationEfficiency: 0.1 } });
  const male = organism(2, "male", { x: 108, matePartner: 1, courtshipProgress: 180, traits: { fertilisationEfficiency: 0.1 } });
  const simulation = world([female, male]);
  updateReproduction(simulation, 1, { random: () => 0.99 });
  assert.equal(female.pregnancy ?? null, null);
  assert.equal(male.pregnancy ?? null, null);
  assert.equal(female.reproductiveCooldown, 90);
  assert.equal(male.reproductiveCooldown, 90);
});

test("juvenile growth and sexual dimorphism alter expressed growth without mutating inherited traits", () => {
  const ordinary = organism(1, "female", { age: 1000, parents: [20, 21], juvenileScale: 0.3 });
  const enhanced = organism(2, "male", { age: 1000, parents: [22, 23], juvenileScale: 0.3, sexExpression: 1.1, traits: { juvenileGrowth: 2 } });
  updateDevelopment(ordinary, 1);
  updateDevelopment(enhanced, 1);
  assert.ok(enhanced.juvenileScale > ordinary.juvenileScale);
  assert.equal(enhanced.traits.juvenileGrowth, 2);
  assert.equal(enhanced.sexExpression, 1.1);
});


test("egg protection reduces viability loss even before the nest is constructed", () => {
  const make = protection => {
    const mother = organism(1, "female", { dead: true, traits: { eggProtection: protection } });
    const father = organism(2, "male", { dead: true });
    const simulation = world([mother, father]);
    simulation.nests = [{ id: 1, x: 100, y: 100, motherId: 1, fatherId: 2,
      motherSnapshot: mother, fatherSnapshot: father, constructionProgress: 0, coverage: 0,
      eggs: [{ id: 1, incubationAge: 0, incubationDuration: 10000, viability: 1 }] }];
    return simulation;
  };
  const unprotected = make(0);
  const protectedNest = make(2);
  const harsh = () => ({ temperature: 0, moisture: 0 });
  updateReproduction(unprotected, 10, { environmentAt: harsh, random: () => 0.5 });
  updateReproduction(protectedNest, 10, { environmentAt: harsh, random: () => 0.5 });
  assert.ok(protectedNest.nests[0].eggs[0].viability > unprotected.nests[0].eggs[0].viability);
});
