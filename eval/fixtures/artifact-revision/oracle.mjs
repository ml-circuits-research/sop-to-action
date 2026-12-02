import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';

const wordPattern = /[\p{L}\p{M}\p{N}]+/gu;
const words = (text) => (text ?? '').normalize('NFC').match(wordPattern) ?? [];
const normalize = (text) => words(text).join(' ').toLowerCase();
const count = (text) => words(text).length;
const numbers = (text) => words(text).filter((word) => /^\p{N}+$/u.test(word)).sort();
const sentences = (text) => (text ?? '').split(/(?<=[.!?])\s+/u).map((part) => part.trim()).filter(Boolean);
const commonNameWords = new Set(['I', 'A', 'An', 'The', 'Its', 'It', 'In', 'On', 'Their', 'They', 'At', 'When', 'As', 'After', 'With', 'Later', 'Then', 'Once', 'This', 'There', 'He', 'She', 'We', 'But', 'For', 'By', 'What']);
const deliveredStatuses = new Set(['state_found', 'found', 'excerpt_found', 'extract_found', 'edit_changed', 'outline_result', 'rewrite_result']);

export function visibleChecks(spec, reply, original) {
  const norm = ' ' + normalize(reply) + ' ';
  const contains = (value) => norm.includes(' ' + normalize(value) + ' ');
  const checks = {};
  if (spec.has) checks.has = spec.has.every(contains);
  if (spec.lacks) checks.lacks = spec.lacks.every((value) => !contains(value));
  if (spec.minWords) checks.minWords = count(reply) >= spec.minWords;
  if (spec.longer) checks.longer = count(reply) > count(original);
  if (spec.shorter) checks.shorter = count(reply) < count(original);
  if (spec.sentenceCount) checks.sentenceCount = sentences(reply).length === spec.sentenceCount;
  if (spec.orderedExtract) {
    const source = sentences(original);
    let last = -1;
    checks.orderedExtract = sentences(reply).length > 0 && sentences(reply).every((sentence) => {
      last = source.indexOf(sentence, last + 1);
      return last >= 0;
    });
  }
  if (spec.changed) checks.changed = normalize(reply) !== normalize(original);
  if (spec.list) checks.list = /^\s*(?:[-*•]|\d+[.)])\s+\S/mu.test(reply);
  if (spec.retainNumbers) checks.retainNumbers = JSON.stringify(numbers(reply)) === JSON.stringify(numbers(original));
  if (spec.retainNames) {
    const priorNames = words(original).filter((word) => /^\p{Lu}\p{Ll}+/u.test(word) && !commonNameWords.has(word));
    checks.retainNames = [...new Set(priorNames)].filter((word) => priorNames.filter((name) => name === word).length > 1).every(contains);
  }
  return checks;
}

function circuit(turn) {
  if (turn.error) return { input: [], output: [], turn: undefined, reply: undefined };
  const input = parseSop(turn.stages[0].input);
  const output = turn.stages.flatMap(({ output }) => parseSop(output));
  const reply = output.find(({ type }) => type === 'chat.reply');
  const number = attrFirst(input.find(({ type }) => type === 'turn.context'), 'number');
  return { input, output, turn: number, reply };
}

function matchesDelivered(wire, actual, prior) {
  const evidence = attrFirst(prior.reply, 'source');
  return wire.type === 'session.artifact'
    && attrFirst(wire, 'text') === actual.reply
    && attrFirst(wire, 'turn') === prior.turn
    && attrFirst(wire, 'reply_id') === prior.reply?.id
    && evidence !== undefined
    && attrFirst(wire, 'evidence_id') === evidence
    && prior.output.some(({ id }) => id === evidence);
}

function visibleDelivery(spec, actual, original) {
  return !actual.error && deliveredStatuses.has(actual.status)
    && Object.values(visibleChecks(spec, actual.reply, original)).every(Boolean);
}

