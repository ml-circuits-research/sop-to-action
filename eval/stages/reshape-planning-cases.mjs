import { readFileSync } from 'node:fs';
import { suppliedPlanningEvidence } from './supplied-directive-cases.mjs';

export const reshapePlanningCases = [];
const quote = JSON.stringify;
const wires = (...lines) => lines.flat().join('\n');
const methods = readFileSync(new URL('../../knowledge/preferences/defaults/reshape.sop', import.meta.url), 'utf8');
const route = '@call tool.reshape input=$step input=$goal input=$passage input=$turn input=$reshape.method.bullets';

function example(stage, id, input, expected = '') {
  reshapePlanningCases.push({ stage, id: [stage, 'reshape-planning', id].join('/'),
    family: 'reshape-planning', input, expected });
}

const bulletHeader = 'Reformat this report as two bullet points';
const paragraphHeader = 'Turn this numbered list into one paragraph';
const preservation = ' without changing the wording';
const bulletBody = 'The fog lifted. The second ferry departed.';
const paragraphBody = '1. The gate opened.\r\n2. Three visitors entered.';
const clause = verb => '@clause syntax.clause form=imperative verb=' + quote(verb) + ' complement=$object';
const bulletSyntax = [
  clause('Reformat'), '@object syntax.nominal head="report" dependent="this"',
  '@layout syntax.relation from=$clause to=$format marker="as"',
  '@format syntax.nominal head="points" dependent="two" dependent="bullet"',
];
const paragraphSyntax = [
  clause('Turn'), '@object syntax.nominal head="list" dependent="this" dependent="numbered"',
  '@layout syntax.relation from=$clause to=$format marker="into"',
  '@format syntax.nominal head="paragraph" dependent="one"',
];
const preserve = [
  '@without syntax.relation from=$clause to=$preserve marker="without"',
  '@preserve syntax.clause form=nonfinite verb="changing" complement=$words',
  '@words syntax.nominal head="wording" dependent="the"',
];
const context = (header, body) => [
  '@turn turn.input text=' + quote(header + ': ' + body),
  '@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=' + header.length
    + ' start=' + (header.length + 2) + ' end=' + (header.length + body.length + 2) + ' text=' + quote(body),
];
const planning = (header, syntax, body = bulletBody) => wires(context(header, body), syntax,
  suppliedPlanningEvidence(header, syntax, 'clause', 'reshape'));
const plan = (contract) => '@goal plan.reshape_goal source=$passage clause=$clause ' + contract;
const step = (contract, method) => '@step plan.reshape_step source=$passage goal=$goal method=$reshape.method.' + method + ' ' + contract;
const bullets = 'input_unit=sentence output_layout=bullet_lines count=2';
const paragraph = 'input_unit=numbered_line output_layout=single_paragraph';

example('syntax_to_plan', 'inherent-preservation', planning(bulletHeader, bulletSyntax), plan(bullets));
example('syntax_to_plan', 'explicit-preservation', planning(bulletHeader + preservation, [...bulletSyntax, ...preserve]), plan(bullets));
example('syntax_to_plan', 'exact-digit', planning('Reformat this report as exactly 2 bullet points', [
  ...bulletSyntax.slice(0, -1),
  '@format syntax.nominal head="points" dependent="exactly" dependent="2" dependent="bullet"',
]), plan(bullets));
example('syntax_to_plan', 'wrong-source-ordinal', planning('Reformat the second report as two bullet points', [
  bulletSyntax[0], '@object syntax.nominal head="report" dependent="the" dependent="second"', ...bulletSyntax.slice(2),
]));
example('syntax_to_plan', 'qualified-source', planning('Reformat this report about trade as two bullet points', [
  ...bulletSyntax, '@topic syntax.nominal head="trade"', '@about syntax.relation from=$object to=$topic marker="about"',
]));
example('syntax_to_plan', 'preserving-only-names-is-insufficient', planning(
  bulletHeader + ' without changing the names', [...bulletSyntax, ...preserve.slice(0, -1),
    '@words syntax.nominal head="names" dependent="the"'],
));
example('syntax_to_plan', 'required-simplification-remains-unresolved', planning(bulletHeader + ' and simplify it', [
  ...bulletSyntax, '@simplify syntax.clause form=imperative verb="simplify" complement=$it',
  '@it syntax.nominal head="it"', '@and syntax.coordination conjunction="and" conjunct=$clause conjunct=$simplify',
]));
example('syntax_to_plan', 'maximum-bullet-count-is-not-exact', planning(
  'Reformat this report as at most two bullet points', [
    ...bulletSyntax.slice(0, -1),
    '@format syntax.nominal head="points" dependent="at" dependent="most" dependent="two" dependent="bullet"',
  ],
));
example('syntax_to_plan', 'one-paragraph-from-several-lines', planning(paragraphHeader + preservation,
  [...paragraphSyntax, ...preserve], paragraphBody), plan(paragraph));
