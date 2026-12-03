// A stage may declare the same immutable context as an earlier stage. Share
// identical definitions by address, but never replace conflicting facts.
export function mergeWireDefaults(input, defaults) {
  const wires = [...input];
  const known = new Map();
  for (const wire of input) {
    if (known.has(wire.id)) throw new Error(`Duplicate context wire ${wire.id}`);
    known.set(wire.id, wire);
  }
  for (const wire of defaults) {
    const prior = known.get(wire.id);
    if (prior) {
      const keys = Object.keys(wire.attrs);
      const identical = prior.type === wire.type && keys.length === Object.keys(prior.attrs).length
        && keys.every(key => prior.attrs[key]?.length === wire.attrs[key].length
          && wire.attrs[key].every((token, index) => token === prior.attrs[key][index]));
      if (!identical) throw new Error(`Conflicting stage context wire ${wire.id}`);
    } else {
      known.set(wire.id, wire);
      wires.push(wire);
    }
  }
  return wires;
}
