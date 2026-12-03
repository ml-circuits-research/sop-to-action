import { readFileSync } from 'node:fs';
import { attrFirst, parseSop, formatSop } from '../../src/core/sop.mjs';
import { scanSource } from '../../src/runtime/source-scan.mjs';

const lines = (...values) => values.filter(Boolean).join('\n');
const text = 'Repeat “clover”.';
const quote = value => JSON.stringify(value);
const originalTurn = '@turn.input turn.input text=' + quote(text);
const [turn] = parseSop(originalTurn);
const [policy] = parseSop(readFileSync(new URL('../../knowledge/preferences/defaults/source-scan.sop', import.meta.url), 'utf8'));
function capture(id, stage, input = turn) {
  const [query] = parseSop(`@${id} tool.scan_source turn=$turn.input policy=$${policy.id} input=$turn.input input=$${policy.id}`);
  const outputs = scanSource([input, policy], query).add;
  const [result] = outputs;
  const receipt = `@receipt.${id} exec.receipt activation=${id} scope=${stage} operation=tool.scan_source`
    + outputs.map(wire => ' writes=' + wire.id).join('');
  return { handoff: lines(formatSop([query, ...outputs]), receipt), result, outputs };
}
const first = capture('original', 'source_analysis');
const fresh = capture('fresh', 'expression_analysis');
const candidate = '@application sem.source_application turn=$turn.input result=$original.result form=$source.form.unary'
  + ' frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0';
const validation = lines(originalTurn, first.handoff, fresh.handoff, candidate);
const seal = '@seal ground.source_tape_seal turn=$turn.input result=$original.result recheck=$fresh.result'
  + ' query=$original input=$turn.input input=$source.delimiters.default policy=$source.delimiters.default'
  + ` input_text=${quote(text)} trailing_gap=\"\"`
  + ' region=$original.region.0 item=$original.item.0 item=$original.item.1 item=$original.item.2';
const tupleProofs = first.outputs.filter(wire => wire.type !== 'source.scan_result').map(wire => ({
  ...wire,
  id: 'seal.' + wire.id,
  type: wire.type === 'source.item' ? 'ground.source_item_seal' : 'ground.source_region_seal',
  attrs: { ...wire.attrs, origin: ['$' + wire.id] },
}));
const planning = lines(validation, seal, formatSop(tupleProofs));
const expectedGoal = '@goal plan.text_goal source=$turn.input source_application=$application source_seal=$seal source_first=$original.region.0 mode=repeat text="clover"';
const basePolicy = readFileSync(new URL('../../knowledge/preferences/defaults/action-application.sop', import.meta.url), 'utf8');
const layoutPolicy = readFileSync(new URL('../../knowledge/preferences/defaults/action-layout.sop', import.meta.url), 'utf8');
const sourceForms = readFileSync(new URL('../../knowledge/preferences/defaults/source-forms.sop', import.meta.url), 'utf8');
const cases = [];
function example(stage, name, input, expected) {
  cases.push({id: `${stage}/source-forms/${name}`, stage, family: 'source-forms', input, expected});
}

example('source_analysis', 'opaque-body-is-one-tape-item', originalTurn, lines(
  '@scan source.scan_result turn=$turn.input status=verified region=$body item=$command item=$literal item=$terminal',
  '@body source.literal_region turn=$turn.input text="clover" start=8 end=14 container_start=7 container_end=15',
  '@command source.item index=0 kind=word text="Repeat"',
  '@literal source.item index=1 kind=literal region=$body',
  '@terminal source.item index=2 kind=punct text="."',
));
example('syntax_to_semantics', 'source-form-without-reader-syntax', lines(originalTurn, first.handoff), candidate);
example('expression_validation', 'independent-recheck-attests-complete-tape',
  validation, lines(seal, formatSop(tupleProofs)));
example('expression_validation', 'changed-input-before-sealing-keeps-no-authority',
  validation.replace(originalTurn, '@turn.input turn.input text="Repeat “clover”. Translate it."'), '');
example('syntax_to_plan', 'closed-source-permits-a-goal-without-a-clause', planning, expectedGoal);
example('syntax_to_plan', 'missing-one-tape-proof-blocks-the-whole-form',
  lines(validation, seal, formatSop(tupleProofs.filter(wire => wire.id !== 'seal.original.item.1'))), '');
const equivalentForm = '@other.form sem.source_form frame=$action.repeat'
  + ' slot=$source.slot.command slot=$source.slot.object slot=$source.slot.terminal';
const equivalentProof = candidate.replace('@application ', '@other.application ').replace('form=$source.form.unary', 'form=$other.form');
example('syntax_to_plan', 'equivalent-complete-forms-share-one-goal',
  lines(planning, equivalentForm, equivalentProof),
  expectedGoal.replace('source_application=$application', 'source_application=$application source_application=$other.application'));
const conflictingForm = lines(
  '@other.map sem.action_port_map family=text operation=reverse first=$action.repeat.payload',
  '@other.frame sem.action_frame verb="repeat" object=$action.repeat.payload mapping=$other.map layout_policy=$action.layout.default',
  equivalentForm.replace('frame=$action.repeat', 'frame=$other.frame'),
);
const conflictingProof = equivalentProof.replace('frame=$action.repeat mapping=$action.repeat.ports operation=repeat',
  'frame=$other.frame mapping=$other.map operation=reverse');
example('syntax_to_plan', 'conflicting-complete-forms-produce-no-goal',
  lines(planning, conflictingForm, conflictingProof), '');
example('syntax_to_plan', 'additional-syntax-after-validation-blocks-current-tape',
  lines(planning, '@injected syntax.clause form=imperative verb="Translate"'), '');

