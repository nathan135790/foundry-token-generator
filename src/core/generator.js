import {weighted} from "./weighted-selection.js";
import {assertPublicJSON} from "./json-data.js";
import {matches,dependencies,validateCondition,safeKey} from "./conditions.js";
import {orderTargets} from "./dependency-resolver.js";
import {resolveMetadata} from "../images/metadata.js";
import {expandConfiguration,checkAttributes,validateAttributeValue} from "./configuration.js";

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const compatible=(candidate,fixed)=>Object.entries(candidate).every(([k,v])=>!Object.hasOwn(fixed,k)||same(v,fixed[k]));
const safeRecord=(o={})=>{
  if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).some(k=>!safeKey(k)))throw new Error("Invalid attribute record");
  return o;
};
const byId=(entries,id)=>entries.find(e=>e.id===id);
const eligible=(e,attrs)=>compatible(e.attributes??{},attrs)&&matches(e.conditions,attrs);
const validPath=p=>typeof p==="string"&&p.trim()===p&&p.length>0&&!/[\x00-\x1f]/.test(p)&&(!/^[a-z][a-z0-9+.-]*:/i.test(p)&&!p.startsWith("//")||/^https?:\/\//i.test(p));
const selectors=new Set(["assign","selectFromPool","number"]);
const modifiers=new Set(["filterPool","excludeValues","modifyWeights"]);
function pool(c,id,kind){
  const matches=kind?[byId(c[kind]??[],id)].filter(Boolean):[byId(c.namePools,id),byId(c.valuePools,id)].filter(Boolean);
  if(matches.length!==1)throw new Error("Missing or ambiguous selection pool: "+id);
  return matches[0];
}
function validateAction(c,a){
  if(!safeKey(a?.target)||!selectors.has(a.type)&&!modifiers.has(a.type))throw new Error("Unsupported action");
  if(a.type==="selectFromPool"){
    if(a.poolKind!==undefined&&!["namePools","valuePools"].includes(a.poolKind))throw new Error("Invalid pool kind");
    pool(c,a.poolId,a.poolKind);
  }
  if(a.type==="assign"&&!Object.hasOwn(a,"value"))throw new Error("Missing assignment value");
  if(a.type==="number"&&(!Number.isSafeInteger(a.min)||!Number.isSafeInteger(a.max)||a.max<a.min||!Number.isSafeInteger(a.max-a.min+1)))throw new Error("Invalid numerical range");
  if(a.type==="filterPool"&&!a.filter)throw new Error("Missing pool filter");
  if(a.filter)validateCondition(a.filter);
  if(a.type==="excludeValues"&&!Array.isArray(a.values))throw new Error("Missing exclusion values");
  if(a.type==="modifyWeights"&&(!Number.isFinite(a.multiplier)||a.multiplier<0))throw new Error("Invalid weight multiplier");
}
function validateRule(c,r){
  if(r.conditions)validateCondition(r.conditions);
  if(!Number.isFinite(r.priority??0)||!Array.isArray(r.actions)||!r.actions.length)throw new Error("Invalid rule");
  for(const a of r.actions)validateAction(c,a);
}
function ruleOrder(p,c){
  const rules=[...p.rules].sort((a,b)=>(b.priority??0)-(a.priority??0));
  const targets=new Set([...Object.keys(p.distributions??{}),...rules.flatMap(r=>r.actions.map(a=>a.target)),...p._definitions.map(d=>d.key)]);
  if(p.fallbackNamePoolIds?.length)targets.add("firstName");
  const order=orderTargets(targets,t=>{
    const deps=[];
    for(const r of rules)for(const a of r.actions.filter(a=>a.target===t)){
      deps.push(...dependencies(r.conditions),...dependencies(a.filter).filter(k=>k!=="candidate"));
      if(a.type==="selectFromPool")for(const e of pool(c,a.poolId,a.poolKind).entries)deps.push(...dependencies(e.conditions));
    }
    for(const e of p.distributions[t]??[])deps.push(...dependencies(e.conditions));
    if(t==="firstName")for(const id of p.fallbackNamePoolIds??[])for(const e of pool(c,id,"namePools").entries)deps.push(...dependencies(e.conditions));
    return deps;
  });
  return {rules,order};
}
function validateExpanded(c){
  for(const kind of ["imagePools","namePools","valuePools"])for(const p of c[kind]){
    if(!Array.isArray(p.entries)||!p.entries.length)throw new Error("Empty pool: "+p.id);
    weighted(p.entries,()=>0);
    for(const e of p.entries){
      safeRecord(e.attributes);
      if(e.conditions)validateCondition(e.conditions);
      if(kind==="imagePools"&&(!validPath(e.path)||(e.portrait!==undefined&&!validPath(e.portrait))))throw new Error("Invalid image path");
      if(kind==="namePools"&&(typeof e.value!=="string"||!e.value.trim()))throw new Error("Invalid name entry");
      if(kind==="valuePools"&&!Object.hasOwn(e,"value"))throw new Error("Missing pool value");
    }
  }
  for(const s of c.ruleSets)for(const r of s.rules)validateRule(c,r);
  for(const p of c.profiles){
    if(typeof p.occupation!=="string"||!p.occupation.trim())throw new Error("Missing occupation");
    if(p.namingTemplate!==undefined&&typeof p.namingTemplate!=="string")throw new Error("Invalid naming template");
    if(!["image-first","demographic-first"].includes(p.mode??"image-first"))throw new Error("Invalid generation mode");
    safeRecord(p.defaults);safeRecord(p.distributions);safeRecord(p.metadataDictionary);
    checkAttributes(p,p.defaults);
    for(const values of Object.values(p.metadataDictionary))if(!Array.isArray(values)||values.some(v=>typeof v!=="string"))throw new Error("Invalid metadata dictionary");
    if(!Array.isArray(p.imagePoolIds)||!p.imagePoolIds.length||p.imagePoolIds.some(id=>!byId(c.imagePools,id)))throw new Error("Missing image pool reference: "+p.id);
    for(const [key,entries] of Object.entries(p.distributions)){
      weighted(entries,()=>0);
      const def=p._definitions.find(d=>d.key===key);
      for(const e of entries){
        if(!Object.hasOwn(e,"value"))throw new Error("Missing distribution value");
        if(e.conditions)validateCondition(e.conditions);
        if(def)validateAttributeValue(def,e.value);
      }
    }
    for(const rule of p.rules){
      validateRule(c,rule);
      for(const a of rule.actions){
        const d=p._definitions.find(d=>d.key===a.target);
        if(!d)continue;
        if(a.type==="assign")validateAttributeValue(d,a.value);
        if(a.type==="selectFromPool")for(const e of pool(c,a.poolId,a.poolKind).entries)validateAttributeValue(d,e.value);
        if(a.type==="number"){validateAttributeValue(d,a.min);validateAttributeValue(d,a.max);}
      }
    }
    if(!Array.isArray(p.fallbackNamePoolIds??[])||(p.fallbackNamePoolIds??[]).some(id=>!byId(c.namePools,id)))throw new Error("Missing fallback pool");
    if(!["allow","scene","world","profile"].includes(p.duplicateMode??"allow"))throw new Error("Invalid duplicate mode");
    if(!["suffix","allow","original","error","surname"].includes(p.exhaustionPolicy??"suffix"))throw new Error("Invalid exhaustion policy");
    if(p.exhaustionPolicy==="surname"&&(!Array.isArray(p.surnamePoolIds)||!p.surnamePoolIds.length||p.surnamePoolIds.some(id=>!byId(c.namePools,id))))throw new Error("Missing surname pools");
    if(p.systemIntegration!==undefined){const s=p.systemIntegration;if(!s||typeof s!=="object"||Array.isArray(s)||typeof s.enabled!=="boolean"||s.enabled&&(typeof s.adapter!=="string"||!s.adapter.includes(":"))||s.options!==undefined&&(!s.options||typeof s.options!=="object"||Array.isArray(s.options)))throw new Error("Invalid system integration");}
    if(p.imageRules!==undefined&&!Array.isArray(p.imageRules))throw new Error("Invalid image rules");
    for(const rule of p.imageRules??[]){
      if(rule.conditions)validateCondition(rule.conditions);
      if(!Number.isFinite(rule.priority??0)||!Array.isArray(rule.actions)||!rule.actions.length)throw new Error("Invalid image rule");
      for(const a of rule.actions){
        if(a.type==="selectImagePool"){if(!p.imagePoolIds.includes(a.poolId))throw new Error("Unknown image pool in image rule");}
        else if(modifiers.has(a.type))validateAction(c,{...a,target:"image"});
        else throw new Error("Unsupported image action");
      }
    }
    ruleOrder(p,c);
  }
}
export function validateConfiguration(config){validateExpanded(expandConfiguration(config));return true;}
const candidateContext=(e,attrs)=>({...attrs,...e.attributes,candidate:e.value??e.path});
function modify(entries,actions,attrs){
  let result=entries.map(e=>({...e}));
  for(const a of actions){
    if(a.type==="filterPool")result=result.filter(e=>matches(a.filter,candidateContext(e,attrs)));
    if(a.type==="excludeValues")result=result.filter(e=>!a.values.some(v=>same(v,e.value??e.path)));
    if(a.type==="modifyWeights")result=result.map(e=>!a.filter||matches(a.filter,candidateContext(e,attrs))?{...e,weight:(e.weight??1)*a.multiplier}:e);
  }
  return result.filter(e=>(e.weight??1)>0);
}
function select(entries,attrs,rng,actions=[]){
  const candidates=modify(entries.filter(e=>eligible(e,attrs)),actions,attrs);
  return candidates.length?weighted(candidates,rng).value:undefined;
}
function chooseName(ids,c,attrs,rng,actions=[]){
  for(const id of ids){const v=select(pool(c,id,"namePools").entries,attrs,rng,actions);if(v!==undefined)return v;}
}
function drawInt(a,rng){
  const draw=rng();
  if(!Number.isFinite(draw)||draw<0||draw>=1)throw new Error("RNG must return [0,1)");
  return a.min+Math.floor(draw*(a.max-a.min+1));
}
function applicable(rules,target,attrs){
  return rules.filter(r=>matches(r.conditions,attrs)).flatMap(r=>r.actions.filter(a=>a.target===target).map(a=>({a,r})));
}
function imageCandidates(p,c,fixed){
  const active=[...(p.imageRules??[])].sort((a,b)=>(b.priority??0)-(a.priority??0)).filter(r=>matches(r.conditions,{occupation:p.occupation,...fixed})).flatMap(r=>r.actions);
  const selected=active.find(a=>a.type==="selectImagePool");
  const ids=selected?[selected.poolId]:p.imagePoolIds;
  const images=ids.flatMap(id=>byId(c.imagePools,id).entries).map(e=>({...e,attributes:resolveMetadata(e,p.defaults,p.metadataDictionary,p.metadataPrecedence)}));
  return modify(images.filter(e=>compatible(e.attributes,fixed)&&matches(e.conditions,{occupation:p.occupation,...e.attributes,...fixed})),active,{occupation:p.occupation,...fixed});
}
export function generateNPC(config,profileId,{rng=Math.random,locked={},usedNames=[],originalName="NPC",maxAttempts=20}={}){
  const c=expandConfiguration(config);validateExpanded(c);
  assertPublicJSON(locked);safeRecord(locked);
  const p=byId(c.profiles,profileId);
  if(!p||p.enabled===false)throw new Error("Unknown or disabled profile: "+profileId);
  checkAttributes(p,locked);
  if(!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>100)throw new Error("Invalid attempt limit");
  const {rules,order}=ruleOrder(p,c),used=new Set(usedNames.map(n=>n.toLowerCase()));
  let result;
  for(let attempt=0;attempt<maxAttempts;attempt++){
    const fixed={...locked};
    if(p.mode==="demographic-first")for(const k of order){
      if(Object.hasOwn(fixed,k)||!p.distributions[k])continue;
      const a=applicable(rules,k,{occupation:p.occupation,...fixed}).filter(({a})=>modifiers.has(a.type)).map(({a})=>a);
      const v=select(p.distributions[k],{occupation:p.occupation,...fixed},rng,a);
      if(v!==undefined)fixed[k]=v;
    }
    const candidates=imageCandidates(p,c,fixed);
    if(!candidates.length){
      if(p.mode==="demographic-first"&&attempt+1<maxAttempts)continue;
      throw new Error("No compatible images");
    }
    const image=weighted(candidates,rng);
    const attrs={occupation:p.occupation,...image.attributes,...fixed};
    const protectedValues={...image.attributes,...fixed};
    const appliedRules=[];
    for(const target of order){
      if(Object.hasOwn(locked,target))continue;
      const actions=applicable(rules,target,attrs);
      const mods=actions.filter(({a})=>modifiers.has(a.type));
      let chosen=false;
      for(const {a,r} of actions){
        if(!selectors.has(a.type))continue;
        let v;
        if(a.type==="assign")v=a.value;
        if(a.type==="selectFromPool")v=select(pool(c,a.poolId,a.poolKind).entries,attrs,rng,mods.map(({a})=>a));
        if(a.type==="number")v=drawInt(a,rng);
        if(v===undefined){
          if(r.required===true)throw new Error("Required rule has no eligible value: "+(r.id??target));
          continue;
        }
        if(Object.hasOwn(protectedValues,target)&&!same(v,protectedValues[target]))throw new Error("Rule conflicts with image or locked attribute: "+target);
        attrs[target]=v;appliedRules.push(r.id??target,...mods.map(({r})=>r.id??target));chosen=true;break;
      }
      if(!chosen&&!Object.hasOwn(attrs,target)&&p.distributions[target]){
        const v=select(p.distributions[target],attrs,rng,mods.map(({a})=>a));
        if(v!==undefined){attrs[target]=v;appliedRules.push(...mods.map(({r})=>r.id??target));}
      }
      if(target==="firstName"&&!Object.hasOwn(attrs,target)){
        const v=chooseName(p.fallbackNamePoolIds??[],c,attrs,rng,mods.map(({a})=>a));
        if(v!==undefined)attrs[target]=v;
      }
      const definition=p._definitions.find(d=>d.key===target);
      if(!Object.hasOwn(attrs,target)&&definition&&Object.hasOwn(definition,"default"))attrs[target]=structuredClone(definition.default);
    }
    for(const d of p._definitions)if(!Object.hasOwn(attrs,d.key)&&Object.hasOwn(d,"default"))attrs[d.key]=structuredClone(d.default);
    checkAttributes(p,attrs,{required:true});
    assertPublicJSON(attrs);
    const template=p.namingTemplate??"{firstName} the {occupation}";
    const name=attrs.firstName===undefined?originalName:template.replace(/\{([A-Za-z][A-Za-z0-9_-]*)\}/g,(_,k)=>Object.hasOwn(attrs,k)?String(attrs[k]):"").trim()||originalName;
    result={profileId,name,image:image.path,portrait:image.portrait??image.path,attributes:attrs,locked:{...locked},appliedRules:[...new Set(appliedRules)],schemaVersion:1};
    if((p.duplicateMode??"allow")==="allow"||!used.has(name.toLowerCase()))return result;
  }
  const policy=p.exhaustionPolicy??"suffix";
  if(policy==="allow")return result;
  if(policy==="original")return {...result,name:originalName};
  if(policy==="surname"){
    const surname=chooseName(p.surnamePoolIds,c,result.attributes,rng);
    if(surname!==undefined&&!used.has((result.name+" "+surname).toLowerCase()))return {...result,name:result.name+" "+surname,attributes:{...result.attributes,surname}};
  }
  if(policy==="suffix"||policy==="surname")for(let i=2;i<=used.size+2;i++){
    const name=result.name+" "+i;if(!used.has(name.toLowerCase()))return {...result,name};
  }
  throw new Error("Name pool exhausted");
}
