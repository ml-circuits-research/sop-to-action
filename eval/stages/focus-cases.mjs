const prior = '@previous session.focus kind=property relation=currency entity="Portugal" attribute="currency" turn=4';
const followup = [
  '@input turn.input text="And Sweden?"',
  '@source syntax.clause form=fragment discourse="And" complement=$country',
  '@country syntax.nominal head="Sweden"',
].join('\n');
const about = [
  '@input turn.input text="What about Sweden?"',
  '@source syntax.clause form=fragment complement=$what',
  '@what syntax.nominal head="What"',
  '@relation syntax.relation from=$source to=$country marker="about"',
  '@country syntax.nominal head="Sweden"',
].join('\n');
const property = '@goal plan.goal source=$source label="Sweden" relation=currency context=$previous property_source=$previous';
function example(stage, name, input, expected) {
  const family = stage === 'syntax_to_plan' ? 'followup-reference' : 'delivered-factual-focus';
  return { id: [stage, family, name].join('/'), stage, family, input, expected };
}
const seed = [
  '@clock turn.context number=5',
  '@s syntax.clause form=imperative verb="describe"',
  '@g plan.goal source=$s relation=description label="Sweden"',
  '@m plan.method operation=lookup limit=2',
  '@step plan.step goal=$g method=$m relation=description operation=lookup label="Sweden" limit=2',
].join('\n');
const result = '@r tool.result step=$step relation=description label="Sweden" ';
const found = '@f kb.record label="Sweden" relation=description value="A country." source=fixture source_id="ref"';
export const focusCases = [
  example('syntax_to_plan', 'and-carries-just-the-property', prior + '\n' + followup, property),
  example('syntax_to_plan', 'about-carries-just-the-property', prior + '\n' + about, property),
  example('syntax_to_plan', 'no-frame', followup, ''),
  example('syntax_to_plan', 'two-owners', prior + '\n' + prior.replace('@previous', '@other') + '\n' + about, ''),
  example('syntax_to_plan', 'quoted-fragment', prior + '\n' + followup.replace('And Sweden?', '“And Sweden?”'), ''),
  example('result_to_reply', 'export-actual-found-description', [seed, found, result + 'status=found value="A country." evidence=$f'].join('\n'),
    '@render cnl.render input=$r input=$template.value\n@focus session.focus turn=5 entity="Sweden" kind=description relation=description result_id="r"'),
  example('result_to_reply', 'missing-result-cannot-export', seed + '\n' + result + 'status=missing',
    '@render cnl.render input=$r input=$template.missing'),
];
