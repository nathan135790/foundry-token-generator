const versions=new Set(["5.3.3","6.1.2"]);
const abilities=new Set(["str","dex","con","int","wis","cha"]);
const coins=new Set(["pp","gp","ep","sp","cp"]);
const skills=new Set(["acr","ani","arc","ath","dec","his","ins","itm","inv","med","nat","prc","prf","per","rel","slt","ste","sur"]);
const own=(o,k)=>Object.hasOwn(o,k);
const text=(value,label)=>{if(typeof value!=="string"||value.length>20000)throw new Error("Invalid "+label);return value;};
const escape=s=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
function keys(o,allowed,label){
  if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw new Error("Invalid "+label);
}
function value(spec,attrs,base,rng,label,{min=0,max=1000000,integer=true}={}){
  let n=spec;
  if(spec&&typeof spec==="object"){
    const modes=["attribute","delta","min"].filter(k=>own(spec,k));
    if(modes.length!==1)throw new Error("Invalid numeric specification for "+label);
    if(modes[0]==="attribute"){keys(spec,["attribute"],label);n=attrs[spec.attribute];}
    else if(modes[0]==="delta"){keys(spec,["delta"],label);if(!Number.isFinite(base)||!Number.isFinite(spec.delta))throw new Error("Invalid delta for "+label);n=base+spec.delta;}
    else{
      keys(spec,["min","max"],label);
      if(!Number.isSafeInteger(spec.min)||!Number.isSafeInteger(spec.max)||spec.max<spec.min||spec.min<min||spec.max>max)throw new Error("Invalid range for "+label);
      const draw=rng();if(!Number.isFinite(draw)||draw<0||draw>=1)throw new Error("Invalid RNG");
      n=spec.min+Math.floor(draw*(spec.max-spec.min+1));
    }
  }
  if(typeof n!=="number"||!Number.isFinite(n)||n<min||n>max||integer&&!Number.isSafeInteger(n))throw new Error("Invalid "+label);
  return n;
}
function attributeOrText(spec,attrs,label){
  if(spec&&typeof spec==="object"){keys(spec,["attribute"],label);return text(attrs[spec.attribute],label);}
  return text(spec,label);
}
function ensureField(source,path){
  let o=source;
  for(const k of path.split(".")){if(!o||!own(o,k))throw new Error("NPC source does not expose "+path);o=o[k];}
}
function prepare({options,attributes,source,preparedAC,actorType,version,rng}){
  if(actorType!=="npc")throw new Error("D&D 5e system changes require an NPC actor");
  keys(options,["hp","abilities","ac","skills","currency","languages","biography","personality","ideal","bond","flaw","alignment","cr","items","rankModifiers"],"D&D 5e options");
  const patch={},set=(path,v)=>{ensureField(source,path);patch[path]=v;};
  if(options.rankModifiers!==undefined&&!Array.isArray(options.rankModifiers))throw new Error("Invalid rank modifiers");
  const rank=options.rankModifiers?.find(r=>r?.rank===attributes.rank);
  for(const k of ["abilities","skills","currency"])if(options[k]!==undefined&&(!options[k]||typeof options[k]!=="object"||Array.isArray(options[k])))throw new Error("Invalid "+k);
  for(const rule of options.rankModifiers??[]){
    keys(rule,["rank","hpDelta","acDelta","abilityDeltas"],"rank modifier");
    if(typeof rule.rank!=="string")throw new Error("Rank modifier needs a rank");
    if(rule.hpDelta!==undefined&&!Number.isSafeInteger(rule.hpDelta)||rule.acDelta!==undefined&&!Number.isSafeInteger(rule.acDelta))throw new Error("Invalid rank modifier");
    if(rule.abilityDeltas!==undefined)for(const [k,v] of Object.entries(rule.abilityDeltas))if(!abilities.has(k)||!Number.isSafeInteger(v))throw new Error("Invalid rank ability modifier");
  }
  if(options.hp!==undefined||rank?.hpDelta!==undefined){
    const hp=source.attributes?.hp;
    const max=value(options.hp??hp?.max,attributes,hp?.max,rng,"HP",{min:1})+(rank?.hpDelta??0);
    if(!Number.isSafeInteger(max)||max<1||max>1000000)throw new Error("Invalid rank-adjusted HP");
    set("attributes.hp.max",max);set("attributes.hp.value",max);
  }
  if(options.ac!==undefined||rank?.acDelta!==undefined){
    const base=preparedAC??source.attributes?.ac?.override??source.attributes?.ac?.flat;
    const ac=value(options.ac??base,attributes,base,rng,"AC",{max:100})+(rank?.acDelta??0);
    if(!Number.isSafeInteger(ac)||ac<0||ac>100)throw new Error("Invalid rank-adjusted AC");
    if(version==="5.3.3"){set("attributes.ac.calc","flat");set("attributes.ac.flat",ac);}
    else set("attributes.ac.override",ac);
  }
  for(const k of new Set([...Object.keys(options.abilities??{}),...Object.keys(rank?.abilityDeltas??{})])){
    if(!abilities.has(k))throw new Error("Unknown ability "+k);
    const base=source.abilities?.[k]?.value;
    const n=value(options.abilities?.[k]??base,attributes,base,rng,"ability "+k,{min:1,max:30})+(rank?.abilityDeltas?.[k]??0);
    if(!Number.isSafeInteger(n)||n<1||n>30)throw new Error("Invalid rank-adjusted ability "+k);
    set("abilities."+k+".value",n);
  }
  for(const [k,spec] of Object.entries(options.skills??{})){
    if(!skills.has(k))throw new Error("Unknown skill "+k);
    const n=value(spec,attributes,source.skills?.[k]?.value,rng,"skill "+k,{max:2,integer:false});
    if(![0,0.5,1,1.5,2].includes(n))throw new Error("Invalid skill proficiency");
    set("skills."+k+".value",n);
  }
  for(const [k,spec] of Object.entries(options.currency??{})){
    if(!coins.has(k))throw new Error("Unknown currency "+k);
    set("currency."+k,value(spec,attributes,source.currency?.[k],rng,"currency "+k));
  }
  if(options.cr!==undefined)set("details.cr",value(options.cr,attributes,source.details?.cr,rng,"CR",{max:30,integer:false}));
  if(options.languages!==undefined){
    const lang=options.languages;
    keys(lang,["keys","custom","attribute"],"languages");
    const list=lang.attribute!==undefined?attributes[lang.attribute]:lang.keys;
    if(list!==undefined){
      if(!Array.isArray(list)||list.some(v=>typeof v!=="string"||!v.trim()||v.length>100))throw new Error("Invalid language list");
      set("traits.languages.value",[...new Set(list)]);
    }
    if(lang.custom!==undefined)set("traits.languages.custom",attributeOrText(lang.custom,attributes,"custom languages"));
  }
  for(const k of ["ideal","bond","flaw","alignment"])if(options[k]!==undefined)set("details."+k,attributeOrText(options[k],attributes,k));
  if(options.biography!==undefined||options.personality!==undefined){
    const paragraphs=[];
    if(options.biography!==undefined)paragraphs.push(attributeOrText(options.biography,attributes,"biography"));
    if(options.personality!==undefined)paragraphs.push("Personality: "+attributeOrText(options.personality,attributes,"personality"));
    set("details.biography.public",paragraphs.map(p=>"<p>"+escape(p)+"</p>").join(""));
  }
  let itemUuids=[];
  if(options.items!==undefined){
    itemUuids=Array.isArray(options.items)?options.items:attributes[options.items.attribute];
    if(!Array.isArray(itemUuids))throw new Error("Inventory must be an array of Item UUIDs");
  }
  return {patch,itemUuids};
}
export const dnd5eAdapter=Object.freeze({id:"foundry-token-generator:dnd5e",systemId:"dnd5e",supports:version=>versions.has(version),prepare});
