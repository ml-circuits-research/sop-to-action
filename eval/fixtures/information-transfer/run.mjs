import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst, attrValues } from '../../../src/core/sop.mjs';
import { normalizeLabel } from '../../../src/knowledge-pack/label.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { inspectArticleDelivery, inspectLexicalDelivery, witnessedLookupResult, witnessedRealization } from '../lexical-forms/evidence.mjs';
import { seed, select } from './select.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const snapshotPath = fileURLToPath(new URL('./brainvss.json', import.meta.url));
const { values } = parseArgs({ options: {
  runtime: { type: 'string', default: root },
  pack: { type: 'string' },
  'include-replies': { type: 'boolean' },
} });
if (values.pack && !existsSync(resolve(values.pack))) throw new Error('Knowledge pack not found: ' + values.pack);

const { rows, manifestDigest } = select();
const goldBytes = readFileSync(new URL('./gold.json', import.meta.url));
const gold = JSON.parse(goldBytes);
if (gold.seed !== seed || gold.manifestDigest !== manifestDigest || gold.cases.length !== rows.length
    || rows.some((row, index) => ['id', 'family', 'promptDigest'].some(key => row[key] !== gold.cases[index][key]))) {
  throw new Error('The frozen annotations do not match selection');
}

const ambiguous = {
  vpl: ['VPL can refer to a visual programming language.', 'VPL can refer to a visible panty line.'],
  'being groomed': ['Grooming can involve building trust in order to exploit someone.', 'Grooming can mean cleaning or maintaining someone’s appearance.'],
};

function allowedRelations({ request }) {
  return request === 'definition' || request === 'clarify' ? ['kind_definition', 'description'] : ['description'];
}

function buildRecords() {
  const circuit = new Circuit();
  for (const row of gold.cases) {
    if (row.control) continue;
    const { label, id, fact } = row;
    const facts = fact ? [fact] : ambiguous[normalizeLabel(label)] ?? [];
    for (const relation of allowedRelations(row)) {
      facts.forEach((value, index) => {
        const recordId = `fact.${id}.${relation}.${index + 1}`;
        circuit.addWire(circuit.makeWire(recordId, 'kb.record', {
          label, relation, value, source: 'information-transfer', source_id: recordId,
        }, { label: 'string', value: 'string', source_id: 'string' }));
      });
    }
    const words = label.split(' ');
    if (words.length > 1 && !gold.cases.some(other => normalizeLabel(other.label) === normalizeLabel(words.at(-1)))) {
      const recordId = `decoy.${id}.head`;
      circuit.addWire(circuit.makeWire(recordId, 'kb.record', {
        label: words.at(-1), relation: 'description', value: 'Decoy fixture entry for the final word only.',
        source: 'information-transfer-decoy', source_id: recordId,
      }, { label: 'string', value: 'string', source_id: 'string' }));
    }
  }
  return circuit.wires;
}

function exactLabel(expected, value) {
  if (typeof value !== 'string') return false;
  const wanted = normalizeLabel(expected);
  const actual = normalizeLabel(value).replace(/^["“](.*)["”]$/u, '$1');
  return actual === wanted || actual.replace(/^(?:a|an|the) /u, '') === wanted;
}

const wordCount = (text) => text.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
const contains = (text, term) => normalizeLabel(text).includes(normalizeLabel(term));

function validExcerpt(circuit, excerpt, record, step) {
  if (!record || attrFirst(excerpt, 'source') !== record.id || attrFirst(excerpt, 'bound') !== attrFirst(step, 'bound')) return false;
  const text = attrFirst(record, 'value');
  if (typeof text !== 'string') return false;
  const spans = attrValues(excerpt, 'span').map(id => circuit.get(id));
  let end = 0;
  for (const span of spans) {
    const start = Number(attrFirst(span, 'start'));
    const next = Number(attrFirst(span, 'end'));
    if (span?.type !== 'cnl.source_span' || attrFirst(span, 'source') !== record.id
      || !Number.isSafeInteger(start) || !Number.isSafeInteger(next) || start < end || next <= start || next > text.length
      || text.slice(start, next) !== attrFirst(span, 'text')) return false;
    end = next;
  }
  return spans.length > 0 && spans.map(span => attrFirst(span, 'text')).join(' ') === attrFirst(excerpt, 'text');
}

