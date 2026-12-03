export const operators = new Set(["equals","notEquals","in","notIn","gt","lt","gte","lte","contains","exists","notExists"]);
const own = (o,k) => Object.hasOwn(o,k);
export function safeKey(key) {
  return typeof key === "string" && /^[A-Za-z][A-Za-z0-9_-]*$/.test(key) && !["constructor","prototype","__proto__"].includes(key);
}
export function validateCondition(c, depth=0) {
  if (!c || typeof c !== "object" || Array.isArray(c) || depth > 32) throw new Error("Invalid condition or nesting limit");
  const groups = ["all","any","not"].filter(k=>own(c,k));
  if (groups.length) {
    if (groups.length !== 1 || own(c,"attribute") || own(c,"operator")) throw new Error("Ambiguous condition group");
    const k=groups[0];
    if(k==="not") validateCondition(c[k],depth+1);
    else {
      if(!Array.isArray(c[k]) || !c[k].length) throw new Error("Empty condition group");
      c[k].forEach(x=>validateCondition(x,depth+1));
    }
  } else {
    if(!safeKey(c.attribute) || !operators.has(c.operator)) throw new Error("Invalid condition attribute/operator");
    if(["in","notIn"].includes(c.operator) && !Array.isArray(c.value)) throw new Error("Membership requires array");
    if(["gt","lt","gte","lte"].includes(c.operator) && !Number.isFinite(c.value)) throw new Error("Comparison requires number");
    if(!["exists","notExists"].includes(c.operator) && !own(c,"value")) throw new Error("Missing condition value");
  }
}
export function matches(c,a) {
  if (!c) return true;
  if (own(c,"all")) return c.all.every(x=>matches(x,a));
  if (own(c,"any")) return c.any.some(x=>matches(x,a));
  if (own(c,"not")) return !matches(c.not,a);
  const present=own(a,c.attribute), x=present?a[c.attribute]:undefined, y=c.value;
  if(c.operator==="exists") return present;
  if(c.operator==="notExists") return !present;
  if(!present) return false;
  switch(c.operator) {
    case "equals": return Object.is(x,y);
    case "notEquals": return !Object.is(x,y);
    case "in": return y.includes(x);
    case "notIn": return !y.includes(x);
    case "gt": return typeof x==="number" && x>y;
    case "lt": return typeof x==="number" && x<y;
    case "gte": return typeof x==="number" && x>=y;
    case "lte": return typeof x==="number" && x<=y;
    case "contains": return Array.isArray(x)?x.includes(y):typeof x==="string" && typeof y==="string" && x.includes(y);
    default: throw new Error("Unknown operator: "+c.operator);
  }
}
export function dependencies(c) {
  if(!c) return [];
  if(c.all || c.any) return (c.all ?? c.any).flatMap(dependencies);
  if(c.not) return dependencies(c.not);
  return [c.attribute];
}
