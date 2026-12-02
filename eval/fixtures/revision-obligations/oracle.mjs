import { attrFirst as first, parseSop } from '../../../src/core/sop.mjs';

const tokens = text => (text ?? '').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const normalize = text => tokens(text).join(' ');
const contains = (text, value) => (' ' + normalize(text) + ' ').includes(' ' + normalize(value) + ' ');
const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
const sentences = text => [...segmenter.segment(text ?? '')]
  .map(({ segment }) => segment.trim()).filter(Boolean);
const request = /^(?:please\s+(?:send|provide)|(?:i am writing to|i would like to|i wish to|i respectfully)\s+request|(?:could|would) you (?:please )?(?:send|provide)|may i (?:please )?request)\s+(.+)$/iu;
const heading = /^(?:to\s*:\s*|dear\s+)(.+?)[,:]?$/iu;
const closing = /^(?:thank you|thanks|i appreciate|sincerely|best regards)\b/iu;

export function visibleDocument(spec, text) {
  const lines = (text ?? '').trim().split(/\r?\n/u);
  const header = lines[0].match(heading);
  const recipient = header ? normalize(header[1]) === normalize(spec.recipient) : false;
  const body = (header ? lines.slice(1) : lines).join('\n').trim();
  const bodySentences = sentences(body);
  const requests = bodySentences.flatMap((sentence, index) => {
    const match = sentence.match(request);
    return match ? [{ sentence, value: match[1], index }] : [];
  });
  const objectMention = contains(body, spec.object);
  // Every panel object directly follows the request verb. The qualifier
  // must remain on the object governed by that verb, not be mentioned nearby.
  const requestsForObject = requests.filter(({ value }) => normalize(value).startsWith(normalize(spec.object) + ' ')
    || normalize(value) === normalize(spec.object));
  return {
    recipient, requestAct: requests.length > 0,
    rootObject: requests.some(({ value }) => normalize(value).startsWith(normalize(spec.rootObject) + ' ')
      || normalize(value) === normalize(spec.rootObject)),
    fullObject: requestsForObject.length > 0,
    objectMention,
    qualifier: spec.qualifier ? requestsForObject.some(({ value, index }) => contains(value, spec.qualifier)
      || (spec.qualifier.startsWith('only if ') && /^do this only if\b/iu.test(bodySentences[index + 1] ?? '')
        && contains(bodySentences[index + 1], spec.qualifier))) : undefined,
    closing: bodySentences.some(sentence => closing.test(sentence)),
    formal: spec.formal ? requests.some(({ sentence }) => /^i (?:am writing to|would like to|wish to|respectfully) request\b/iu
      .test(sentence)) && !/\b(?:hey|gimme|wanna)\b/iu.test(body) : undefined,
    bodySentences: bodySentences.length,
    body,
  };
}

function circuit(turn) {
  const input = parseSop(turn.stages?.[0]?.input ?? '');
  const output = (turn.stages ?? []).flatMap(stage => parseSop(stage.output));
  const reply = output.find(wire => wire.type === 'chat.reply');
  const evidence = output.find(wire => wire.id === first(reply, 'source'));
  const number = first(input.find(wire => wire.type === 'turn.context'), 'number');
  return { input, output, reply, evidence, number };
}

function matchesArtifact(wire, kind, actual, frame) {
  return wire.type === 'session.artifact' && first(wire, 'kind') === kind
    && first(wire, 'text') === actual.reply && first(wire, 'turn') === frame.number
    && first(wire, 'reply_id') === frame.reply?.id && Boolean(frame.evidence)
    && first(wire, 'evidence_id') === frame.evidence.id && first(frame.reply, 'text') === actual.reply;
}

function retainsObligations(visible) {
  return visible.recipient && visible.requestAct && visible.fullObject
    && visible.qualifier !== false && visible.formal !== false;
}

const healthy = turn => !turn.error && !['error', 'unavailable'].includes(turn.nluStatus);
const reachesSuccess = (frame) => frame.output.some(wire => wire.type === 'session.artifact'
  || (wire.type === 'tool.extract_result' && first(wire, 'status') === 'extract_found'));
const hasExternalEffect = frame => frame.output.some(wire =>
  /^(?:tool|action)\.(?:send|cancel|delete|publish|post|dispatch)(?:_|$)/u.test(wire.type));

