import {validateConfiguration} from "../core/generator.js";
import {collectionKinds,emptyConfiguration,normalizeBundle,requiredKinds} from "../core/configuration.js";
export function mergeBundles(existing,incoming,{policy="skip"}={}){
  if(!["skip","replace","rename"].includes(policy))throw new Error("Invalid import conflict policy");
  validateConfiguration(existing);
  const result=normalizeBundle(existing),staged=normalizeBundle(incoming,{partial:true}),changes=[],remap={};
  for(const kind of collectionKinds){
    const ids=new Set(staged[kind].map(item=>item.id)),occupied=new Set(result[kind].map(item=>item.id));
    remap[kind]=new Map();
    for(const item of staged[kind]){
      const id=item.id;
      if(!occupied.has(id)){occupied.add(id);continue;}
      if(policy==="rename"){
        let n=2,next=id+"-import-"+n;
        while(occupied.has(next)||ids.has(next))next=id+"-import-"+(++n);
        remap[kind].set(id,next);item.id=next;occupied.add(next);
      }
    }
  }
  const mapId=(kind,id)=>remap[kind].get(id)??id;
  function rewriteRules(rules){
    for(const rule of rules??[])for(const action of rule.actions??[]){
      if(action.type==="selectFromPool"){
        const kind=action.poolKind??(staged.valuePools.some(p=>p.id===mapId("valuePools",action.poolId))?"valuePools":"namePools");
        action.poolId=mapId(kind,action.poolId);
      }
      if(action.type==="selectImagePool")action.poolId=mapId("imagePools",action.poolId);
    }
  }
  for(const p of staged.profiles){
    if(p.extends!==undefined)p.extends=mapId("profiles",p.extends);
    for(const [key,kind] of [["imagePoolIds","imagePools"],["fallbackNamePoolIds","namePools"],["surnamePoolIds","namePools"],["ruleSetIds","ruleSets"],["attributeDefinitionIds","attributeDefinitions"]]){
      if(p[key]!==undefined)p[key]=p[key].map(id=>mapId(kind,id));
    }
    rewriteRules(p.rules);rewriteRules(p.imageRules);
  }
  for(const s of staged.ruleSets)rewriteRules(s.rules);
  for(const kind of collectionKinds)for(const item of staged[kind]){
    const i=result[kind].findIndex(x=>x.id===item.id);
    if(i>=0&&policy==="skip"){changes.push({kind,id:item.id,action:"skip"});continue;}
    if(i>=0){result[kind][i]=item;changes.push({kind,id:item.id,action:"replace"});}
    else{result[kind].push(item);changes.push({kind,id:item.id,action:[...remap[kind].values()].includes(item.id)?"rename":"add"});}
  }
  validateConfiguration(result);
  return {configuration:result,changes};
}
export function exportSubset(bundle,selection){
  const c=normalizeBundle(bundle),out=emptyConfiguration(),seen=new Set();
  function add(kind,id){
    const key=kind+"/"+id;
    if(seen.has(key))return;
    const entry=c[kind]?.find(e=>e.id===id);
    if(!entry)throw new Error("Missing dependency: "+key);
    seen.add(key);out[kind].push(entry);
    const rules=r=>{for(const rule of r??[])for(const a of rule.actions??[]){
      if(a.type==="selectFromPool"){
        const kinds=a.poolKind?[a.poolKind]:["namePools","valuePools"].filter(k=>c[k].some(p=>p.id===a.poolId));
        if(kinds.length!==1)throw new Error("Missing or ambiguous selection pool: "+a.poolId);
        add(kinds[0],a.poolId);
      }
      if(a.type==="selectImagePool")add("imagePools",a.poolId);
    }};
    if(kind==="profiles"){
      if(entry.extends!==undefined)add("profiles",entry.extends);
      for(const [k,target] of [["imagePoolIds","imagePools"],["fallbackNamePoolIds","namePools"],["surnamePoolIds","namePools"],["ruleSetIds","ruleSets"],["attributeDefinitionIds","attributeDefinitions"]])for(const ref of entry[k]??[])add(target,ref);
      rules(entry.rules);rules(entry.imageRules);
    }
    if(kind==="ruleSets")rules(entry.rules);
  }
  if(!selection||typeof selection!=="object"||Array.isArray(selection))throw new Error("Provide export selection");
  for(const [kind,ids] of Object.entries(selection)){
    if(!collectionKinds.includes(kind)||!Array.isArray(ids))throw new Error("Invalid export selection");
    for(const id of ids)add(kind,id);
  }
  validateConfiguration(out);
  return out;
}