example('syntax_to_plan', 'numbered-layout-must-be-explicit', planning('Turn this list into one paragraph', [
  paragraphSyntax[0], '@object syntax.nominal head="list" dependent="this"', ...paragraphSyntax.slice(2),
], paragraphBody));
example('syntax_to_plan', 'numbered-layout-with-multiple-paragraphs', planning('Turn this numbered list into two paragraphs', [
  ...paragraphSyntax.slice(0, -1), '@format syntax.nominal head="paragraphs" dependent="two"',
], paragraphBody));

const bulletInput = wires(context(bulletHeader, bulletBody), bulletSyntax, plan(bullets));
const paragraphInput = wires(context(paragraphHeader, paragraphBody), paragraphSyntax, plan(paragraph));
example('plan_refinement', 'selects-counted-bullet-method', bulletInput, step(bullets, 'bullets'));
example('plan_refinement', 'paragraph-count-does-not-constrain-input-lines', paragraphInput, step(paragraph, 'paragraph'));
example('plan_refinement', 'paragraph-rejects-fabricated-unit-count',
  wires(context(paragraphHeader, paragraphBody), paragraphSyntax, plan(paragraph + ' count=1')));
example('plan_to_tool', 'routes-exact-goal-and-source', wires(bulletInput, methods, step(bullets, 'bullets')), route);
example('plan_to_tool', 'rejects-crossed-count', wires(bulletInput, methods, step(bullets.replace('2', '3'), 'bullets')));

const routed = wires(bulletInput, methods, step(bullets, 'bullets'), route);
const result = '@result tool.reshape_result invocation=$call step=$step source=$passage status=';
const lead = 'The fog lifted.';
const tail = 'The second ferry departed.';
const sourceStart = bulletHeader.length + 2;
const unit = (id, text, start, outputStart) =>
  '@' + id + ' tool.reshape_unit source=$passage source_start=' + start + ' source_end=' + (start + text.length)
  + ' output_start=' + outputStart + ' output_end=' + (outputStart + text.length) + ' text=' + quote(text);
const shaped = '- ' + lead + '\n- ' + tail;
const proof = [
  unit('first', lead, sourceStart, 2),
  unit('second', tail, sourceStart + lead.length + 1, lead.length + 5),
  result + 'reshape_found value=' + quote(shaped) + ' unit=$first unit=$second',
];
const nativeReceipt = '@receipt.call exec.receipt activation=call operation=tool.reshape scope=tool_execution writes=first writes=second writes=result';
const verify = '@verify tool.verify_span_map context=$span.map.bullets source=$passage turn=$turn result=$result'
  + ' invocation=$call receipt=$receipt.call unit=$first unit=$second'
  + ' input=$span.map.bullets input=$passage input=$turn input=$result input=$call input=$receipt.call input=$first input=$second';
