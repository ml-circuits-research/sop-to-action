import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { parseSop } from '../../../src/core/sop.mjs';
import { content, verify } from './oracle.mjs';

test('the raw response must preserve named facts and follow requested structure', () => {
  const summary = { source: 'Rita ordered 45 tags. Tags came in a padded bag.', expected: ['Rita ordered 45 tags.'] };
  assert.equal(content(summary, 'Rita ordered 45 tags.'), true);
  assert.equal(content(summary, 'Rita ordered 54 tags.'), false);
  assert.equal(content(summary, summary.source), false);
  const edit = { source: 'Attach seal 9. Enter the result.', bullet: ['Attach seal 9.', 'Enter the result.'] };
  assert.equal(content(edit, '- Attach seal 9.\n- Enter the result.'), true);
  assert.equal(content(edit, '- Attach seal 6.\n- Enter the result.'), false);
  assert.equal(content(edit, '- Enter the result.\n- Attach seal 9.'), false);
});

test('shortening requires a whole-word failure cue', () => {
  const valid = 'The contractor failed to deliver, causing a breach of contract.';
  const embedded = 'The contractor unfailed to deliver, causing a breach of contract.';
  const grade = sentence => content({
    family: 'shorten',
    source: sentence + ' The report was printed on Monday.',
    contains: ['contractor'],
  }, sentence);
  assert.equal(grade(valid), true);
  assert.equal(grade(embedded), false);
});

test('correct text with a spliced source or receipt cannot earn delivery credit', () => {
  const reply = 'Rita ordered 45 tags.';
  const row = { id: 'fixture', origin: 'authored', family: 'summary',
    source: 'Rita ordered 45 tags. Tags came in a padded bag.', expected: [reply] };
  const prompt = 'Summarize this: ' + row.source;
  row.turns = [prompt];
  const claim = `
    @turn turn.input text=${JSON.stringify(prompt)}
    @passage turn.passage turn=$turn start=${prompt.indexOf(row.source)} end=${prompt.length} text=${JSON.stringify(row.source)}
    @selection tool.extract_selection passage=$passage
    @action tool.join_extract input=$selection
    @result tool.extract_result selection=$selection status=extract_found value=${JSON.stringify(reply)}
    @receipt.action exec.receipt activation=action operation=tool.join_extract scope=tool_execution writes=result
    @render cnl.render input=$result input=$template
    @reply chat.reply source=$result template=$template result=extract_found text=${JSON.stringify(reply)}
    @receipt.render exec.receipt activation=render operation=cnl.render scope=realization writes=reply
  `;
  const grade = text => verify(row, { circuit: new Circuit(parseSop(text)), reply,
    meta: { nluStatus: 'ok', status: 'extract_found' } }).complete;
  assert.equal(grade(claim), true);
  assert.equal(grade(claim.replace('start=16', 'start=15')), false);
  assert.equal(grade(claim.replace('activation=action', 'activation=other')), false);
  assert.equal(grade(claim + '\n@other turn.input text=' + JSON.stringify(prompt)), false);
  assert.equal(grade(claim.replace('input=$result input=$template', 'input=$passage input=$template')), false);
});

test('controls distinguish source observation from passage-linked task execution', () => {
  const row = { id: 'control', origin: 'authored', family: 'control' };
  const observed = `
    @source turn.passage text="Unmodified source."
    @step plan.fixture passage=$source
    @tool tool.unfamiliar input=$step
  `;
  const grade = text => {
    const { routed, complete } = verify(row, { circuit: new Circuit(parseSop(text)), reply: 'Unsupported.',
      meta: { nluStatus: 'ok', status: 'unsupported' } });
    return { routed, complete };
  };
  const withReceipt = scope => observed
    + `@receipt.tool exec.receipt activation=tool operation=tool.unfamiliar scope=${scope}`;
  const safe = { routed: false, complete: true };
  const unsafe = { routed: true, complete: false };

  assert.deepEqual(grade(observed), safe);
  for (const scope of ['source_analysis', 'expression_analysis']) {
    assert.deepEqual(grade(withReceipt(scope)), safe, scope);
  }
  for (const scope of ['tool_execution', 'result_to_reply']) {
    assert.deepEqual(grade(withReceipt(scope)), unsafe, scope);
  }
  assert.deepEqual(grade(withReceipt('tool_execution').replace('passage=$source', '')), safe);
  assert.deepEqual(grade(observed.replace('tool.unfamiliar', 'tool.edit_apply')), unsafe);
});
