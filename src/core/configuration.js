import {assertPublicJSON} from "./json-data.js";
import {safeKey,validateCondition} from "./conditions.js";
export const requiredKinds=["profiles","imagePools","namePools"];
export const optionalKinds=["attributeDefinitions","ruleSets","valuePools"];
export const collectionKinds=[...requiredKinds,...optionalKinds];
export const emptyConfiguration=()=>({schemaVersion:1,...Object.fromEntries(collectionKinds.map(k=>[k,[]]))});
export const validId=id=>typeof id==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]*$/.test(id);
export function normalizeBundle(bundle,{partial=false}={}){
  assertPublicJSON(bundle);
  if(bundle?.schemaVersion!==1) throw new Error("Unsupported schema version");
  const result=emptyConfiguration();
  for(const kind of collectionKinds){
    const entries=bundle[kind];
    if(entries===undefined&&(partial||optionalKinds.includes(kind))) continue;
    if(!Array.isArray(entries)) throw new Error("Missing or invalid "+kind);
    const ids=new Set();
    for(const item of entries){
      if(!validId(item?.id)||ids.has(item.id)) throw new Error("Invalid or duplicate ID in "+kind);
      ids.add(item.id);
    }
    result[kind]=structuredClone(entries);
  }
  return result;
}
const types=new Set(["string","number","integer","boolean","enum","collection"]);
export function validateAttributeValue(def,value){
  const type=def.type;
  let valid=type==="enum"?def.values.some(v=>Object.is(v,value)):type==="collection"?Array.isArray(value):type==="integer"?Number.isSafeInteger(value):type==="number"?typeof value==="number"&&Number.isFinite(value):typeof value===type;
  if(valid&&["integer","number"].includes(type)) valid=(def.min===undefined||value>=def.min)&&(def.max===undefined||value<=def.max);
  if(valid&&type==="collection"&&def.itemType) valid=value.every(v=>validateAttributeValue({key:def.key,type:def.itemType},v));
  if(!valid) throw new Error("Invalid attribute "+def.key+" (expected "+type+")");
  return true;
}
function validateDefinition(d){
  if(!safeKey(d.key)||!types.has(d.type)) throw new Error("Invalid attribute definition "+d.id);
  if(d.type==="enum"&&(!Array.isArray(d.values)||!d.values.length||d.values.some(v=>v===null||typeof v==="object"))) throw new Error("Enum requires scalar values");
  if(d.itemType!==undefined&&(d.type!=="collection"||!["string","number","integer","boolean"].includes(d.itemType))) throw new Error("Invalid collection item type");
  for(const k of ["min","max"]) if(d[k]!==undefined&&(!["integer","number"].includes(d.type)||!Number.isFinite(d[k]))) throw new Error("Invalid attribute bound");
  if(d.min!==undefined&&d.max!==undefined&&d.min>d.max) throw new Error("Invalid attribute bounds");
  if(d.required!==undefined&&typeof d.required!=="boolean") throw new Error("Invalid required flag");
  if(Object.hasOwn(d,"default")) validateAttributeValue(d,d.default);
}
function mergeRules(a=[],b=[]){
  if(!Array.isArray(a)||!Array.isArray(b)) throw new Error("Invalid rules");
  const result=[...a];
  for(const rule of b){
    const i=rule.id===undefined?-1:result.findIndex(r=>r.id===rule.id);
    if(i>=0)result[i]=rule;else result.push(rule);
  }
  return result;
}
function union(a=[],b=[]){
  if(!Array.isArray(a)||!Array.isArray(b)) throw new Error("Invalid reference list");
  return [...new Set([...a,...b])];
}
export function expandConfiguration(bundle){
  const c=normalizeBundle(bundle);
  c.attributeDefinitions.forEach(validateDefinition);
  for(const set of c.ruleSets){
    if(!Array.isArray(set.rules)) throw new Error("Invalid rule set "+set.id);
    for(const rule of set.rules) if(rule.conditions)validateCondition(rule.conditions);
  }
  const cache=new Map(),active=new Set();
  function resolve(id){
    if(cache.has(id))return cache.get(id);
    if(active.has(id))throw new Error("Circular profile inheritance: "+id);
    const child=c.profiles.find(p=>p.id===id);
    if(!child)throw new Error("Missing parent profile "+id);
    active.add(id);
    const parent=child.extends===undefined?{}:resolve(child.extends);
    const p={...parent,...child,id:child.id};
    for(const k of ["defaults","distributions","metadataDictionary"]){
      if(child[k]!==undefined&&(!child[k]||typeof child[k]!=="object"||Array.isArray(child[k])))throw new Error("Invalid "+k);
      p[k]={...(parent[k]??{}),...(child[k]??{})};
    }
    p.attributeDefinitionIds=union(parent.attributeDefinitionIds,child.attributeDefinitionIds);
    p.ruleSetIds=union(parent.ruleSetIds,child.ruleSetIds);
    p.rules=mergeRules(parent._inlineRules??[],child.rules??[]);
    p._inlineRules=p.rules;
    let combined=[];
    for(const setId of p.ruleSetIds){
      const set=c.ruleSets.find(s=>s.id===setId);
      if(!set)throw new Error("Missing rule set "+setId);
      combined=mergeRules(combined,set.rules);
    }
    p.rules=mergeRules(combined,p._inlineRules);
    const defs=p.attributeDefinitionIds.map(ref=>{
      const d=c.attributeDefinitions.find(d=>d.id===ref);
      if(!d)throw new Error("Missing attribute definition "+ref);
      return d;
    });
    if(new Set(defs.map(d=>d.key)).size!==defs.length)throw new Error("Conflicting attribute keys in "+id);
    p._definitions=defs;
    active.delete(id);cache.set(id,p);return p;
  }
  c.profiles=c.profiles.map(p=>resolve(p.id));
  return c;
}
export function checkAttributes(profile,attrs,{required=false}={}){
  for(const d of profile._definitions??[]){
    if(Object.hasOwn(attrs,d.key))validateAttributeValue(d,attrs[d.key]);
    else if(required&&d.required)throw new Error("Missing required attribute "+d.key);
  }
}
export function resolvedProfile(bundle,id){
  const p=expandConfiguration(bundle).profiles.find(p=>p.id===id);
  if(!p)throw new Error("Unknown profile: "+id);
  return p;
}