const verificationReceipt = '@receipt.verify exec.receipt activation=verify operation=tool.verify_span_map scope=effect_verification writes=map';
const map = '@map tool.span_map_result invocation=$verify source=$passage result=$result status=';
example('effect_verification', 'all-ordered-payload-is-independently-verified', wires(routed, proof, nativeReceipt),
  '@map tool.span_map_result source=$passage result=$result status=verified unit=$first unit=$second');
const crossedProof = proof.map(wire => wire.startsWith('@second')
  ? wire.replace('source_start=' + (sourceStart + lead.length + 1), 'source_start=' + sourceStart)
  : wire);
example('effect_verification', 'crossed-source-occurrence-fails-verification', wires(routed, crossedProof, nativeReceipt),
  '@map tool.span_map_result source=$passage result=$result status=invalid');
const verifiedProof = wires(routed, proof, nativeReceipt, verify, verificationReceipt);
example('result_to_reply', 'verified-layout-result-renders-verbatim-value', wires(verifiedProof, map + 'verified unit=$first unit=$second'),
  '@render cnl.render input=$result input=$reshape.found');
example('result_to_reply', 'unverified-found-result-uses-typed-refusal', wires(verifiedProof, map + 'invalid'),
  '@render cnl.render input=$result input=$reshape.invalid');
example('result_to_reply', 'unverified-found-result-cannot-render-success', wires(routed, proof));
example('result_to_reply', 'count-mismatch-renders-no-source-excerpt',
  wires(routed, result + 'reshape_count_mismatch'), '@render cnl.render input=$result input=$reshape.count_mismatch');
example('result_to_reply', 'success-claim-requires-value-and-source-units', wires(routed, result + 'reshape_found'));

const recap = 'Reformat the report below as two bullet points';
const recapSyntax = [
  bulletSyntax[0] + ' modifier="below"',
  '@object syntax.nominal head="report" dependent="the"', ...bulletSyntax.slice(2),
];
example('syntax_to_plan', 'owned-selector-before-format', planning(recap, recapSyntax), plan(bullets));
example('syntax_to_plan', 'selector-after-format-is-not-source-owned',
  planning('Reformat the report as two bullet points below', recapSyntax));
example('syntax_to_plan', 'source-selector-with-unconsumed-modifier',
  planning('Reformat the report below briefly as two bullet points', [
    recapSyntax[0] + ' modifier="briefly"', ...recapSyntax.slice(1),
  ]));
example('syntax_to_plan', 'format-attached-wording-preservation', planning(bulletHeader + ' with the wording unchanged', [
  ...bulletSyntax, '@with syntax.relation from=$format to=$words marker="with"',
  '@words syntax.nominal head="wording" dependent="the" dependent="unchanged"',
]), plan(bullets));
example('syntax_to_plan', 'format-attached-wording-change-is-unconsumed', planning(bulletHeader + ' with the wording changed', [
  ...bulletSyntax, '@with syntax.relation from=$format to=$words marker="with"',
  '@words syntax.nominal head="wording" dependent="the" dependent="changed"',
]));

const relativeLayout = [
  clause('Reformat'), '@object syntax.nominal head="sentences" dependent="the"',
  '@relative_edge syntax.relation from=$object to=$relative marker="that"',
  '@relative syntax.clause form=declarative verb="follow"',
  '@layout syntax.relation from=$relative to=$format marker="as"', bulletSyntax[3],
  '@preserve_edge syntax.relation from=$relative to=$preserve',
  '@preserve syntax.clause form=nonfinite verb="keeping" modifier="unchanged" complement=$words',
  '@words syntax.nominal head="word" dependent="every"',
];
example('syntax_to_plan', 'source-relative-layout-and-preservation', planning(
  'Reformat the sentences that follow as two bullet points, keeping every word unchanged', relativeLayout,
), plan(bullets));
example('syntax_to_plan', 'source-relative-layout-extra-audience', planning(
  'Reformat the sentences that follow as two bullet points, keeping every word unchanged for apprentices', [
    ...relativeLayout, '@for syntax.relation from=$preserve to=$audience marker="for"',
    '@audience syntax.nominal head="apprentices"',
  ],
));