function requirementDelivered(requirement, reply) {
  const count = wordCount(reply);
  const paragraphs = reply.trim().split(/\n[ \t]*\n/u);
  switch (requirement) {
    case 'one paragraph': return paragraphs.length === 1 && !/^\s*[#*\-]/mu.test(reply);
    case 'two paragraphs': return paragraphs.length === 2;
    case 'one long paragraph': return paragraphs.length === 1 && count >= 80;
    case 'maximum 250 words': return count <= 250;
    case 'brief description': return count <= 100;
    case 'main headings': return /^#{1,2}\s+\S/mu.test(reply);
    case 'sub-headings': return /^#{3,6}\s+\S/mu.test(reply);
    case 'H2 headings': return /^##\s+\S/mu.test(reply);
    case '1000 words': return count === 1000;
    case '3,000 words': return count === 3000;
    case '8,000 characters': return [...reply].length === 8000;
    // Open-ended content requirements need a dedicated source and oracle.
    default: return null;
  }
}

function outputBoundAttached(requirement, bounds, circuit, owner) {
  const object = circuit.get(attrFirst(owner, 'object'));
  const dependents = attrValues(object, 'dependent').map(normalizeLabel);
  const max = (unit, count) => bounds.some(wire => attrFirst(wire, 'unit') === unit
    && Number(attrFirst(wire, 'max')) === count
    && circuit.get(attrFirst(wire, 'source'))?.type === 'syntax.nominal');
  const exact = (unit, count) => bounds.some(wire => attrFirst(wire, 'unit') === unit
    && Number(attrFirst(wire, 'min')) === count && Number(attrFirst(wire, 'max')) === count
    && circuit.get(attrFirst(wire, 'source'))?.type === 'syntax.nominal');
  switch (requirement) {
    case 'one paragraph':
      return normalizeLabel(attrFirst(object, 'head')) === 'paragraph'
        && dependents.some(word => ['a', 'one'].includes(word));
    case 'two paragraphs': return exact('paragraph', 2);
    case 'one long paragraph':
      return normalizeLabel(attrFirst(object, 'head')) === 'paragraph'
        && dependents.includes('long') && dependents.some(word => ['a', 'one'].includes(word));
    case 'brief description':
      return bounds.some(wire => normalizeLabel(attrFirst(circuit.get(attrFirst(wire, 'policy')), 'word')) === 'brief');
    case 'maximum 250 words': return max('word', 250);
    case '1000 words': return exact('word', 1000);
    case '3,000 words': return exact('word', 3000);
    case '8,000 characters': return exact('character', 8000);
    default: return null;
  }
}

function inspect(row, turn, parse, prompt) {
  const { id, family, label, request, requirements, markers, fact, control } = row;
  const { circuit, reply, meta } = turn;
  const readerTruncated = parse.admission?.boundary === 'truncated' || /truncat|too.long/iu.test(parse.status);
  const base = { id, family, status: meta.status, reader: meta.nluStatus,
    ...(readerTruncated ? { unscored: 'reader truncation' }
      : meta.nluStatus !== 'ok' ? { unscored: 'reader did not return syntax' } : {}),
  };
  const goals = circuit.byType('plan.goal').filter(wire => allowedRelations(row).includes(attrFirst(wire, 'relation')));
  const artifacts = circuit.byType('plan.artifact_goal');
  const subjects = circuit.byType('plan.description_subject');
  const routed = goals.length > 0 || subjects.length > 0;
  const observedTargets = [...goals, ...subjects].map(wire => attrFirst(wire, 'label'));
  if (control) return { ...base, track: 'control', control, routed, observedTargets };
  const lookup = request !== 'artifact';
  const candidate = (lookup ? goals : subjects).find(wire => exactLabel(label, attrFirst(wire, 'label')));
  const owner = candidate && (lookup ? candidate : circuit.get(attrFirst(candidate, 'goal')));
  const source = candidate && circuit.get(attrFirst(candidate, 'source'));
  const exactTarget = Boolean(owner && (lookup ? source?.type === 'syntax.clause'
    : source?.type === 'syntax.nominal' && owner.type === 'plan.artifact_goal'
      && circuit.get(attrFirst(owner, 'source'))?.type === 'syntax.clause'));
  const steps = owner ? circuit.byType('plan.step').filter(wire => attrFirst(wire, 'goal') === owner.id) : [];
  const bounds = circuit.byType('plan.output_bound').filter(wire => attrFirst(wire, 'goal') === owner?.id);
  const observedRequirements = bounds.map(wire => [attrFirst(wire, 'unit'), attrFirst(wire, 'min'), attrFirst(wire, 'max')]);
  const chat = circuit.byType('chat.reply').find(wire => attrFirst(wire, 'text') === reply);
  const realized = chat && circuit.get(attrFirst(chat, 'source'));
  const result = realized?.type === 'cnl.excerpt_result'
    ? circuit.get(attrFirst(realized, 'lookup'))
    : realized;
  const step = steps.find(wire => wire.id === attrFirst(result, 'step'));
  const invocation = step && circuit.byType('tool.lookup').find(wire => attrFirst(wire, 'input') === step.id);
  const receipt = invocation && circuit.get('receipt.' + invocation.id);
  const evidence = attrValues(result, 'evidence').map(id => circuit.get(id));
  const sourced = Boolean(exactTarget && step && receipt?.type === 'exec.receipt'
    && attrFirst(receipt, 'activation') === invocation.id
    && attrFirst(receipt, 'operation') === invocation.type
    && attrFirst(receipt, 'scope') === 'tool_execution'
    && attrValues(receipt, 'writes').includes(result.id)
    && exactLabel(label, attrFirst(step, 'label')) && exactLabel(label, attrFirst(result, 'label'))
    && attrFirst(step, 'relation') === attrFirst(result, 'relation')
    && allowedRelations(row).includes(attrFirst(result, 'relation'))
    && evidence.length > 0 && evidence.every(record => record?.type === 'kb.record'
      && attrValues(receipt, 'writes').includes(record.id)
      && exactLabel(label, attrFirst(record, 'label')) && attrFirst(record, 'relation') === attrFirst(result, 'relation')));
  const resultStatus = attrFirst(result, 'status');
  const format = lookup || attrFirst(owner, 'artifact') === row.format
    || (row.format === 'paragraph' && attrFirst(owner, 'artifact') === 'description');
  const checkedRequirements = Object.fromEntries(requirements.map(text => [text, requirementDelivered(text, reply)]));
  const attachedRequirements = Object.fromEntries(requirements.map(text => [text, outputBoundAttached(text, bounds, circuit, owner)]));
  const excerpt = realized?.type === 'cnl.excerpt_result';
  const provenanceText = excerpt ? attrFirst(realized, 'text') : attrFirst(result, 'value');
  const verifiedExcerpt = !excerpt || (evidence.length === 1 && validExcerpt(circuit, realized, evidence[0], step));
  const governedReply = Boolean(chat && circuit.byType('exec.receipt').some(receipt =>
    attrFirst(receipt, 'scope') === 'realization' && attrFirst(receipt, 'operation') === 'cnl.render'
    && attrValues(receipt, 'writes').includes(chat.id)));
  const lexicalChecks = markers.length > 0 && markers.every(marker => contains(reply, marker));
  const fixtureEvidence = evidence.length > 0 && evidence.every(record =>
    attrFirst(record, 'source') === 'information-transfer' && attrFirst(record, 'source_id') === record.id);
  const literalDelivery = Boolean(sourced && governedReply && verifiedExcerpt && resultStatus === 'found' && provenanceText === reply
    && evidence.every(record => attrFirst(record, 'value') === attrFirst(result, 'value')));
  const governedAnswer = literalDelivery && (values.pack ? lexicalChecks : fixtureEvidence && fact === attrFirst(result, 'value'));
  const lexical = request === 'definition' && exactTarget && !literalDelivery
    ? inspectLexicalDelivery(circuit, reply, label, undefined, prompt) : null;
  const articleMapping = request !== 'artifact' && exactTarget && !literalDelivery
    && inspectArticleDelivery(circuit, reply, label, prompt);
  // These diagnostics retain a correctly sourced reply even when a strict
  // content marker is absent. The existing full-delivery series stays separate.
  const sourceLinked = (literalDelivery && witnessedLookupResult(circuit, result) && witnessedRealization(circuit, chat, reply))
    || Boolean(lexical?.verified) || articleMapping;
  const markerAgreement = sourceLinked && lexicalChecks;
  const track = request === 'clarify' ? 'ambiguity'
    : fact && Object.values(checkedRequirements).every(value => value !== null) ? 'bounded' : 'extended';
  const mustClarify = request === 'clarify' && !values.pack && Boolean(ambiguous[normalizeLabel(label)]);
  const delivered = track === 'bounded' ? governedAnswer && format && Object.values(checkedRequirements).every(Boolean)
    && Object.values(attachedRequirements).every(value => value !== false)
    : mustClarify ? sourced && governedReply && fixtureEvidence && resultStatus === 'ambiguous' && evidence.length === 2
      && attrFirst(result, 'value') === undefined && meta.status === 'ambiguous'
      && !evidence.some(record => contains(reply, attrFirst(record, 'value')))
      : null;

  return { ...base, track, label, exactTarget, routed, observedTargets,
    sourceLinked, markerAgreement, lexicalMapping: Boolean(lexical?.verified), articleMapping,
    artifactKinds: artifacts.map(wire => attrFirst(wire, 'artifact')),
    checkedRequirements: governedAnswer ? checkedRequirements : Object.fromEntries(requirements.map(text => [text, null])),
    attachedRequirements, observedRequirements, governedAnswer, resultStatus, delivered,
  };
}

const binding = { pool: 'wildchat-1m', manifestDigest, percent: 100, sampleSeed: seed, nlu: 'brainvss' };
const snapshot = loadSyntaxSnapshot(snapshotPath);
const reader = replaySyntaxReader(snapshot, rows, binding);
const { createSynthesizer } = await import(pathToFileURL(resolve(values.runtime, 'src/index.mjs')).href);
const app = await createSynthesizer({ nluReader: reader,
  ...(values.pack ? { sqlitePath: resolve(values.pack) } : { storage: 'memory', records: buildRecords() }) });
const results = [];
try {
  for (const [i, { turns: [prompt] }] of rows.entries()) {
    const turn = await app.createSession().turn(prompt);
    const result = inspect(gold.cases[i], turn, snapshot.parses[i], prompt);
    if (values['include-replies']) result.dialogue = { prompt, reply: turn.reply };
    results.push(result);
  }
  reader.finish();
} finally { await app.close(); }

const groups = {};
for (const result of results) {
  const group = groups[result.track] ??= {
    turns: 0, exactTarget: 0, sourceLinked: 0, markerAgreement: 0, scored: 0, delivered: 0, routed: 0, unscoredReader: 0, statuses: {},
  };
  group.turns++;
  group.sourceLinked += Number(Boolean(result.sourceLinked));
  group.markerAgreement += Number(Boolean(result.markerAgreement));
  group.exactTarget += Number(Boolean(result.exactTarget));
  group.routed += Number(result.routed);
  group.unscoredReader += Number(Boolean(result.unscored));
  group.statuses[result.status] = (group.statuses[result.status] ?? 0) + 1;
  if (typeof result.delivered === 'boolean' && !result.unscored) {
    group.scored++;
    group.delivered += Number(result.delivered);
  }
}

console.log(JSON.stringify({ gold: digest(goldBytes), snapshot: snapshot.parseDigest,
  pack: values.pack ?? 'controlled memory', groups, rows: results }, null, 2));
