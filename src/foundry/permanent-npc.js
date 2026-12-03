export async function createPermanentActor(token,{folder=null,reassociate=false}={},env) {
  const record=token?.getFlag(env.id,"generated");
  if(!record?.complete||record.permanent||token.actorLink||!token.actor) throw new Error("Select an unlinked generated NPC token");
  if(["pending","processing"].includes(record.adapter?.status))throw new Error("NPC inventory is not finalized");
  const data=token.actor.toObject();
  delete data._id; delete data._stats;
  data.name=token.name;
  data.folder=typeof folder==="object"?folder?.id??null:folder;
  data.flags={...data.flags,[env.id]:{generated:{...structuredClone(record),permanent:true}}};
  data.prototypeToken={...data.prototypeToken,name:token.name,actorLink:true,texture:{...data.prototypeToken?.texture,src:token.texture.src}};
  delete data.prototypeToken._id;delete data.prototypeToken.actorId;delete data.prototypeToken.delta;
  const actor=await env.createActor(data);
  if(!actor) throw new Error("Actor creation failed");
  if(!reassociate) return {actor,reassociated:false};
  try {
    await token.update({actorId:actor.id,actorLink:true,["flags."+env.id+".generated.permanent"]:true});
    return {actor,reassociated:true};
  } catch(error) {
    return {actor,reassociated:false,warning:"Permanent actor created; original token could not be reassociated: "+error.message};
  }
}
