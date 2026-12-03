import {generateNPC,validateConfiguration} from "./core/generator.js";
import {discoverImages,clearImageCache} from "./images/discovery.js";
import {createPermanentActor} from "./foundry/permanent-npc.js";
import {mergeBundles,exportSubset} from "./import-export/bundle.js";
import {emptyConfiguration,normalizeBundle,resolvedProfile} from "./core/configuration.js";
import {createRegistry,overlayBundles} from "./api/registry.js";
import {createSystemRegistry,assignSystemPaths} from "./systems/registry.js";
import {dnd5eAdapter} from "./systems/dnd5e/adapter.js";
import {finishInventory} from "./foundry/system-integration.js";
export const ID="foundry-token-generator";
const empty=emptyConfiguration;
const clone=o=>structuredClone(o);
const requireGM=()=>{if(!game.user?.isGM) throw new Error("GM permission required");};
const registry=createRegistry();
const systems=createSystemRegistry();
const pendingAutomaticInventory=new Set();
systems.register(dnd5eAdapter);
function systemPlan(profile,result,actor,system,rng,warn){
  try{return systems.prepare(profile,result,actor,system,rng);}
  catch(error){warn(error);return {patch:{},record:{id:profile.systemIntegration?.adapter??"unknown",status:"skipped"}};}
}
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
function config() {
  return overlayBundles(registry.snapshot(),game.settings.get(ID,"configuration")??empty());
}
function registerBundle(bundle){return registry.register(bundle);}
async function saveConfiguration(next){
  requireGM();
  const normalized=normalizeBundle(next);
  validateConfiguration(overlayBundles(registry.snapshot(),normalized));
  await game.settings.set(ID,"configuration",normalized);
}
function profileBundle(c,id){return exportSubset(c,{profiles:[id]});}
export function collectUsedNames(profile,scene,scenes,actors) {
  const mode=profile.duplicateMode??"allow";
  if(mode==="allow") return [];
  const tokens=(mode==="scene"?[scene].filter(Boolean):Array.from(scenes)).flatMap(s=>Array.from(s.tokens??[]));
  const relevant=d=>mode!=="profile"||d.getFlag(ID,"generated")?.profileId===profile.id;
  return [...tokens.filter(relevant).map(t=>t.name),...(mode==="scene"?[]:Array.from(actors).filter(relevant).map(a=>a.name))].filter(n=>typeof n==="string");
}
export function buildTokenPatch(result,uuid,timestamp,plan=null){
  const record={...clone(result),id:uuid,timestamp,complete:true,permanent:false};
  if(plan)record.adapter=clone(plan.record);
  const patch={name:result.name,"texture.src":result.image,"delta.name":result.name,"delta.img":result.portrait,["flags."+ID+".generated"]:record};
  for(const [key,v] of Object.entries(plan?.patch??{}))patch["delta.system."+key]=v;
  return patch;
}
export function handlePreCreate(token,data,options,userId,env) {
  if(!env.isGM||env.userId!==userId||!env.enabled) return;
  try {
    if(token.actorLink||data.actorLink||token.getFlag(ID,"generated")) return;
    const actor=token.baseActor;
    if(!actor||actor.getFlag(ID,"generated")?.permanent) return;
    const assignment=actor.getFlag(ID,"assignment");
    if(!assignment?.enabled) return;
    const c=profileBundle(env.configuration,assignment.profileId);
    const profile=resolvedProfile(c,assignment.profileId);
    if(profile.enabled===false||profile.automatic!==true)return;
    const result=generateNPC(c,profile.id,{originalName:actor.name,usedNames:collectUsedNames(profile,token.parent,env.scenes,env.actors),rng:env.rng});
    const plan=systemPlan(profile,result,actor,env.system,env.rng,env.warn);
    const uuid=env.uuid();
    token.updateSource(buildTokenPatch(result,uuid,env.timestamp(),plan));
    if(plan?.record.status==="pending")env.onPendingInventory?.(uuid);
  } catch(error) {env.warn(error);}
}
async function placeNPC(actor,profileId,{scene=canvas.scene,x=0,y=0,locked={}}={}) {
  requireGM();
  if(!actor||actor.isToken||!game.actors.has(actor.id)||!scene) throw new Error("A world actor and scene are required");
  if(!Number.isFinite(x)||!Number.isFinite(y)) throw new Error("Invalid token coordinates");
  const c=profileBundle(config(),profileId),p=resolvedProfile(c,profileId);
  const result=generateNPC(c,profileId,{locked,originalName:actor.name,usedNames:collectUsedNames(p,scene,game.scenes,game.actors)});
  const data=actor.prototypeToken.toObject();
  delete data._id; delete data.delta;
  Object.assign(data,{actorId:actor.id,actorLink:false,x,y,name:result.name});
  data.texture={...data.texture,src:result.image};
  const plan=systemPlan(p,result,actor,game.system,Math.random,error=>{console.warn(ID,error);ui.notifications.warn("NPC system integration skipped: "+error.message);});
  data.delta={name:result.name,img:result.portrait};
  if(plan&&Object.keys(plan.patch).length)data.delta.system=assignSystemPaths({},plan.patch);
  data.flags={...data.flags,[ID]:{generated:buildTokenPatch(result,foundry.utils.randomID(),new Date().toISOString(),plan)["flags."+ID+".generated"]}};
  const [token]=await scene.createEmbeddedDocuments("Token",[data]);
  if(token)await finishInventory(token,{id:ID,resolveItem:uuid=>fromUuid(uuid),warn:error=>console.warn(ID,error)});
  return token;
}
async function makePermanentNPC(token,options={}) {
  requireGM();
  return createPermanentActor(token,options,{id:ID,createActor:data=>CONFIG.Actor.documentClass.create(data)});
}
async function assignProfileToActor(actor,profileId,enabled=true) {
  requireGM();
  if(!actor||actor.isToken||!game.actors.has(actor.id)) throw new Error("Select a world actor");
  if(!config().profiles.some(p=>p.id===profileId)) throw new Error("Unknown profile");
  return actor.setFlag(ID,"assignment",{profileId,enabled:Boolean(enabled)});
}
async function editConfiguration() {
  requireGM();
  const value=JSON.stringify(game.settings.get(ID,"configuration"),null,2);
  const edited=await foundry.applications.api.DialogV2.prompt({
    window:{title:"Token Generator — configuration"},
    content:'<p>Public configuration only. Do not enter GM secrets. Saving replaces the world bundle; external registrations remain.</p><textarea name="configuration" rows="18" style="width:100%">'+escapeHTML(value)+'</textarea>',
    ok:{label:"Validate and save",callback:(_event,button)=>button.form.elements.configuration.value},rejectClose:false
  });
  if(typeof edited==="string") await saveConfiguration(JSON.parse(edited));
}
async function assignDialog() {
  requireGM();
  const actors=Array.from(game.actors), profiles=config().profiles;
  const options=items=>items.map(x=>'<option value="'+escapeHTML(x.id)+'">'+escapeHTML(x.name??x.occupation??x.id)+'</option>').join("");
  const selection=await foundry.applications.api.DialogV2.prompt({
    window:{title:"Assign generation profile"},
    content:'<label>Actor <select name="actor">'+options(actors)+'</select></label><label>Profile <select name="profile">'+options(profiles)+'</select></label><p>Use an unlinked prototype token for automatic generation.</p>',
    ok:{label:"Assign",callback:(_e,b)=>({actor:b.form.elements.actor.value,profile:b.form.elements.profile.value})},rejectClose:false
  });
  if(selection) await assignProfileToActor(game.actors.get(selection.actor),selection.profile);
}
async function previewDialog() {
  requireGM();
  const profiles=config().profiles;
  const options=profiles.map(p=>'<option value="'+escapeHTML(p.id)+'">'+escapeHTML(p.occupation)+'</option>').join("");
  const selection=await foundry.applications.api.DialogV2.prompt({
    window:{title:"Generate NPC preview"},
    content:'<label>Profile <select name="profile">'+options+'</select></label><label>Locked attributes / filters (JSON)<textarea name="locks" rows="4">{}</textarea></label>',
    ok:{label:"Generate",callback:(_e,b)=>({profile:b.form.elements.profile.value,locked:JSON.parse(b.form.elements.locks.value)})},rejectClose:false
  });
  if(!selection) return;
  const result=generateNPC(profileBundle(config(),selection.profile),selection.profile,{locked:selection.locked});
  await foundry.applications.api.DialogV2.prompt({window:{title:result.name},content:'<pre style="white-space:pre-wrap">'+escapeHTML(JSON.stringify(result,null,2))+'</pre>',ok:{label:"Close"},rejectClose:false});
}
async function browseDialog() {
  requireGM();
  const request=await foundry.applications.api.DialogV2.prompt({
    window:{title:"Discover images"},
    content:'<label>File source <input name="source" value="data"></label><label>Folder or wildcard path <input name="path"></label><label>Pool ID <input name="pool"></label><label><input type="checkbox" name="wildcard"> Wildcard</label><label><input type="checkbox" name="refresh"> Refresh cache</label>',
    ok:{label:"Discover",callback:(_e,b)=>({source:b.form.elements.source.value,path:b.form.elements.path.value,pool:b.form.elements.pool.value,wildcard:b.form.elements.wildcard.checked,refresh:b.form.elements.refresh.checked})},rejectClose:false
  });
  if(!request) return;
  const paths=await discoverImages(foundry.applications.apps.FilePicker,request);
  const next=clone(game.settings.get(ID,"configuration"));
  let pool=next.imagePools.find(p=>p.id===request.pool);
  if(!pool) {pool={id:request.pool,entries:[]};next.imagePools.push(pool);}
  const seen=new Set(pool.entries.map(e=>e.path));
  const additions=paths.filter(p=>!seen.has(p));
  if(!additions.length){ui.notifications.info("No new images found");return;}
  const confirmed=await foundry.applications.api.DialogV2.confirm({
    window:{title:"Add "+additions.length+" images"},
    content:'<pre style="white-space:pre-wrap">'+escapeHTML(additions.slice(0,30).join("\n"))+'</pre><p>Existing entries and metadata will be preserved.</p>',rejectClose:false
  });
  if(confirmed){pool.entries.push(...additions.map(path=>({path,weight:1})));await saveConfiguration(next);}
}
async function importDialog() {
  requireGM();
  const request=await foundry.applications.api.DialogV2.prompt({
    window:{title:"Import configuration bundle"},
    content:'<label>Conflict handling <select name="policy"><option value="skip">Skip</option><option value="replace">Replace</option><option value="rename">Rename incoming IDs</option></select></label><textarea name="bundle" rows="12" placeholder="Paste JSON bundle"></textarea>',
    ok:{label:"Preview changes",callback:(_e,b)=>({policy:b.form.elements.policy.value,bundle:JSON.parse(b.form.elements.bundle.value)})},rejectClose:false
  });
  if(!request) return;
  const before=game.settings.get(ID,"configuration");
  const merged=mergeBundles(before,request.bundle,{policy:request.policy});
  const confirmed=await foundry.applications.api.DialogV2.confirm({window:{title:"Apply import?"},content:'<pre style="white-space:pre-wrap">'+escapeHTML(JSON.stringify(merged.changes,null,2))+'</pre>',rejectClose:false});
  if(confirmed){
    if(JSON.stringify(before)!==JSON.stringify(game.settings.get(ID,"configuration"))) throw new Error("Configuration changed; repeat import");
    await saveConfiguration(merged.configuration);
  }
}
async function exportDialog() {
  requireGM();
  const json=JSON.stringify(game.settings.get(ID,"configuration"),null,2);
  await foundry.applications.api.DialogV2.prompt({window:{title:"Export world configuration"},content:'<p>Copy the JSON. Image assets must be transferred separately.</p><textarea readonly rows="18">'+escapeHTML(json)+'</textarea>',ok:{label:"Close"},rejectClose:false});
}
async function dashboard() {
  requireGM();
  const action=await foundry.applications.api.DialogV2.prompt({
    window:{title:"Foundry Token Generator — development dashboard"},
    content:'<select name="action"><option value="edit">Edit / import JSON configuration</option><option value="assign">Assign profile to actor</option><option value="preview">Preview NPC</option><option value="browse">Discover images into a pool</option><option value="import">Import bundle with conflict preview</option><option value="export">Export world bundle</option></select>',
    ok:{label:"Open",callback:(_e,b)=>b.form.elements.action.value},rejectClose:false
  });
  try {
    if(action==="edit") await editConfiguration();
    if(action==="assign") await assignDialog();
    if(action==="preview") await previewDialog();
    if(action==="browse") await browseDialog();
    if(action==="import") await importDialog();
    if(action==="export") await exportDialog();
  } catch(error){ui.notifications.error(error.message);}
}
export function installFoundryBridge() {
  Hooks.once("init",()=>{
    game.settings.register(ID,"enabled",{name:"Automatic NPC generation",hint:"Only explicitly assigned, unlinked actors placed by a GM.",scope:"world",config:true,type:Boolean,default:false});
    game.settings.register(ID,"configuration",{scope:"world",config:false,type:Object,default:empty()});
    class DashboardMenu extends foundry.applications.api.ApplicationV2 {
      static DEFAULT_OPTIONS={window:{title:"Foundry Token Generator"},position:{width:480}};
      async _renderHTML() {
        const section=document.createElement("section"), button=document.createElement("button");
        button.type="button";button.textContent="Open Token Generator dashboard";
        button.addEventListener("click",()=>dashboard().catch(e=>ui.notifications.error(e.message)));
        section.append(button);return section;
      }
      _replaceHTML(result,content){content.replaceChildren(result);}
    }
    game.settings.registerMenu(ID,"dashboard",{name:"Foundry Token Generator",label:"Open dashboard",hint:"Configure profiles, import images and preview NPCs",icon:"fas fa-users",type:DashboardMenu,restricted:true});
    const api=Object.freeze({
      version:"0.2.0",apiVersion:"1.1.0",
      registerBundle,
      registerProfile:profile=>registerBundle({schemaVersion:1,profiles:[profile]}),
      registerImagePool:pool=>registerBundle({schemaVersion:1,imagePools:[pool]}),
      registerNamePool:pool=>registerBundle({schemaVersion:1,namePools:[pool]}),
      registerValuePool:pool=>registerBundle({schemaVersion:1,valuePools:[pool]}),
      registerAttributeDefinition:definition=>registerBundle({schemaVersion:1,attributeDefinitions:[definition]}),
      registerRules:ruleSet=>registerBundle({schemaVersion:1,ruleSets:[ruleSet]}),
      registerSystemAdapter:adapter=>systems.register(adapter),
      getRegisteredSystemAdapters:()=>systems.list(),
      previewSystemIntegration:(actor,profileId,result)=>{requireGM();return systems.prepare(resolvedProfile(profileBundle(config(),profileId),profileId),result,actor,game.system);},
      validateConfiguration,mergeBundles,exportSubset,
      getEffectiveConfiguration:()=>{requireGM();return config();},
      getResolvedProfile:id=>{requireGM();return resolvedProfile(profileBundle(config(),id),id);},
      getRegisteredProfiles:()=>clone(config().profiles),
      getConfiguration:()=>{requireGM();return clone(game.settings.get(ID,"configuration"));},
      saveConfiguration,
      generateNPC:(profileId,options)=>{requireGM();return generateNPC(profileBundle(config(),profileId),profileId,options);},
      assignProfileToActor,
      placeNPC,makePermanentNPC,
      discoverImages:options=>{requireGM();return discoverImages(foundry.applications.apps.FilePicker,options);},
      refreshImageCache:()=>{requireGM();clearImageCache();},
      openDashboard:dashboard
    });
    game.modules.get(ID).api=api;
  });
  Hooks.once("ready",()=>{
    Hooks.callAll(ID+".ready",game.modules.get(ID).api);
    if(game.user.isGM) console.info(ID,"Development dashboard: game.modules.get('"+ID+"').api.openDashboard()");
  });
  Hooks.on("createToken",(token,options,userId)=>{
    if(!game.user.isGM||game.user.id!==userId)return;
    const uuid=token.getFlag(ID,"generated")?.id;
    if(!pendingAutomaticInventory.delete(uuid))return;
    finishInventory(token,{id:ID,resolveItem:uuid=>fromUuid(uuid),warn:error=>console.warn(ID,error)}).catch(error=>console.warn(ID,error));
  });
  Hooks.on("preCreateToken",(token,data,options,userId)=>{
    try {
      handlePreCreate(token,data,options,userId,{isGM:game.user.isGM,userId:game.user.id,enabled:game.settings.get(ID,"enabled"),configuration:config(),scenes:game.scenes,actors:game.actors,system:game.system,onPendingInventory:id=>{if(pendingAutomaticInventory.size>=1000)pendingAutomaticInventory.delete(pendingAutomaticInventory.values().next().value);pendingAutomaticInventory.add(id);},uuid:()=>foundry.utils.randomID(),timestamp:()=>new Date().toISOString(),warn:error=>console.warn(ID,error)});
    } catch(error){console.warn(ID,error);}
  });
}
if(typeof Hooks!=="undefined") installFoundryBridge();
