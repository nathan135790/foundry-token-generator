export function orderTargets(targets, dependencies) {
  const done=new Set(), active=new Set(), result=[];
  function visit(t) {
    if(active.has(t)) throw new Error("Circular dependency at "+t);
    if(done.has(t)) return;
    active.add(t);
    for(const d of dependencies(t)) if(targets.has(d)) visit(d);
    active.delete(t); done.add(t); result.push(t);
  }
  for(const t of targets) visit(t);
  return result;
}
