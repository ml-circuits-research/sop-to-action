/** A turn-local observer. Each frame retains immutable SOP, including wires later retracted. */
export function createTurnTrace(registry) {
  const frames = [];
  const record = (stage, scope, sop) => frames.push({ stage, scope, sop });
  const capture = (stage, scope, circuit) => record(stage, scope, circuit.toSop());
  const operations = Object.fromEntries(Object.entries(registry).map(([name, op]) => [name, (call) => {
    const scope = call.ctx.traceScope;
    const label = call.stepWire ? `${name} @${call.stepWire.id}` : name;
    capture(`before ${label}`, scope, call.circuit);
    const done = (value) => {
      capture(`after ${label}`, scope, call.circuit);
      return value;
    };
    const result = op(call);
    return result && typeof result.then === 'function' ? result.then(done) : done(result);
  }]));
  return { frames, operations, capture, record };
}
