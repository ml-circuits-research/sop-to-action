import { writeFileSync } from 'node:fs';
import { digest } from '../../../../eval/external/sample.mjs';

const saved = sop => ({ sop, status: 'parsed', candidateCount: 1 });
const description = entity => ({
  text: 'Describe ' + entity + '.',
  parse: saved('@request syntax.clause form=imperative verb="Describe" complement=$entity\n@entity syntax.nominal head="' + entity + '"\n'),
});
const supplied = entity => ({
  text: entity + ' is coastal.',
  parse: saved('@subject syntax.nominal head="' + entity + '"\n@statement syntax.clause form=declarative verb="is" subject=$subject complement=$property\n@property syntax.nominal head="coastal"\n'),
});
const gap = { text: 'Hello.', parse: saved('@greeting syntax.clause form=fragment discourse="Hello"\n') };
const ask = {
  text: 'What is its emblem?',
  parse: saved('@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question\n@question syntax.nominal head="What"\n@property syntax.nominal dependent="its" head="emblem"\n'),
};
const cases = [];
for (const [a, b] of [['Corsica', 'Sardinia'], ['Valencia', 'Bilbao'], ['Orkney', 'Shetland'], ['Normandy', 'Brittany']]) {
  const key = a.toLowerCase();
  cases.push(
    { id: key + '/user-a', prefix: [description(a)], current: ask, expected: [[a, 'user', 1]] },
    { id: key + '/user-b', prefix: [description(b)], current: ask, expected: [[b, 'user', 1]] },
    { id: key + '/missing', prefix: [gap], current: ask, expected: [] },
    { id: key + '/assistant-a', prefix: [{ ...gap, assistant: supplied(a) }], current: ask, expected: [[a, 'assistant', 1]] },
    { id: key + '/assistant-b', prefix: [{ ...gap, assistant: supplied(b) }], current: ask, expected: [[b, 'assistant', 1]] },
    { id: key + '/untyped-assistant', prefix: [{ ...gap, assistant: supplied(a).text }], current: ask, expected: [] },
    { id: key + '/wrong-speaker', prefix: [{ ...description(a), assistant: supplied(b) }], current: ask,
      history: 'assistant', expected: [[b, 'assistant', 1]] },
    { id: key + '/speaker-control', prefix: [{ ...description(a), assistant: supplied(b) }], current: ask,
      history: 'user', expected: [[a, 'user', 1]] },
    { id: key + '/speaker-precedence', prefix: [{ ...description(a), assistant: supplied(b) }], current: ask,
      expected: [[b, 'assistant', 1]] },
    { id: key + '/stale-user', prefix: [description(a), gap], current: ask, expected: [] },
  );
}
const source = JSON.stringify(cases, null, 2) + '\n';
writeFileSync(new URL('./controlled.json', import.meta.url), source);
writeFileSync(new URL('./controlled.sha256', import.meta.url), digest(source) + '  controlled.json\n');
