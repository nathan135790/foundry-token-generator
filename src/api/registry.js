import {collectionKinds,emptyConfiguration,normalizeBundle} from "../core/configuration.js";
import {validateConfiguration} from "../core/generator.js";
export function overlayBundles(registered,world){
  const a=normalizeBundle(registered),b=normalizeBundle(world),result=emptyConfiguration();
  for(const kind of collectionKinds)result[kind]=[...new Map([...a[kind],...b[kind]].map(x=>[x.id,x])).values()];
  return result;
}
export function createRegistry(){
  let state=emptyConfiguration();
  return Object.freeze({
    snapshot:()=>structuredClone(state),
    register(bundle){
      const incoming=normalizeBundle(bundle,{partial:true}),next=structuredClone(state);
      for(const kind of collectionKinds)for(const item of incoming[kind]){
        if(!item.id.includes(":"))throw new Error("External registrations require namespaced IDs");
        if(next[kind].some(x=>x.id===item.id))throw new Error("Registration conflict: "+item.id);
        next[kind].push(item);
      }
      validateConfiguration(next);
      state=next;
      return structuredClone(incoming);
    }
  });
}