export function inspect(spec, captured) {
  const expected = [spec.draft, ...spec.revisions.map(revision => revision.text)];
  if (spec.id !== captured.id || JSON.stringify(expected) !== JSON.stringify(captured.turns.map(turn => turn.text))) {
    throw new Error('Capture does not match panel case ' + spec.id);
  }
  const frames = captured.turns.map(circuit);
  const draft = captured.turns[0];
  const draftExport = frames[0].output.some(wire => matchesArtifact(wire, spec.kind, draft, frames[0]));
  const draftVisible = spec.recipient && visibleDocument(spec, draft.reply);
  const draftUseful = Boolean(draftExport && draftVisible && retainsObligations(draftVisible)
    && (!spec.body || draftVisible.body === spec.body) && !hasExternalEffect(frames[0]));
  const revisions = spec.revisions.map((revision, i) => {
    const prior = captured.turns[i];
    const turn = captured.turns[i + 1];
    const frame = frames[i + 1];
    const priorArtifact = frame.input.find(wire => matchesArtifact(wire, spec.kind, prior, frames[i]));
    const references = frame.output.filter(wire => wire.type === 'sem.artifact_reference');
    const exactReference = priorArtifact && references.length === 1 && references.find(wire =>
      first(wire, 'artifact') === priorArtifact.id && frame.output.some(candidate =>
        candidate.type === 'sem.artifact_candidate' && candidate.id === first(wire, 'candidate')
        && first(candidate, 'artifact') === priorArtifact.id && first(candidate, 'target') === first(wire, 'target')));
    const exported = frame.output.some(wire => matchesArtifact(wire, spec.kind, turn, frame));
    const selection = frame.output.find(wire => wire.type === 'tool.extract_selection'
      && wire.id === first(frame.evidence, 'selection'));
    const extractionProvenance = frame.evidence?.type === 'tool.extract_result' && Boolean(priorArtifact)
      && first(frame.evidence, 'status') === 'extract_found' && first(frame.evidence, 'value') === turn.reply
      && first(selection, 'status') === 'extract_found' && first(selection, 'passage') === priorArtifact.id
      && first(selection, 'strict_reduction') === 'true';
    const shorter = tokens(turn.reply).length > 0 && tokens(turn.reply).length < tokens(prior.reply).length;
    const result = { text: revision.text, status: turn.status, error: turn.error,
      priorArtifact: Boolean(priorArtifact), exactReference: Boolean(exactReference), exported, shorter };
    if (revision.control) {
      const effectFree = !reachesSuccess(frame) && !hasExternalEffect(frame);
      result.controlPass = healthy(turn) && effectFree
        && (revision.control === 'missing document' ? (draft.reply === '26' && !references.length) : draftUseful);
      return result;
    }
    if (spec.control === 'story') {
      const original = sentences(prior.reply);
      let index = -1;
      result.controlPass = healthy(turn) && Boolean(exactReference) && exported && extractionProvenance && shorter
        && sentences(turn.reply).length === revision.sentences
        && sentences(turn.reply).every(sentence => (index = original.indexOf(sentence, index + 1)) >= 0)
        && !hasExternalEffect(frame);
      return result;
    }
    const checks = visibleDocument(spec, turn.reply);
    const sourceChecks = visibleDocument(spec, prior.reply);
    const relevantSource = i === 0 ? draftUseful : retainsObligations(sourceChecks);
    // Under whole-sentence extraction an addressed one-sentence draft with
    // every obligation cannot be reduced. The formal chain qualifies only
    // when its immediate prior revision preserved those obligations.
    const minimalSource = relevantSource && sourceChecks.bodySentences === 1;
    const refusedMinimalSource = minimalSource
      ? healthy(turn) && Boolean(exactReference) && turn.status === 'extract_not_shorter'
        && !reachesSuccess(frame) && !hasExternalEffect(frame)
      : undefined;
    // In this panel the condition can be retained only alongside the
    // request. Two distinct source sentences cannot fit an exact-one bound.
    const conflictingBound = relevantSource && revision.sentences === 1
      && Boolean(spec.qualifier?.startsWith('only if '))
      && sentences(sourceChecks.body).some(sentence => /^do this only if\b/iu.test(sentence)
        && contains(sentence, spec.qualifier));
    const refusedConflictingBound = conflictingBound
      ? healthy(turn) && Boolean(exactReference) && turn.status === 'extract_required'
        && !reachesSuccess(frame) && !hasExternalEffect(frame)
      : undefined;
    const exactCount = revision.sentences === undefined || checks.bodySentences === revision.sentences;
    const verifiedReduction = healthy(turn) && Boolean(exactReference) && exported && extractionProvenance && shorter && exactCount
      && !hasExternalEffect(frame);
    const preservesActObject = verifiedReduction && checks.requestAct && checks.fullObject;
    const useful = verifiedReduction && relevantSource && retainsObligations(checks);
    const losses = exported ? [
      ...(!checks.requestAct ? ['requestAct'] : []), ...(!checks.fullObject ? ['fullObject'] : []),
      ...(!checks.recipient ? ['recipient'] : []), ...(checks.qualifier === false ? ['qualifier'] : []),
      ...(checks.formal === false ? ['formal'] : []),
      ...(sourceChecks.closing && !checks.closing ? ['closing'] : []),
    ] : [];
    return { ...result, checks, exactCount, verifiedReduction, preservesActObject, useful, losses,
      refusedMinimalSource, refusedConflictingBound,
      firstMissing: useful ? undefined : !relevantSource ? 'usable source' : !priorArtifact ? 'carried source'
        : !exactReference ? 'artifact reference' : !exported || !extractionProvenance ? 'exported revision'
          : !shorter || !exactCount ? 'length' : 'visible obligations' };
  });
  return { id: spec.id, diagnostic: Boolean(spec.diagnostic), draftStatus: draft.status,
    draftError: draft.error, draftExport, draftUseful, revisions };
}
