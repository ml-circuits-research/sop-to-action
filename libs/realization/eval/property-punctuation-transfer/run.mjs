import { readFileSync } from 'node:fs';
import { attrFirst, attrValues } from '../../../kernel/src/sop.mjs';
import { createSynthesizer } from '../../../../src/index.mjs';

const panel = JSON.parse(readFileSync(new URL('./panel.json', import.meta.url), 'utf8'));
const synth = await createSynthesizer({ nluReader: { name: 'controlled-property-syntax' } });

function question({ relation, subject }) {
  const word = relation === 'author' ? 'Who' : 'What';
  const user = word + ' is the ' + relation + ' of ' + subject + '?';
  const syntax = [
    '@question syntax.clause form=interrogative verb="is" subject=$attribute complement=$who',
    '@who syntax.nominal head=' + JSON.stringify(word),
    '@attribute syntax.nominal dependent="the" head=' + JSON.stringify(relation),
    '@entity syntax.nominal head=' + JSON.stringify(subject),
    '@relation syntax.relation from=$attribute to=$entity marker="of"',
  ].join('\n');
  return { user, syntax };
}

async function score(fixture) {
  const { user, syntax } = question(fixture);
  const turn = await synth.createSession().turn(user, { syntaxSopOverride: syntax });
  const { circuit, reply } = turn;
  const [rendered] = circuit.byType('chat.reply');
  const statement = circuit.get(attrFirst(rendered, 'source'));
  const result = circuit.get(attrFirst(statement, 'result'));
  const step = circuit.get(attrFirst(result, 'step'));
  const goal = circuit.get(attrFirst(step, 'goal'));
  const edges = attrValues(result, 'evidence').map(id => circuit.get(id));
  const exact = wire => wire && ['subject', 'predicate', 'object']
    .every(field => attrFirst(wire, field) === fixture.edge[field]);
  const focused = circuit.byType('session.focus').some(wire => attrFirst(wire, 'kind') === 'property'
    && attrFirst(wire, 'entity') === fixture.subject && attrFirst(wire, 'attribute') === fixture.relation
    && attrFirst(wire, 'result_id') === result?.id);
  const linked = turn.meta.status === 'found' && statement?.type === 'cnl.property_statement'
    && result?.type === 'tool.result' && step?.type === 'plan.step' && goal?.type === 'plan.goal'
    && attrFirst(statement, 'value') === fixture.value && attrFirst(result, 'value') === fixture.value
    && attrFirst(goal, 'label') === fixture.subject && attrFirst(goal, 'relation') === fixture.relation
    && edges.length > 0 && edges.every(exact) && focused;
  const prefix = 'The ' + fixture.relation + ' of ' + fixture.subject + ' is ';
  const desired = prefix + fixture.value + (fixture.terminal ? '' : '.');
  return {
    id: fixture.id, relation: fixture.relation, terminal: fixture.terminal, linked,
    correct: linked && reply === desired,
    duplicateStop: linked && fixture.terminal && reply === desired + '.',
    status: turn.meta.status, reply, selectedTemplate: attrFirst(rendered, 'template'),
  };
}

function summarize(rows) {
  return {
    total: rows.length, linked: rows.filter(row => row.linked).length,
    correct: rows.filter(row => row.correct).length, duplicateStop: rows.filter(row => row.duplicateStop).length,
  };
}

try {
  const cases = [];
  for (const fixture of panel.cases) cases.push(await score(fixture));
  console.log(JSON.stringify({
    source: 'portable graph, exact controlled syntax',
    terminal: summarize(cases.filter(row => row.terminal)),
    controls: summarize(cases.filter(row => !row.terminal)),
    cases,
  }, null, 2));
} finally { await synth.close(); }
