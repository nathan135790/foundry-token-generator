import {assertPublicJSON} from "../core/json-data.js";
import {safeKey} from "../core/conditions.js";
export function createSystemRegistry(){
  const adapters=new Map();
  return Object.freeze({
    register(adapter){
      if(!adapter||typeof adapter.id!=="string"||!adapter.id.includes(":")||typeof adapter.systemId!=="string"||typeof adapter.supports!=="function"||typeof adapter.prepare!=="function")throw new Error("Invalid system adapter");
      if(adapters.has(adapter.id))throw new Error("System adapter conflict: "+adapter.id);
      adapters.set(adapter.id,Object.freeze({id:adapter.id,systemId:adapter.systemId,supports:adapter.supports,prepare:adapter.prepare}));
    },
    list:()=>[...adapters.values()].map(({id,systemId})=>({id,systemId})),
    prepare(profile,result,actor,system,rng=Math.random){
      const integration=profile.systemIntegration;
      if(integration?.enabled!==true)return null;
      const adapter=adapters.get(integration.adapter);
      if(!adapter)throw new Error("System adapter unavailable: "+integration.adapter);
      if(adapter.systemId!==system?.id||!adapter.supports(system.version))throw new Error("Adapter "+adapter.id+" does not support this game system/version");
      if(!actor||typeof actor.toObject!=="function")throw new Error("System changes require a source actor");
      const source=actor.toObject();
      const plan=adapter.prepare({options:structuredClone(integration.options??{}),attributes:structuredClone(result.attributes),source:structuredClone(source.system??{}),preparedAC:actor.system?.attributes?.ac?.value,actorType:actor.type,version:system.version,rng});
      assertPublicJSON(plan);
      if(!plan||typeof plan.patch!=="object"||Array.isArray(plan.patch)||!Array.isArray(plan.itemUuids??[]))throw new Error("Invalid adapter plan");
      for(const key of Object.keys(plan.patch)){
        if(!key.split(".").every(safeKey)||key.startsWith("system."))throw new Error("Unsafe adapter system path "+key);
      }
      const paths=Object.keys(plan.patch);
      if(paths.some(p=>paths.some(q=>q!==p&&q.startsWith(p+"."))))throw new Error("Overlapping adapter patch paths");
      const itemUuids=plan.itemUuids??[];
      if(itemUuids.length>50||itemUuids.some(s=>typeof s!=="string"||!/^(?:Compendium\.[A-Za-z0-9_.-]+|Item\.[A-Za-z0-9]+)$/.test(s)))throw new Error("Invalid inventory UUID");
      return {patch:plan.patch,record:{id:adapter.id,systemId:system.id,version:system.version,itemUuids:[...new Set(itemUuids)],status:itemUuids.length?"pending":"complete"}};
    }
  });
}
export function assignSystemPaths(system,patch){
  for(const [path,value] of Object.entries(patch)){
    const parts=path.split(".");
    if(!parts.every(safeKey))throw new Error("Unsafe adapter path");
    let node=system;
    for(const k of parts.slice(0,-1)){node[k]??={};if(typeof node[k]!=="object"||Array.isArray(node[k]))throw new Error("Conflicting adapter path");node=node[k];}
    node[parts.at(-1)]=structuredClone(value);
  }
  return system;
}
