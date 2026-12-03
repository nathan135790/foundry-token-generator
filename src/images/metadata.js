import {safeKey} from "../core/conditions.js";
export function resolveMetadata(image, defaults={}, dictionary={}, precedence=["defaults","folder","filename","explicit"]) {
  const parts=image.path.split("/");
  const filename=(parts.pop()??"").replace(/\.[^.]+$/,"");
  const parse=text=>{
    const tokens=text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const result={};
    for(const [attribute, values] of Object.entries(dictionary)) {
      if(!safeKey(attribute)) throw new Error("Invalid metadata attribute");
      const hits=values.filter(v=>tokens.includes(v.toLowerCase()));
      if(hits.length>1) throw new Error("Ambiguous metadata for "+attribute);
      if(hits.length) result[attribute]=hits[0];
    }
    return result;
  };
  const layers={defaults,folder:parse(parts.join("/")),filename:parse(filename),explicit:image.attributes??{}};
  if(precedence.length!==4 || new Set(precedence).size!==4 || precedence.some(k=>!Object.hasOwn(layers,k))) throw new Error("Invalid metadata precedence");
  return Object.assign({},...precedence.map(k=>layers[k]));
}
