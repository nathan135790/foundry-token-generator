import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {handlePreCreate,ID} from "../src/main.js";
import {createPermanentActor} from "../src/foundry/permanent-npc.js";
const c=()=>JSON.parse(readFileSync(new URL("../examples/librarian.json",import.meta.url)));
function setup(enabled,version="5.3.3"){
 const config=c();config.profiles[0].systemIntegration={enabled,adapter:"foundry-token-generator:dnd5e",options:{hp:20,items:["Item.abc"]}};
 const actor={name:"Librarian",type:"npc",getFlag:(_id,k)=>k==="assignment"?{profileId:"example:librarian",enabled:true}:undefined,toObject:()=>({system:{attributes:{hp:{max:10,value:8}}}})};
 const token={actorLink:false,baseActor:actor,parent:{tokens:[]},getFlag:()=>undefined,patch:null,updateSource(p){this.patch=p;}};
 const pending=[],warnings=[];
 const env={isGM:true,userId:"gm",enabled:true,configuration:config,scenes:[],actors:[actor],system:{id:"dnd5e",version},rng:()=>0,uuid:()=>"new-id",timestamp:()=>"time",warn:e=>warnings.push(e),onPendingInventory:id=>pending.push(id)};
 return {token,env,pending,warnings};
}
test("automatic system plan affects delta and schedules only new inventory",()=>{const {token,env,pending}=setup(true);handlePreCreate(token,{},{},"gm",env);assert.equal(token.patch["delta.system.attributes.hp.max"],20);assert.deepEqual(pending,["new-id"]);token.getFlag=()=>({complete:true,adapter:{status:"pending"}});handlePreCreate(token,{},{},"gm",env);assert.equal(pending.length,1);});
test("disabled or unsupported mechanics preserves generic generation",()=>{for(const [enabled,version] of [[false,"5.3.3"],[true,"7.0.0"]]){const {token,env,pending,warnings}=setup(enabled,version);handlePreCreate(token,{},{},"gm",env);assert.equal(token.patch.name,"Bob the Librarian");assert.equal(token.patch["delta.system.attributes.hp.max"],undefined);assert.deepEqual(pending,[]);assert.equal(warnings.length,enabled?1:0);}});
test("permanent conversion waits for pending inventory",async()=>{const token={actorLink:false,actor:{},getFlag:()=>({complete:true,adapter:{status:"pending"}})};await assert.rejects(()=>createPermanentActor(token,{}, {id:ID,createActor:async()=>assert.fail()}),/inventory is not finalized/);});
