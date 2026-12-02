const request = [
  '@turn turn.input text="Create a four-sentence outline."',
  '@clause syntax.clause form=imperative verb="Create" complement=$obj',
  '@obj syntax.nominal head="outline" dependent="a" dependent="four" dependent="sentence"',
  '@goal plan.artifact_goal source=$clause object=$obj artifact=outline',
].join('\n');

const bound = '@bound plan.output_bound goal=$goal source=$obj unit=sentence min=4 max=4';
const message = '@message cnl.unplanned_bound goal=$goal bound=$bound artifact=outline count=4';
const render = '@answer cnl.render input=$message input=$template.unplanned_bound';
const fallback = '@answer cnl.render input=$turn input=$template.unsupported';

export const unplannedBoundCases = [
  { id: 'result_to_reply/unplanned-bound/recognized-count-and-artifact',
    stage: 'result_to_reply', family: 'unplanned-bound', input: [request, bound].join('\n'),
    expected: [message, render].join('\n') },
  { id: 'result_to_reply/unplanned-bound/no-count',
    stage: 'result_to_reply', family: 'unplanned-bound', input: request, expected: fallback },
  { id: 'result_to_reply/unplanned-bound/conflicting-counts',
    stage: 'result_to_reply', family: 'unplanned-bound',
    input: [request, bound, '@other plan.output_bound goal=$goal source=$obj unit=sentence min=7 max=7'].join('\n'),
    expected: fallback },
  { id: 'realization/unplanned-bound/reply-cites-bound-message',
    stage: 'realization', family: 'unplanned-bound', input: [request, bound, message, render,
      '@template.unplanned_bound cnl.template status=unplanned_bound scope=output_bound pattern="You requested a sentence count of {count}. I could not build a plan for the requested {artifact}."'].join('\n'),
    expected: '@reply chat.reply result=unplanned_bound source=$message template=$template.unplanned_bound text="You requested a sentence count of 4. I could not build a plan for the requested outline."' },
];
