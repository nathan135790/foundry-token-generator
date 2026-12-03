const active=new WeakMap();
const itemTypes=new Set(["weapon","equipment","loot","consumable","tool","container","backpack"]);
export async function finishInventory(token,{id,resolveItem,warn=console.warn}){
  if(active.has(token))return active.get(token);
  const run=(async()=>{
    const record=token.getFlag(id,"generated"),adapter=record?.adapter;
    if(!record?.complete||adapter?.status!=="pending"||token.actorLink||!token.actor?.isToken)return;
    try{
      await token.update({["flags."+id+".generated.adapter.status"]:"processing"});
      const items=[];
      for(const uuid of adapter.itemUuids){
        const item=await resolveItem(uuid);
        if(item?.documentName!=="Item"||!itemTypes.has(item.type))throw new Error("Unavailable or unsupported inventory item");
        const data=item.toObject();
        for(const k of ["_id","_stats","folder","ownership","sort"])delete data[k];
        if(data.system&&Object.hasOwn(data.system,"container"))data.system.container=null;
        items.push(data);
      }
      if(items.length)await token.actor.createEmbeddedDocuments("Item",items);
      await token.update({["flags."+id+".generated.adapter.status"]:"complete"});
    }catch(error){
      warn(error);
      try{await token.update({["flags."+id+".generated.adapter.status"]:"failed"});}catch(e){warn(e);}
    }
  })();
  active.set(token,run);
  try{return await run;}finally{active.delete(token);}
}
