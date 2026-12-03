import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { historyTurnInput, parseHistoryPolicy } from '../../memory/src/history-input.mjs';

const file = path => new URL('../../../knowledge/' + path, import.meta.url);
const rules = loadGraphRules(file('stages/session-history/semantic-demand.sop'));
const schema = new SchemaValidator([file('schema/dialogue/semantic-memory.sop')]);
const { makeWire } = new Circuit();

export function sessionEvidenceReader(history, validator, stages) {
  const carryTypes = new Set([...stages.values()].flatMap(stage => [...stage.carryTypes]));
  const policy = parseHistoryPolicy(readFileSync(file('preferences/defaults/session-history.sop'), 'utf8'), validator, carryTypes);

  return (wires, sessionId, number) => {
    const { firings } = runGraphProgram(wires, rules, { addressScope: 'semantic_session_read' });
    const requests = firings.flatMap(firing => firing.produced);
    if (!requests.length) return { trace: [], carried: [] };
    const { wires: carried } = historyTurnInput({ history, sessionId, beforeTurn: number, carryTypes, policy, validator });
    const receipt = makeWire('session.semantic_memory_read', 'session.semantic_memory_read', {
      turn: number, status: carried.length ? 'available' : 'no_eligible_frame',
      request: requests.map(wire => wire.id), input: carried.map(wire => wire.id),
    }, { request: 'ref', input: 'ref' });
    const trace = [...requests, receipt];
    const checked = schema.validate(trace, { strictUnknownTypes: true, referenceWires: [...wires, ...carried] });
    if (!checked.ok) throw new Error('Invalid semantic memory read: ' + JSON.stringify(checked.violations[0]));
    return { trace, carried };
  };
}