const originalWording = '@words syntax.nominal head="wording" dependent="the" dependent="original"';
const keep = '@keep syntax.clause form=imperative verb="keep" complement=$words';
const pair = '@group syntax.coordination conjunction="and" conjunct=$clause conjunct=$keep';
example('syntax_to_plan', 'coordinated-retention-requires-exact-effect', planning(
  bulletHeader + ' and keep the original wording', [...bulletSyntax, keep, originalWording, pair],
), plan(bullets));
const change = '@change syntax.clause form=imperative auxiliary="do" negation="not" verb="change" complement=$words';
const noWords = '@words syntax.nominal head="words" dependent="any"';
const changePair = pair.replace('conjunct=$keep', 'conjunct=$change');
example('syntax_to_plan', 'coordinated-negated-change-requires-exact-effect', planning(
  bulletHeader + ' and do not change any words', [...bulletSyntax, change, noWords, changePair],
), plan(bullets));
example('syntax_to_plan', 'positive-change-is-not-an-effect', planning(
  bulletHeader + ' and change any words', [
    ...bulletSyntax, change.replace(' auxiliary="do" negation="not"', ''), noWords, changePair,
  ],
));
example('syntax_to_plan', 'negative-change-with-extra-modifier-remains-open', planning(
  bulletHeader + ' and do not change any words today', [
    ...bulletSyntax, change + ' modifier="today"', noWords, changePair,
  ],
));
example('syntax_to_plan', 'alternative-action-is-not-a-required-effect', planning(
  bulletHeader + ' or keep the original wording', [
    ...bulletSyntax, keep, originalWording, pair.replace('conjunction="and"', 'conjunction="or"'),
  ],
));
example('syntax_to_plan', 'additional-action-prevents-partial-execution', planning(
  bulletHeader + ', keep the original wording, and simplify it', [
    ...bulletSyntax, keep, originalWording,
    '@simplify syntax.clause form=imperative verb="simplify" complement=$it', '@it syntax.nominal head="it"',
    pair + ' conjunct=$simplify',
  ],
));
const keeping = '@effect syntax.clause form=nonfinite verb="preserving" complement=$words';
const dependent = '@effect_edge syntax.relation from=$clause to=$effect';
example('syntax_to_plan', 'dependent-retention-closes-exact-wording', planning(
  bulletHeader + ', preserving exactly its wording', [
    ...bulletSyntax, keeping, dependent, '@words syntax.nominal head="wording" dependent="exactly" dependent="its"',
  ],
), plan(bullets));

// A distinct capability can read the same noun without licensing wording preservation.
const redactionPolicy = [
  '@redaction.profile sem.effect_policy property=redaction equivalence=redacted_payload'
    + ' property_class=$reshape.effect.properties retention_class=$redaction.verbs'
    + ' change_class=$reshape.effect.change negator_class=$reshape.effect.negators'
    + ' dependent_marker_class=$reshape.effect.dependent_markers',
  '@redaction.verbs graph.value_class member="redact" member="redacting"',
];
example('syntax_to_plan', 'foreign-effect-cannot-discharge-wording-coordination', wires(planning(
  bulletHeader + ' and redact the original wording',
  [...bulletSyntax, keep.replace('verb="keep"', 'verb="redact"'), originalWording, pair],
), redactionPolicy));
example('syntax_to_plan', 'foreign-effect-cannot-discharge-dependent-wording', wires(planning(
  bulletHeader + ', redacting the original wording',
  [...bulletSyntax, keeping.replace('verb="preserving"', 'verb="redacting"'), dependent, originalWording],
), redactionPolicy));
example('syntax_to_plan', 'declared-wording-effect-keeps-its-own-policy', wires(planning(
  bulletHeader + ' and keep the original wording', [...bulletSyntax, keep, originalWording, pair],
), redactionPolicy), plan(bullets));

