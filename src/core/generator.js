import {weighted} from "./weighted-selection.js";
import {assertPublicJSON} from "./json-data.js";
import {matches,dependencies,validateCondition,safeKey} from "./conditions.js";
import {orderTargets} from "./dependency-resolver.js";
import {resolveMetadata} from "../images/metadata.js";

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const compatible=(candidate, fixed)=>Object.entries(candidate).every(([k,v])=>!Object.hasOwn(fixed,k)||same(v,fixed[k]));
const safeRecord=(o={})=>{
  if(!o || typeof o!=="object" || Array.isArray(o) || Object.keys(o).some(k=>!safeKey(k))) throw new Error("Invalid attribute record");
  return o;
};
const byId=(entries,id)=>entries.find(e=>e.id===id);
const eligible=(entry,attrs)=>compatible(entry.attributes??{},attrs)&&matches(entry.conditions,attrs);
const validPath=p=>typeof p==="string"&&p.trim().length>0&&!/^[a-z][a-z0-9+.-]*:/i.test(p)&&!p.startsWith("//")&&!/[\x00-\x1f]/.test(p)||typeof p==="string"&&/^https?:\/\//i.test(p);
export function validateConfiguration(config) {
  assertPublicJSON(config);
  if(config?.schemaVersion!==1) throw new Error("Unsupported schema version");
  for(const key of ["profiles","imagePools","namePools"]) {
    if(!Array.isArray(config[key])) throw new Error("Missing "+key);
    const ids=new Set();
    for(const p of config[key]) {
      if(typeof p.id!=="string" || !/^[a-zA-Z0-9][a-zA-Z0-9:_-]*$/.test(p.id) || ids.has(p.id)) throw new Error("Invalid or duplicate ID in "+key);
      ids.add(p.id);
    }
  }
  for(const key of ["imagePools","namePools"]) for(const p of config[key]) {
    if(!Array.isArray(p.entries)||!p.entries.length) throw new Error("Empty pool: "+p.id);
    weighted(p.entries,()=>0);
    for(const e of p.entries) {
      safeRecord(e.attributes);
      if(e.conditions) validateCondition(e.conditions);
      if(key==="imagePools" && (!validPath(e.path)||(e.portrait!==undefined&&!validPath(e.portrait)))) throw new Error("Invalid image path");
      if(key==="namePools" && typeof e.value!=="string") throw new Error("Invalid name entry");
    }
  }
  for(const p of config.profiles) {
    if(typeof p.occupation!=="string" || !p.occupation.trim()) throw new Error("Missing occupation");
    if(p.namingTemplate!==undefined&&typeof p.namingTemplate!=="string") throw new Error("Invalid naming template");
    if(!["image-first","demographic-first"].includes(p.mode??"image-first")) throw new Error("Invalid generation mode");
    safeRecord(p.defaults); safeRecord(p.distributions); safeRecord(p.metadataDictionary);
    for(const values of Object.values(p.metadataDictionary??{})) if(!Array.isArray(values)||values.some(v=>typeof v!=="string")) throw new Error("Invalid metadata dictionary");
    if(!Array.isArray(p.imagePoolIds)||!p.imagePoolIds.length||p.imagePoolIds.some(id=>!byId(config.imagePools,id))) throw new Error("Missing image pool reference: "+p.id);
    for(const entries of Object.values(p.distributions??{})) weighted(entries,()=>0);
    if(!Array.isArray(p.rules??[])) throw new Error("Invalid rules");
    for(const rule of p.rules??[]) {
      validateCondition(rule.conditions);
      if(!Number.isFinite(rule.priority??0)||!Array.isArray(rule.actions)||!rule.actions.length) throw new Error("Invalid rule");
      for(const a of rule.actions) {
        if(!safeKey(a.target)||!["assign","selectFromPool","number"].includes(a.type)) throw new Error("Unsupported action");
        if(a.type==="selectFromPool"&&!byId(config.namePools,a.poolId)) throw new Error("Missing name pool: "+a.poolId);
        if(a.type==="assign"&&!Object.hasOwn(a,"value")) throw new Error("Missing assignment value");
        if(a.type==="number"&&(!Number.isSafeInteger(a.min)||!Number.isSafeInteger(a.max)||a.max<a.min||!Number.isSafeInteger(a.max-a.min+1))) throw new Error("Invalid numerical range");
      }
    }
    if(!Array.isArray(p.fallbackNamePoolIds??[])||(p.fallbackNamePoolIds??[]).some(id=>!byId(config.namePools,id))) throw new Error("Missing fallback pool");
    if(!["allow","scene","world","profile"].includes(p.duplicateMode??"allow")) throw new Error("Invalid duplicate mode");
    ruleOrder(p);
  }
  return true;
}
function ruleOrder(profile) {
  const rules=[...(profile.rules??[])].sort((a,b)=>(b.priority??0)-(a.priority??0));
  const targets=new Set(rules.flatMap(r=>r.actions.map(a=>a.target)));
  const order=orderTargets(targets,t=>rules.filter(r=>r.actions.some(a=>a.target===t)).flatMap(r=>dependencies(r.conditions)));
  return {rules,order};
}
function chooseName(ids,config,attrs,rng) {
  for(const id of ids) {
    const entries=byId(config.namePools,id).entries.filter(e=>eligible(e,attrs)&&((e.weight??1)>0));
    if(entries.length) return weighted(entries,rng).value;
  }
  return undefined;
}
export function generateNPC(config,profileId,{rng=Math.random,locked={},usedNames=[],originalName="NPC",maxAttempts=20}={}) {
  validateConfiguration(config);
  assertPublicJSON(locked);
  safeRecord(locked);
  const p=byId(config.profiles,profileId);
  if(!p||p.enabled===false) throw new Error("Unknown or disabled profile: "+profileId);
  if(!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>100) throw new Error("Invalid attempt limit");
  const {rules,order}=ruleOrder(p), used=new Set(usedNames.map(n=>n.toLowerCase()));
  let result;
  for(let attempt=0;attempt<maxAttempts;attempt++) {
    const fixed={...locked};
    if(p.mode==="demographic-first") for(const [k,entries] of Object.entries(p.distributions??{})) if(!Object.hasOwn(fixed,k)) fixed[k]=weighted(entries,rng).value;
    const images=p.imagePoolIds.flatMap(id=>byId(config.imagePools,id).entries).map(e=>({...e,attributes:resolveMetadata(e,p.defaults,p.metadataDictionary,p.metadataPrecedence)}));
    const candidates=images.filter(e=>compatible(e.attributes,fixed)&&matches(e.conditions,{occupation:p.occupation,...e.attributes,...fixed})&&(e.weight??1)>0);
    if(!candidates.length) {
      if(p.mode==="demographic-first"&&attempt+1<maxAttempts) continue;
      throw new Error("No compatible images");
    }
    const image=weighted(candidates,rng);
    const attrs={occupation:p.occupation,...image.attributes,...fixed};
    const protectedValues={...image.attributes,...fixed};
    const appliedRules=[];
    for(const [k,entries] of Object.entries(p.distributions??{})) if(!Object.hasOwn(attrs,k)) attrs[k]=weighted(entries,rng).value;
    for(const target of order) {
      if(Object.hasOwn(locked,target)) continue;
      for(const rule of rules) {
        const a=rule.actions.find(x=>x.target===target);
        if(!a||!matches(rule.conditions,attrs)) continue;
        let v;
        if(a.type==="assign") v=a.value;
        if(a.type==="selectFromPool") v=chooseName([a.poolId],config,attrs,rng);
        if(a.type==="number") {const draw=rng(); if(!Number.isFinite(draw)||draw<0||draw>=1) throw new Error("RNG must return [0,1)"); v=a.min+Math.floor(draw*(a.max-a.min+1));}
        if(v===undefined) continue;
        if(Object.hasOwn(protectedValues,target)&&!same(v,protectedValues[target])) throw new Error("Rule conflicts with image or locked attribute: "+target);
        attrs[target]=v; appliedRules.push(rule.id); break;
      }
    }
    if(!Object.hasOwn(attrs,"firstName")) {
      const name=chooseName(p.fallbackNamePoolIds??[],config,attrs,rng);
      if(name!==undefined) attrs.firstName=name;
    }
    const template=p.namingTemplate??"{firstName} the {occupation}";
    const name=attrs.firstName===undefined?originalName:template.replace(/\{([A-Za-z][A-Za-z0-9_-]*)\}/g,(_,k)=>Object.hasOwn(attrs,k)?String(attrs[k]):"").trim()||originalName;
    result={profileId,name,image:image.path,portrait:image.portrait??image.path,attributes:attrs,locked:{...locked},appliedRules,schemaVersion:1};
    if((p.duplicateMode??"allow")==="allow"||!used.has(name.toLowerCase())) return result;
  }
  for(let i=2;i<=used.size+2;i++) {
    const name=result.name+" "+i;
    if(!used.has(name.toLowerCase())) return {...result,name};
  }
  throw new Error("Name pool exhausted");
}
