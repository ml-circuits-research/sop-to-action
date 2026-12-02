// Record standalone readings of source sentences, then test only the offline evidence rules.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { Circuit } from '../../../src/core/circuit.mjs';
import { parseGraphRules, runGraphProgram } from '../../../src/core/graph-rules.mjs';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { segmentTextSpans } from '../../../src/runtime/extract.mjs';

const { values } = parseArgs({ options: { record: { type: 'boolean' }, replay: { type: 'string' } } });
if (Boolean(values.record) === Boolean(values.replay)) throw new Error('Choose --record or --replay FILE.');
const panel = readFileSync(new URL('./panel.json', import.meta.url));
const digest = text => createHash('sha256').update(text).digest('hex');
const cases = JSON.parse(panel);

if (values.record) {
  const reader = await createNluReader({ strategy: 'brainvss' });
  try {
    const readerDir = fileURLToPath(new URL('../../../../soplang-nlu/', import.meta.url));
    const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: readerDir, encoding: 'utf8' }).trim();
    const records = [];
    for (const { id, body } of cases) {
      const segmentation = segmentTextSpans(body.text, { maxChars: 50000, maxSentences: 256 });
      const sentences = [];
      for (const span of segmentation.spans ?? []) {
        const proposal = await reader.parse(span.text);
        const sop = proposal.sop ?? '';
        const aligned = Boolean(sop && !proposal.admission && reader.validateSyntax(span.text, sop).valid);
        sentences.push({ ...span, status: proposal.status, aligned, sop });
      }
      records.push({ id, status: segmentation.status, sentences });
    }
    console.log(JSON.stringify({ panel: digest(panel), reader: reader.name, revision, records }));
  } finally {
    await reader.close();
  }
} else {
  const snapshot = readFileSync(values.replay);
  const captured = JSON.parse(snapshot);
  if (captured.panel !== digest(panel) || captured.records.length !== cases.length) throw new Error('Unexpected snapshot');
  const program = readFileSync(new URL('./candidate.sop', import.meta.url), 'utf8');
  const rules = parseGraphRules(program);
  const { validator } = compileWireProgram(null, 'syntax_to_semantics');
  validator.loadSchemaText(readFileSync(new URL('./schema.sop', import.meta.url), 'utf8'));
  const rows = cases.map(({ id, body, sentences: goldSpans, gold }, i) => {
    const capture = captured.records[i];
    if (capture.id !== id) throw new Error('Unexpected source order');
    const segmentation = segmentTextSpans(body.text, { maxChars: 50000, maxSentences: 256 });
    if (capture.status !== segmentation.status ||
        JSON.stringify(capture.sentences.map(({ start, end, text }) => ({ start, end, text }))) !==
          JSON.stringify(segmentation.spans ?? [])) throw new Error('Different source segmentation: ' + id);
    const predicted = [];
    let available = 0;
    for (const span of capture.sentences) {
      if (!Number.isInteger(span.start) || !Number.isInteger(span.end) || span.end <= span.start ||
          body.text.slice(span.start, span.end) !== span.text) throw new Error('Invalid source span: ' + id);
      if (!span.aligned) continue;
      available++;
      const source = new Circuit().makeWire('pilot.input', 'pilot.source', { text: body.text, start: span.start, end: span.end },
        { text: 'string' });
      const { wires } = runGraphProgram([source, ...parseSop(span.sop)], rules);
      const check = validator.validate(wires, { strictUnknownTypes: true });
      if (!check.ok) throw new Error('Invalid evidence circuit: ' + JSON.stringify(check.violations));
      const witnesses = wires.filter(w => w.type === 'pilot.required' && attrFirst(w, 'source') === source.id);
      if (witnesses.length) predicted.push({ start: span.start, end: span.end, reasons: witnesses.map(w => attrFirst(w, 'reason')) });
    }
    const expected = (gold.essentialSentences ?? []).map(index => goldSpans[index]);
    const matches = (a, b) => a.start === b.start && a.end === b.end;
    const completeReading = capture.status === 'ready' && available === capture.sentences.length;
    const exact = completeReading && predicted.length === expected.length && expected.every(e => predicted.some(p => matches(p, e)));
    return { id, expected: expected.length, completeReading, predicted, aligned: available, segmented: capture.sentences.length,
      goldSentences: goldSpans.length, intended: gold.actionable, feasible: gold.safeOneSentenceExtract, exact,
      wrongSingle: predicted.length === 1 && (!exact || !gold.safeOneSentenceExtract) };
  });
  const sum = k => rows.reduce((n, r) => n + r[k], 0);
  const count = predicate => rows.filter(predicate).length;
  console.log(JSON.stringify({ reader: captured.reader, revision: captured.revision, snapshot: digest(snapshot), panel: captured.panel, rules: digest(program), summary: {
    passages: rows.length, annotatedSentences: sum('goldSentences'), readerUnits: sum('segmented'), aligned: sum('aligned'),
    actionable: count(r => r.intended), exactRequiredSets: count(r => r.intended && r.exact),
    negativeControls: count(r => !r.intended), quietControls: count(r => !r.intended && r.completeReading && r.predicted.length === 0),
    correctSingle: count(r => r.predicted.length === 1 && r.exact && r.feasible), singletonSelections: count(r => r.predicted.length === 1),
    wrongSingle: count(r => r.wrongSingle), inexactPositiveSets: count(r => r.intended && !r.exact),
  }, rows }, null, 2));
}
