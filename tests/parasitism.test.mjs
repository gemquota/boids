import test from "node:test";
import assert from "node:assert/strict";
import { updateParasitism } from "../organisms/parasitism.js";
import { attachOrganisms } from "../organisms/attachments.js";
import { TRAIT_DEFAULTS, TRAIT_KEYS, TRAIT_LIMITS, inheritTraits } from "../organisms/genetics.js";

const agent=(id,overrides={})=>({
  id,x:100+id,y:100,vx:1,vy:0,mass:1,radius:3,energy:1,health:1,age:500,
  dead:false,traits:{parasitism:.5,grooming:0,tolerance:0,symbiosis:0,carnivory:0},...overrides
});

test("parasitism and host-response traits are heritable and bounded",()=>{
  for(const key of ["parasitism","grooming","tolerance","symbiosis"]){
    assert.ok(TRAIT_KEYS.includes(key));
    assert.ok(TRAIT_LIMITS[key]);
    assert.ok(Number.isFinite(TRAIT_DEFAULTS[key]));
  }
  const inherited=inheritTraits({parasitism:.9,grooming:.8,tolerance:.7,symbiosis:.6},{parasitism:.8,grooming:.7,tolerance:.6,symbiosis:.5},()=>.99);
  for(const key of ["parasitism","grooming","tolerance","symbiosis"])assert.ok(inherited[key]>=0&&inherited[key]<=1);
});

test("persistent close contact creates an independent parasitic mane attachment",()=>{
  const host=agent(1,{x:100,mass:12,radius:9,traits:{tolerance:0,grooming:0}});
  const guest=agent(2,{x:101,mass:1,radius:2,traits:{parasitism:.7,symbiosis:.2,carnivory:0}});
  const world={agents:[host,guest],tick:1};
  updateParasitism(world,1,{random:()=>1,contactTicks:2});
  assert.equal(world.attachments?.length||0,0);
  world.tick++;
  const result=updateParasitism(world,1,{random:()=>1,contactTicks:2});
  assert.equal(result.active,1);
  assert.equal(world.attachments[0].kind,"parasitism");
  assert.equal(world.attachments[0].zone,"cephalic-dorsolateral");
  assert.equal(guest.parasiteHostId,host.id);
  assert.equal(guest.traits.carnivory,0);
  assert.equal(guest.activity,"parasitic");
});

test("attached parasites follow host movement and transfer bounded energy",()=>{
  const host=agent(1,{x:100,y:100,vx:2,vy:0,mass:12,radius:9,energy:1,traits:{tolerance:0,grooming:0}});
  const guest=agent(2,{x:101,y:100,mass:1,radius:2,energy:.5,traits:{parasitism:.7,symbiosis:0,carnivory:0}});
  const world={agents:[host,guest],tick:4};
  const attached=attachOrganisms(world,host,guest,{kind:"parasitism",zone:"cephalic-dorsolateral"});
  assert.equal(attached.ok,true);
  const beforeHost=host.energy,beforeGuest=guest.energy;
  host.x=130;host.y=110;
  const result=updateParasitism(world,2,{random:()=>1});
  assert.ok(guest.x>110);
  assert.ok(Math.abs(guest.vx-host.vx)<1e-9);
  assert.ok(host.energy<beforeHost);
  assert.ok(guest.energy>beforeGuest);
  assert.ok(result.transferredEnergy>0);
});

test("host grooming can detach a parasite without killing or merging either organism",()=>{
  const host=agent(1,{mass:12,radius:9,traits:{tolerance:0,grooming:1}});
  const guest=agent(2,{mass:1,radius:2,traits:{parasitism:.7}});
  const world={agents:[host,guest],tick:9};
  const attached=attachOrganisms(world,host,guest,{kind:"parasitism",zone:"cephalic-dorsolateral"});
  assert.equal(attached.ok,true);
  const result=updateParasitism(world,1,{random:()=>0});
  assert.equal(result.groomed,1);
  assert.equal(world.attachments.length,0);
  assert.equal(guest.dead,false);
  assert.equal(guest.parasiteHostId??null,null);
  assert.equal(world.parasiteEvents.at(-1).type,"groomed");
});

test("dead hosts are cleaned up and do not leave parasite state dangling",()=>{
  const host=agent(1,{mass:12,radius:9}),guest=agent(2,{mass:1,radius:2});
  const world={agents:[host,guest],tick:10};
  attachOrganisms(world,host,guest,{kind:"parasitism"});
  host.dead=true;
  const result=updateParasitism(world,1,{random:()=>1});
  assert.equal(result.active,0);
  assert.equal(world.attachments.length,0);
  assert.equal(guest.parasiteHostId??null,null);
});

test("parasites cannot acquire a host from its defended frontal approach",()=>{
  const host=agent(1,{x:100,vx:1,vy:0,mass:12,radius:9,traits:{tolerance:0,grooming:0}});
  const guest=agent(2,{x:110,mass:1,radius:2,traits:{parasitism:.8}});
  const world={agents:[host,guest],tick:1};
  updateParasitism(world,5,{random:()=>1,contactTicks:2});
  assert.equal(world.attachments?.length||0,0);
  assert.equal(guest.parasiteContactTicks||0,0);
});
