const cache=new Map();
const extensions=[".png",".jpg",".jpeg",".webp",".gif",".avif",".svg"];
export function clearImageCache(){cache.clear();}
export async function discoverImages(picker,{source="data",path="",wildcard=false,bucket,refresh=false}={}) {
  if(typeof source!=="string"||typeof path!=="string") throw new Error("Invalid image source");
  const key=JSON.stringify([source,path,wildcard,bucket??null]);
  if(!refresh&&cache.has(key)) return [...cache.get(key)];
  const result=await picker.browse(source,path,{wildcard,extensions,...(bucket?{bucket}:{})});
  if(!Array.isArray(result.files)) throw new Error("Image discovery returned no file list");
  const files=[...new Set(result.files.filter(p=>typeof p==="string"&&extensions.some(e=>p.toLowerCase().split("?")[0].endsWith(e))))].sort();
  cache.set(key,files);
  return [...files];
}