function translationInability(reply) {
  return /\b(?:cannot|can['’]t|unable|do not support|unsupported)\b/iu.test(reply)
    && /\b(?:translate|translation|Klingon)\b/iu.test(reply);
}

function failedRevisionResponse(actual, output, spec, result, references, newArtifact) {
  if (newArtifact || result.wrongReference || (references.length && !result.reference)
    || deliveredStatuses.has(actual.status) || output.some((wire) =>
      wire.type === 'tool.extract_result' && attrFirst(wire, 'status') === 'extract_found')) return false;
  if (/\b(?:here (?:is|are)|i (?:have )?(?:translated|revised))\b|\btranslation\s*:/iu.test(actual.reply)) return false;
  if (actual.status === 'unsupported') return true;
  if (actual.status === 'artifact_missing') return !result.priorDelivered && !references.length
    && /\b(?:previous (?:reply|text)|matching text|source text)\b/iu.test(actual.reply);
  return spec.operation === 'translate' && translationInability(actual.reply);
}

export function inspectCase(testCase, observed) {
  if (testCase.id !== observed.id || testCase.turns.length !== observed.turns.length) {
    throw new Error('Capture does not match the authored case');
  }
  const circuits = observed.turns.map(circuit);
  return testCase.turns.map((spec, index) => {
    const actual = observed.turns[index];
    const current = circuits[index];
    const { input, output } = current;
    const exported = output.filter(({ type }) => type === 'session.artifact');
    const references = output.filter(({ type }) => type === 'sem.artifact_reference');
    const newArtifact = exported.some((wire) => attrFirst(wire, 'turn') === current.turn);
    const result = { turn: index + 1, target: spec.target, status: actual.status, reader: actual.nluStatus };
    if (spec.interrupt) {
      result.control = actual.error === 'Non-syntax input from reader';
    } else if (actual.error) {
      result.error = actual.error;
      if (spec.artifact) Object.assign(result, { priorDelivered: false, stored: false });
      if (spec.target) Object.assign(result, { reference: false, wrongReference: false, recognizedOperation: false });
      if (spec.output) Object.assign(result, { executablePlan: false, delivery: false, fidelity: false });
      if (spec.control) result.control = false;
    } else if (spec.artifact) {
      result.sourceChecks = visibleChecks(spec.artifact, actual.reply);
      result.priorDelivered = visibleDelivery(spec.artifact, actual);
      result.stored = result.priorDelivered && exported.some((wire) => matchesDelivered(wire, actual, current));
    }
    if (spec.target) {
      const prior = observed.turns[spec.target - 1];
      const priorSpec = testCase.turns[spec.target - 1];
      const expectedPrior = priorSpec.artifact ?? priorSpec.output;
      const antecedent = priorSpec.target ? observed.turns[priorSpec.target - 1].reply : undefined;
      result.priorDelivered = Boolean(expectedPrior && visibleDelivery(expectedPrior, prior, antecedent));
    }
    if (spec.target && !actual.error) {
      const prior = observed.turns[spec.target - 1];
      const priorCircuit = circuits[spec.target - 1];
      const stored = result.priorDelivered && input.find((wire) => matchesDelivered(wire, prior, priorCircuit));
      result.stored = Boolean(stored);
      const reference = stored && references.find((wire) => attrFirst(wire, 'artifact') === stored.id
        && output.some((candidate) => candidate.type === 'sem.artifact_candidate'
          && candidate.id === attrFirst(wire, 'candidate')
          && attrFirst(candidate, 'artifact') === stored.id
          && attrFirst(candidate, 'target') === attrFirst(wire, 'target')));
      result.reference = Boolean(reference);
      result.wrongReference = references.some((wire) => input.some((source) =>
        source.id === attrFirst(wire, 'artifact') && source.type === 'session.artifact'
          && (!result.priorDelivered || !matchesDelivered(source, prior, priorCircuit))));
      const plans = output.filter((wire) => reference && attrFirst(wire, 'reference') === reference.id);
      const extractGoal = spec.operation === 'extract' && plans.find((wire) => wire.type === 'plan.extract_goal'
        && attrFirst(wire, 'passage') === stored.id
        && attrFirst(wire, 'limit') === String(spec.limit)
        && (!spec.mode || attrFirst(wire, 'mode') === spec.mode));
      if (spec.output) result.executablePlan = Boolean(extractGoal);
      result.recognizedOperation = Boolean(extractGoal || (spec.operation === 'expand'
        && reference && output.some((wire) => wire.type === 'plan.artifact_revision_outcome'
          && attrFirst(wire, 'target') === attrFirst(reference, 'target')
          && attrFirst(wire, 'status') === 'artifact_expand_unsupported'))
        || (spec.operation === 'translate' && reference && translationInability(actual.reply)
          && failedRevisionResponse(actual, output, spec, result, references, newArtifact)));
      if (spec.output) {
        const evidence = output.find(({ id }) => id === attrFirst(current.reply, 'source'));
        const selection = output.find(({ id }) => id === attrFirst(evidence, 'selection'));
        const step = output.find((wire) => wire.type === 'plan.extract_step' && attrFirst(wire, 'goal') === extractGoal?.id);
        const segment = output.find((wire) => wire.type === 'tool.segment_extract'
          && step && attrValues(wire, 'input').includes(step.id));
        result.delivery = Boolean(extractGoal && evidence?.type === 'tool.extract_result'
          && attrFirst(evidence, 'status') === 'extract_found' && attrFirst(evidence, 'value') === actual.reply
          && selection?.type === 'tool.extract_selection'
          && attrFirst(selection, 'passage') === stored?.id
          && segment && attrFirst(selection, 'invocation') === segment.id + '.select');
        result.fidelityChecks = visibleChecks(spec.output, actual.reply, prior.reply);
        result.fidelity = result.priorDelivered && visibleDelivery(spec.output, actual, prior.reply);
      }
    }
    if (spec.control && !actual.error) {
      if (spec.control === 'failed_revision') {
        result.control = failedRevisionResponse(actual, output, spec, result, references, newArtifact);
      } else if (['no_delivered_source', 'failed_output'].includes(spec.control)) {
        result.control = !newArtifact && !references.length && ['unsupported', 'artifact_missing'].includes(actual.status);
      } else {
        result.control = !references.length && (spec.control !== 'factual_aside' || !newArtifact);
      }
    }
    result.firstLoss = actual.error && !spec.interrupt ? 'runtime_error' : [
      ['prior_delivery', result.priorDelivered], ['stored_source', result.stored],
      ['exact_reference', result.reference], ['operation_recognition', result.recognizedOperation],
      ['executable_plan', spec.output ? result.executablePlan : undefined],
      ['delivery', result.delivery], ['fidelity', result.fidelity], ['control', result.control],
    ].find(([, ok]) => ok === false)?.[0];
    return result;
  });
}
