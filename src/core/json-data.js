// Configuration and generated records are public declarative data, never executable objects.
const reserved=new Set(["__proto__","constructor","prototype"]);
const privateKeys=new Set(["secret","secrets","gmnotes","privatenotes","gmbiography","privatebiography"]);
export function assertPublicJSON(value) {
  let count=0;const active=new Set();
  function visit(v,depth) {
    if(++count>200000||depth>40) throw new Error("Configuration exceeds structural limits");
    if(v===null||typeof v==="string"||typeof v==="boolean"||typeof v==="number"&&Number.isFinite(v)) return;
    if(!v||typeof v!=="object"||active.has(v)) throw new Error("Configuration must contain only finite JSON data");
    if(!Array.isArray(v)&&![Object.prototype,null].includes(Object.getPrototypeOf(v))) throw new Error("Configuration must contain plain objects");
    active.add(v);
    for(const k of Object.keys(v)) {
      if(reserved.has(k)) throw new Error("Reserved key: "+k);
      if(privateKeys.has(k.toLowerCase())) throw new Error("Private fields are not supported in public configuration");
      visit(v[k],depth+1);
    }
    active.delete(v);
  }
  visit(value,0);
}
