import {generateNPC,validateConfiguration} from "./core/generator.js";
export const ID="foundry-token-generator";
const empty=()=>({schemaVersion:1,profiles:[],imagePools:[],namePools:[]});
const clone=o=>structuredClone(o);
const requireGM=()=>{if(!game.user?.isGM) throw new Error("GM permission required");};
const registered=empty();
const kinds=["profiles","imagePools","namePools"];
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
function config() {
  const world=game.settings.get(ID,"configuration")??empty(), result=empty();
  for(const kind of kinds) result[kind]=[...new Map([...registered[kind],...world[kind]].map(x=>[x.id,x])).values()];
  return result;
}
function registerBundle(bundle) {
  if(bundle?.schemaVersion!==1) throw new Error("Unsupported bundle version");
  const staged=clone(registered);
  for(const kind of kinds) {
    for(const item of bundle[kind]??[]) {
      if(typeof item.id!=="string"||!item.id.includes(":")) throw new Error("External registrations require namespaced IDs");
      if(staged[kind].some(x=>x.id===item.id)) throw new Error("Registration conflict: "+item.id);
      staged[kind].push(clone(item));
    }
  }
  validateConfiguration(staged);
  for(const kind of kinds) registered[kind]=staged[kind];
}
async function saveConfiguration(next) {
  requireGM();
  const merged=empty();
  for(const kind of kinds) {
    if(!Array.isArray(next[kind])) throw new Error("Missing "+kind);
    if(new Set(next[kind].map(x=>x.id)).size!==next[kind].length) throw new Error("Duplicate IDs in "+kind);
    merged[kind]=[...new Map([...registered[kind],...next[kind]].map(x=>[x.id,x])).values()];
  }
  if(next.schemaVersion!==1) throw new Error("Unsupported schema version");
  validateConfiguration(merged);
  await game.settings.set(ID,"configuration",clone(next));
}
export function collectUsedNames(profile,scene,scenes,actors) {
  const mode=profile.duplicateMode??"allow";
  if(mode==="allow") return [];
  const tokens=(mode==="scene"?[scene].filter(Boolean):Array.from(scenes)).flatMap(s=>Array.from(s.tokens??[]));
  const relevant=d=>mode!=="profile"||d.getFlag(ID,"generated")?.profileId===profile.id;
  return [...tokens.filter(relevant).map(t=>t.name),...(mode==="scene"?[]:Array.from(actors).filter(relevant).map(a=>a.name))].filter(n=>typeof n==="string");
}
export function buildTokenPatch(result,uuid,timestamp) {
  const record={...clone(result),id:uuid,timestamp,complete:true,permanent:false};
  return {name:result.name,"texture.src":result.image,"delta.name":result.name,"delta.img":result.portrait,["flags."+ID+".generated"]:record};
}
export function handlePreCreate(token,data,options,userId,env) {
  if(!env.isGM||env.userId!==userId||!env.enabled) return;
  try {
    if(token.actorLink||data.actorLink||token.getFlag(ID,"generated")) return;
    const actor=token.baseActor;
    if(!actor||actor.getFlag(ID,"generated")?.permanent) return;
    const assignment=actor.getFlag(ID,"assignment");
    if(!assignment?.enabled) return;
    const profile=env.configuration.profiles.find(p=>p.id===assignment.profileId);
    if(!profile||profile.enabled===false||profile.automatic!==true) return;
    const result=generateNPC(env.configuration,profile.id,{originalName:actor.name,usedNames:collectUsedNames(profile,token.parent,env.scenes,env.actors),rng:env.rng});
    token.updateSource(buildTokenPatch(result,env.uuid(),env.timestamp()));
  } catch(error) {env.warn(error);}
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
  const result=generateNPC(config(),selection.profile,{locked:selection.locked});
  await foundry.applications.api.DialogV2.prompt({window:{title:result.name},content:'<pre style="white-space:pre-wrap">'+escapeHTML(JSON.stringify(result,null,2))+'</pre>',ok:{label:"Close"},rejectClose:false});
}
async function dashboard() {
  requireGM();
  const action=await foundry.applications.api.DialogV2.prompt({
    window:{title:"Foundry Token Generator — development dashboard"},
    content:'<select name="action"><option value="edit">Edit / import JSON configuration</option><option value="assign">Assign profile to actor</option><option value="preview">Preview NPC</option></select>',
    ok:{label:"Open",callback:(_e,b)=>b.form.elements.action.value},rejectClose:false
  });
  try {
    if(action==="edit") await editConfiguration();
    if(action==="assign") await assignDialog();
    if(action==="preview") await previewDialog();
  } catch(error){ui.notifications.error(error.message);}
}
export function installFoundryBridge() {
  Hooks.once("init",()=>{
    game.settings.register(ID,"enabled",{name:"Automatic NPC generation",hint:"Only explicitly assigned, unlinked actors placed by a GM.",scope:"world",config:true,type:Boolean,default:false});
    game.settings.register(ID,"configuration",{scope:"world",config:false,type:Object,default:empty()});
    const api=Object.freeze({
      version:"0.1.0",
      registerBundle,
      validateConfiguration,
      getRegisteredProfiles:()=>clone(config().profiles),
      getConfiguration:()=>{requireGM();return clone(game.settings.get(ID,"configuration"));},
      saveConfiguration,
      generateNPC:(profileId,options)=>{requireGM();return generateNPC(config(),profileId,options);},
      assignProfileToActor,
      openDashboard:dashboard
    });
    game.modules.get(ID).api=api;
  });
  Hooks.once("ready",()=>{
    Hooks.callAll(ID+".ready",game.modules.get(ID).api);
    if(game.user.isGM) console.info(ID,"Development dashboard: game.modules.get('"+ID+"').api.openDashboard()");
  });
  Hooks.on("preCreateToken",(token,data,options,userId)=>{
    try {
      handlePreCreate(token,data,options,userId,{isGM:game.user.isGM,userId:game.user.id,enabled:game.settings.get(ID,"enabled"),configuration:config(),scenes:game.scenes,actors:game.actors,uuid:()=>foundry.utils.randomID(),timestamp:()=>new Date().toISOString(),warn:error=>console.warn(ID,error)});
    } catch(error){console.warn(ID,error);}
  });
}
if(typeof Hooks!=="undefined") installFoundryBridge();
