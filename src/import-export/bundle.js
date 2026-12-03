import {validateConfiguration} from "../core/generator.js";
import {assertPublicJSON} from "../core/json-data.js";
const kinds=["profiles","imagePools","namePools"];
export function mergeBundles(existing,incoming,{policy="skip"}={}) {
  if(!["skip","replace","rename"].includes(policy)) throw new Error("Invalid import conflict policy");
  validateConfiguration(existing);
  assertPublicJSON(incoming);
  if(incoming.schemaVersion!==1) throw new Error("Unsupported import schema version");
  const result=structuredClone(existing), staged=structuredClone(incoming), changes=[], remap={};
  for(const kind of kinds) {
    if(!Array.isArray(staged[kind])) throw new Error("Missing imported "+kind);
    const ids=new Set();
    for(const item of staged[kind]) {
      if(typeof item?.id!=="string"||ids.has(item.id)) throw new Error("Duplicate or missing imported ID");
      ids.add(item.id);
    }
    const occupied=new Set(result[kind].map(item=>item.id));
    remap[kind]=new Map();
    for(const item of staged[kind]) {
      const id=item.id;
      if(!occupied.has(id)) {occupied.add(id);continue;}
      if(policy==="rename"){
        let n=2, next=id+"-import-"+n;
        while(occupied.has(next)||ids.has(next)){next=id+"-import-"+(++n);}
        remap[kind].set(id,next);item.id=next;occupied.add(next);
      }
    }
  }
  const mapId=(kind,id)=>remap[kind].get(id)??id;
  for(const p of staged.profiles){
    p.imagePoolIds=p.imagePoolIds?.map(id=>mapId("imagePools",id));
    if(p.fallbackNamePoolIds) p.fallbackNamePoolIds=p.fallbackNamePoolIds.map(id=>mapId("namePools",id));
    for(const rule of p.rules??[]) for(const action of rule.actions??[]) if(action.type==="selectFromPool") action.poolId=mapId("namePools",action.poolId);
  }
  for(const kind of kinds) for(const item of staged[kind]) {
    const i=result[kind].findIndex(x=>x.id===item.id);
    if(i>=0&&policy==="skip"){changes.push({kind,id:item.id,action:"skip"});continue;}
    if(i>=0){result[kind][i]=item;changes.push({kind,id:item.id,action:"replace"});}
    else{result[kind].push(item);changes.push({kind,id:item.id,action:[...remap[kind].values()].includes(item.id)?"rename":"add"});}
  }
  validateConfiguration(result);
  return {configuration:result,changes};
}
