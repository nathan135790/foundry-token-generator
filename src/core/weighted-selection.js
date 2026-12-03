export function weighted(entries, rng = Math.random) {
  if (!Array.isArray(entries) || !entries.length) throw new Error("Empty selection pool");
  const weights = entries.map(e => {
    const w = e.weight ?? 1;
    if (typeof w !== "number" || !Number.isFinite(w) || w < 0) throw new Error("Invalid weight");
    return w;
  });
  const total = weights.reduce((a,b) => a+b, 0);
  if (!Number.isFinite(total) || total <= 0) throw new Error("Invalid total weight");
  const draw = rng();
  if (!Number.isFinite(draw) || draw < 0 || draw >= 1) throw new Error("RNG must return [0,1)");
  let remaining = draw * total;
  for (let i=0; i<entries.length; i++) {
    if (weights[i] > remaining) return entries[i];
    remaining -= weights[i];
  }
  return entries[weights.findLastIndex(w => w > 0)];
}