const nestedHeader = 'Convert this report to a list of two bullet points';
const nestedSyntax = [
  clause('Convert'), bulletSyntax[1],
  '@layout syntax.relation from=$clause to=$format marker="to"',
  '@format syntax.nominal head="list" dependent="a"',
  '@nested syntax.relation from=$format to=$count marker="of"',
  '@count syntax.nominal head="points" dependent="two" dependent="bullet"',
];
example('syntax_to_plan', 'normal-list-quantity-uses-shared-count-grammar', planning(nestedHeader, nestedSyntax), plan(bullets));
example('syntax_to_plan', 'nested-role-cannot-be-borrowed-from-source', planning(nestedHeader, nestedSyntax.map(wire =>
  wire.startsWith('@nested') ? wire.replace('from=$format', 'from=$object') : wire)));
example('syntax_to_plan', 'nested-count-with-extra-unit-modifier-is-unresolved',
  planning('Convert this report to a list of two nested bullet points', nestedSyntax.map(wire =>
    wire.startsWith('@count') ? wire.replace('dependent="bullet"', 'dependent="nested" dependent="bullet"') : wire)));
example('syntax_to_plan', 'linked-quantity-and-independent-effect-compose',
  planning(nestedHeader + ' and keep the original wording', [...nestedSyntax, keep, originalWording, pair]), plan(bullets));

const ownerEdge = '@owner_edge syntax.relation from=$words to=$owner marker="of"';
const ownerNominal = (determiner, head) => '@owner syntax.nominal dependent=' + quote(determiner) + ' head=' + quote(head);
const ownershipSyntax = [...bulletSyntax, keep, originalWording, pair, ownerEdge];
const ownershipHeader = bulletHeader + ' and keep the original wording of ';
example('syntax_to_plan', 'effect-owner-grounded-as-current-supplied-source',
  planning(ownershipHeader + 'this passage', [...ownershipSyntax, ownerNominal('this', 'passage')]), plan(bullets));
example('syntax_to_plan', 'effect-owner-similar-spelling-is-not-identity',
  planning(ownershipHeader + 'the report', [...ownershipSyntax, ownerNominal('the', 'report')]));
example('syntax_to_plan', 'effect-owner-other-document-remains-unresolved',
  planning(ownershipHeader + 'the memo', [...ownershipSyntax, ownerNominal('the', 'memo')]));
example('syntax_to_plan', 'effect-owner-more-specific-document-remains-unresolved',
  planning(ownershipHeader + 'this paragraph', [...ownershipSyntax, ownerNominal('this', 'paragraph')]));
example('syntax_to_plan', 'effect-possessive-cannot-ignore-explicit-other-owner',
  planning(bulletHeader + ' and keep its wording of the memo', [
    ...bulletSyntax, keep, '@words syntax.nominal head="wording" dependent="its"', pair, ownerEdge, ownerNominal('the', 'memo'),
  ]));
example('syntax_to_plan', 'second-owner-edge-keeps-effect-unresolved',
  planning(ownershipHeader + 'this passage and of the memo', [
    ...ownershipSyntax, ownerNominal('this', 'passage'), '@other syntax.nominal head="memo" dependent="the"',
    '@other_edge syntax.relation from=$words to=$other marker="of"',
  ]));
example('syntax_to_plan', 'without-owner-must-also-resolve',
  planning(bulletHeader + preservation + ' of the memo', [
    ...bulletSyntax, ...preserve, ownerEdge, ownerNominal('the', 'memo'),
  ]));
example('syntax_to_plan', 'effect-qualifier-adjacency-cannot-erase-crossed-owner',
  planning(ownershipHeader + 'this passage', [
    ...ownershipSyntax.slice(0, -1), ownerEdge.replace('from=$words', 'from=$format'), ownerNominal('this', 'passage'),
  ]));
