import { readFileSync } from 'node:fs';
import { formatSop, parseSop } from '../../src/core/sop.mjs';
import { suppliedPlanningEvidence } from './supplied-directive-cases.mjs';

export const concisionCases = [];
const quote = JSON.stringify;
const wires = (...parts) => parts.flat().join('\n');

function example(stage, name, input, expected = '', options = {}) {
  concisionCases.push({ id: [stage, 'concision', name].join('/'), stage, family: 'concision', input, expected, ...options });
}

const header = 'Polish this more concise';
const body = 'In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement.';
const shortened = 'To reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement.';
const clause = '@directive syntax.clause form=imperative verb="Polish" complement=$target modifier="concise"';
const target = '@target syntax.nominal head="more" dependent="this"';
const goal = '@goal plan.edit_goal source=$directive passage=$passage requirement=concision';
const source = (directive, syntax) => wires(
  '@turn turn.input text=' + quote(directive + ': ' + body),
  '@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=' + directive.length
    + ' start=' + (directive.length + 2) + ' end=' + (directive.length + 2 + body.length) + ' text=' + quote(body),
  syntax,
);
const planning = (directive, syntax) => wires(source(directive, syntax),
  suppliedPlanningEvidence(directive, syntax, 'directive', 'edit'));

example('syntax_to_plan', 'aligned-comparative', planning(header, [clause, target]), goal);
example('syntax_to_plan', 'negative-comparative', planning('Polish this less concise', [clause, target.replace('"more"', '"less"')]));
example('syntax_to_plan', 'unconsumed-audience', planning(header + ' for apprentices', [
  clause, target, '@audience syntax.nominal head="apprentices"',
  '@limit syntax.relation from=$directive to=$audience marker="for"',
]));
example('syntax_to_plan', 'explicit-purpose', planning('Edit this memo for concision', [
  '@directive syntax.clause form=imperative verb="Edit" complement=$memo',
  '@memo syntax.nominal head="memo" dependent="this"',
  '@purpose syntax.nominal head="concision"',
  '@for syntax.relation from=$directive to=$purpose marker="for"',
]), goal);

const defaults = parseSop(readFileSync(new URL('../../knowledge/preferences/defaults/edit.sop', import.meta.url), 'utf8'));
const method = '@step plan.edit_step goal=$goal passage=$passage method=$edit.concision policy=$edit.prose claim=partial_edit';
const base = wires(source(header, [clause, target]), goal);
const purposeIds = new Set(['edit.concision', 'edit.prose', 'edit.concision.purpose']);
const family = ['concession', 'daily', 'later', 'present', 'purpose', 'reason', 'reason_owing', 'topic'];
example('plan_refinement', 'selects-partial-concision-method', base,
  method + family.map(name => ' rule=$edit.concision.' + name).join(''));
example('plan_refinement', 'requires-eligible-method', base, '', { withoutDefaults: ['edit.concision'] });

const routed = wires(base, formatSop(defaults.filter(wire => purposeIds.has(wire.id))), method + ' rule=$edit.concision.purpose');
const scan = '@scan tool.edit_scan plan=$step passage=$passage policy=$edit.prose rule=$edit.concision.purpose'
  + ' input=$step input=$passage input=$edit.prose input=$edit.concision.purpose';
example('plan_to_tool', 'retains-installed-position-rule', routed, scan);

const span = '@span tool.edit_span passage=$passage rule=$edit.concision.purpose';
const startSpan = span + ' start=0 end=11 original="In order to" replacement="To"';
const changed = '@result tool.edit_result plan=$step passage=$passage status=changed span=$span text=' + quote(shortened);
example('tool_execution', 'sentence-start-only', wires(routed, scan), wires(startSpan, changed));

const inside = body.indexOf('in order to');
const interiorSpan = span + ' start=' + inside + ' end=' + (inside + 11) + ' original="in order to" replacement="to"';
const apply = scan.replace('@scan tool.edit_scan', '@apply tool.edit_apply') + ' status=ready span=$span input=$span';
example('tool_execution', 'forged-interior-span', wires(routed, interiorSpan, apply),
  '@result tool.edit_result plan=$step passage=$passage status=invalid',
  { absent: { result: ['span', 'text'] } });
example('result_to_reply', 'selects-partial-claim', wires(routed, startSpan, changed),
  '@render cnl.render input=$result input=$edit.partial');
