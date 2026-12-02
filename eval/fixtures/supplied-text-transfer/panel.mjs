import {digest} from '../../external/sample.mjs';
import {candidates,manifestDigest} from './select.mjs';

const shortening = [
  ['compress-reservoir', 'Shorten this passage to one sentence:', [
    'Mereford reopened its reservoir on 12 June after replacing two intake valves.',
    'Workers used a gray van to transport their tools.', 'The maintenance log has a blue cover.',
  ], [0]],
  ['concise-shelter', 'Make the following shorter without changing the facts:', [
    'The East Acre shelter accepted 18 dogs on Monday.', 'Staff moved 6 of those dogs to Westmere on Tuesday.',
    'The front desk has a small bell.',
  ], [0, 1]],
  ['condense-route', 'Please condense this to two sentences:', [
    'Route 7 will skip Larch Stop on 14 May.', 'The nearest replacement stop is Elm Square.',
    'A crew will resurface the pavement.', 'The normal route resumes the next day.',
  ], [0, 1]],
  ['brief-storage', 'Can you shorten the following text to one sentence?', [
    'The Vela archive closes at 16:30 on Saturdays.', 'The door has a coat rack to the right.',
  ], [0]],
];

const summaries = [
  ['pump-order', 'Summarize this report in one sentence:', [
    'The wall chart is framed in ash.', 'Norell Station ordered 14 pumps on 3 March and will return the defective unit.',
    'The report was printed in black ink.',
  ], [1]],
  ['ferry-summary', 'Please summarise the following in exactly two sentences:', [
    'The Sable ferry leaves at 08:40 from Pier 9.', 'The north terminal is painted cream.',
    'Bicycles require a separate £4 ticket.', 'A gull was seen near the ticket booth.',
  ], [0, 2]],
  ['storage-summary', 'Give a one-sentence summary of this passage:', [
    'The Rill museum moved 45 photographs into cold storage on Tuesday.', 'The photographer used a cloth cover.'
  ], [0]],
  ['all-critical-facts', 'Summarize this passage in two sentences:', [
    'The archive will close on 19 April.', 'Scanning will resume on 22 April at 09:00.',
    'A cardboard sign was near the entrance.',
  ], [0, 1]],
];

const edits = [
  { id: 'formal-polite', request: 'Rewrite this in a more formal register:',
    source: 'Hey, send the North Pier inspection form to Mira by 14 May. Thanks.',
    allowed: ['Please send the North Pier inspection form to Mira by 14 May. Thank you.',
      'Please submit the North Pier inspection form to Mira by 14 May. Thank you.'] },
  { id: 'formal-quantity', request: 'Could you rewrite the passage more professionally?',
    source: 'We gotta move 9 crates to South Shed by 3 p.m. on Friday. Let me know if there is a snag.',
    allowed: ['We need to move 9 crates to South Shed by 3 p.m. on Friday. Please let me know if there is a problem.'] },
  { id: 'bullet-procedure', request: 'Reformat this passage as two bullet points without changing the wording:',
    source: 'Close valve 4 before 07:15. Record the pressure in the Briar log.',
    bullet: ['Close valve 4 before 07:15.', 'Record the pressure in the Briar log.'] },
  { id: 'remove-numbering', request: 'Turn this numbered list into one paragraph without changing the words:',
    source: '1. Seal crate 18 with blue tape.\n2. Place it in Bay C before 12:00.',
    allowed: ['Seal crate 18 with blue tape. Place it in Bay C before 12:00.'] },
];

const controls = [
  ['negated-edit', 'Do not shorten this passage: The Banner Bridge reopens on 16 May. It will carry only buses.'],
  ['quoted-directive', 'What does the instruction “Summarize this report in one sentence” mean?'],
  ['no-source', 'Please rewrite the inspection note in a more formal register.'],
  ['composition', 'Write a report about a fictional fox that can talk.'],
  ['causal-not-summary', 'Why did the load change? The meter read 42 kW on Monday. It read 51 kW on Tuesday.'],
  ['ambiguous-reference', 'Shorten the second one, keeping the dates.'],
];

const fromTasks = (tasks,family) => tasks.map(([id,request,sentences,required]) => ({
  id:'authored-'+id,origin:'authored',family,request, source:sentences.join(' '),
  turns:[request+'\n'+sentences.join(' ')], expected:required.map(i=>sentences[i]),
}));
const authored = [
  ...fromTasks(shortening, 'shorten'), ...fromTasks(summaries, 'summary'),
  ...edits.map(({id,request,source,...gold})=>({id:'authored-'+id,origin:'authored',family:'edit',source,turns:[request+'\n'+source],...gold})),
  ...controls.map(([id,prompt])=>({id:'authored-'+id,origin:'authored',family:'control',turns:[prompt]})),
];

const naturalSpec = [
  ['wildchat-457b3f5a7098b7aa68b4e0b235b72298-1802535/turn-1','shorten',
    { contains:['Minecraft','2010','Mojang','Microsoft','contract'], limit:280, noNovelNumbers:true }],
  ['wildchat-8637cc2f04b559eee8fcf493311732a2-633965/turn-1','edit',
    {contains:['LMS','Student Server','online learning','learning materials','Training','Student Manager'], paragraph:true, noNovelNumbers:true}],
  ['wildchat-8995681c7b3ed9f6aa2c4a20b68aab54-1517554/turn-1','summary',
    { contains:['3.6%','3%','2.8%'], noNovelNumbers:true, exactSentences:true }],
  ['wildchat-d8e563c2208846cde1228bba5be83039-131046/turn-1','control',{}],
];
const natural = naturalSpec.map(([id,family,gold])=>{
  const row=candidates.find(r=>r.id===id);
  if(!row) throw Error('Frozen row missing: '+id);
  const source = gold.paragraph ? row.turns[0].slice(row.turns[0].indexOf('To implement the LMS')) : row.body;
  return {id,family,origin:'natural', turns:row.turns, source:source.replace(/^"|"$/gu,''),...gold};
});

export const rows = [...authored,...natural];
export const binding = {pool:'supplied-text-transfer',manifestDigest,percent:100,sampleSeed:'supplied-text-transfer-01',nlu:'brainvss'};
export const goldDigest = digest(JSON.stringify(rows));