example('plan_refinement', 'source-goal-retains-exact-payload',
  lines(planning, formatSop([policy]), basePolicy, layoutPolicy, sourceForms, expectedGoal),
  '@step plan.text_step goal=$goal mode=repeat text="clover"');

const answerPolicy = readFileSync(new URL('../../knowledge/preferences/defaults/answer-obligation.sop', import.meta.url), 'utf8');
const sourceAnswer = readFileSync(new URL('../../knowledge/preferences/defaults/source-answer.sop', import.meta.url), 'utf8');
const formattedText = 'Repeat “clover”. Answer in one word.';
const formattedTurn = '@turn.input turn.input text=' + quote(formattedText);
const [formattedRaw] = parseSop(formattedTurn);
const formattedFirst = capture('formatted_original', 'source_analysis', formattedRaw);
const formattedFresh = capture('formatted_fresh', 'expression_analysis', formattedRaw);
const replyItems = [3, 4, 5, 6, 7].map(i => ` item=$formatted_original.item.${i}`).join('');
const obligation = '@obligation sem.source_answer_obligation turn=$turn.input result=$formatted_original.result'
  + ' policy=$source.reply.standard kind=$answer.kind.word content_last=$formatted_original.item.1'
  + ' separator=$formatted_original.item.2' + replyItems;
const formattedCandidate = candidate.replaceAll('$original.', '$formatted_original.') + ' obligation=$obligation';
const formattedValidation = lines(formattedTurn, formattedFirst.handoff, formattedFresh.handoff, obligation, formattedCandidate);
const formattedSeal = '@seal ground.source_tape_seal turn=$turn.input result=$formatted_original.result recheck=$formatted_fresh.result'
  + ' query=$formatted_original input=$turn.input input=$source.delimiters.default policy=$source.delimiters.default'
  + ` input_text=${quote(formattedText)} trailing_gap="" region=$formatted_original.region.0`
  + Array.from({length: 8}, (_, i) => ` item=$formatted_original.item.${i}`).join('');
const formattedProofs = formattedFirst.outputs.filter(wire => wire.type !== 'source.scan_result').map(wire => ({
  ...wire,
  id: 'seal.' + wire.id,
  type: wire.type === 'source.item' ? 'ground.source_item_seal' : 'ground.source_region_seal',
  attrs: { ...wire.attrs, origin: ['$' + wire.id] },
}));
const formattedPlanning = lines(formattedValidation, formattedSeal, formatSop(formattedProofs));
const formattedGoal = expectedGoal.replaceAll('$original.', '$formatted_original.');
const scope = '@scope ground.source_answer_scope turn=$turn.input result=$formatted_original.result'
  + ' application=$application obligation=$obligation kind=$answer.kind.word seal=$seal'
  + ' content_last=$formatted_original.item.1 separator=$formatted_original.item.2' + replyItems;

example('syntax_to_semantics', 'reply-fragment-reuses-the-outside-tape',
  lines(formattedTurn, formattedFirst.handoff), lines(obligation, formattedCandidate));
example('expression_validation', 'formatted-source-tape-rechecks-both-fragments',
  lines(formattedValidation, answerPolicy, sourceAnswer), lines(formattedSeal, formatSop(formattedProofs)));
example('syntax_to_plan', 'formatted-source-still-requires-its-exact-partition',
  formattedPlanning, formattedGoal);
example('syntax_to_plan', 'crossed-reply-boundary-cannot-compile-the-content-alone',
  formattedPlanning.replace('separator=$formatted_original.item.2', 'separator=$formatted_original.item.3'), '');

const selectedGoal = formattedGoal + ' source_scope=$scope';
const refinement = lines(formattedPlanning, formatSop([policy]), basePolicy, layoutPolicy, sourceForms,
  answerPolicy, sourceAnswer, scope, selectedGoal);
const textStep = '@step plan.text_step goal=$goal mode=repeat text="clover"';
example('plan_refinement', 'source-format-authorization-retains-selected-partition', refinement, textStep);
example('plan_refinement', 'a-shifted-partition-invalidates-the-selected-goal',
  refinement.replace('separator=$formatted_original.item.2', 'separator=$formatted_original.item.3'), '');

const rawFound = '@raw tool.text_result step=$step status=found value="clover"';
const call = '@text_action tool.text_transform input=$step';
const callReceipt = '@receipt.text_action exec.receipt activation=text_action operation=tool.text_transform scope=tool_execution writes=raw';
const effectInput = lines(formattedPlanning, formatSop([policy]), basePolicy, layoutPolicy, sourceForms,
  sourceAnswer, scope, selectedGoal, textStep, call, callReceipt, rawFound);
example('effect_verification', 'composed-source-uses-the-shared-native-verifier', effectInput,
  '@verified tool.answer_projection_result source=$raw status=verified value="clover"');
example('effect_verification', 'a-crossed-tool-step-does-not-verify-the-same-word',
  effectInput.replace('goal=$goal mode=repeat text="clover"', 'goal=$goal mode=reverse text="clover"'), '');

const verification = lines(
  '@verify tool.verify_answer_projection source=$raw profile=$answer.profile.text mode=exact unit=word count=1 input=$raw input=$answer.profile.text',
  '@proof tool.answer_projection_result invocation=$verify source=$raw status=verified value="clover"',
  '@receipt.verify exec.receipt activation=verify operation=tool.verify_answer_projection scope=effect_verification writes=proof',
);
example('result_to_reply', 'composed-source-renders-only-verified-content', lines(effectInput, verification),
  '@render cnl.render input=$raw input=$answer.render_value input=$proof');
example('result_to_reply', 'a-projection-with-no-execution-receipt-cannot-render-plain-success',
  lines(effectInput.replace(callReceipt, ''), verification), '@render cnl.render input=$turn.input input=$answer.render_unmet');

export const sourceFormCases = cases;
