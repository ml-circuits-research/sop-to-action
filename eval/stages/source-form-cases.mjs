import { readFileSync } from 'node:fs';
import { attrFirst, parseSop, formatSop } from '../../src/core/sop.mjs';
import { scanSource } from '../../src/runtime/source-scan.mjs';

const lines = (...values) => values.filter(Boolean).join('\n');
const text = 'Repeat “clover”.';
const quote = value => JSON.stringify(value);
const originalTurn = '@turn.input turn.input text=' + quote(text);
const [turn] = parseSop(originalTurn);
const [policy] = parseSop(readFileSync(new URL('../../knowledge/preferences/defaults/source-scan.sop', import.meta.url), 'utf8'));
function capture(id, stage) {
  const [query] = parseSop(`@${id} tool.scan_source turn=$turn.input policy=$${policy.id} input=$turn.input input=$${policy.id}`);
  const outputs = scanSource([turn, policy], query).add;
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
const expectedGoal = '@goal plan.text_goal source=$turn.input source_application=$application source_seal=$seal mode=repeat text="clover"';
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

export const sourceFormCases = cases;
