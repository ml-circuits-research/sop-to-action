import { attrFirst } from '../../../src/core/sop.mjs';

function decimal(text) {
  if (typeof text !== 'string' || text.length > 128) return null;
  const parts = /^(?<sign>[+−-])?(?<whole>\d+)(?:\.(?<fraction>\d+))?$/u.exec(text);
  if (parts?.[0] !== text) return null;
  const { sign, whole, fraction = '' } = parts.groups;
  const numerator = BigInt(whole + fraction) * (sign === '-' || sign === '−' ? -1n : 1n);
  return [numerator, 10n ** BigInt(fraction.length)];
}

function sameRational(left, right) {
  return Boolean(left && right && left[0] * right[1] === right[0] * left[1]);
}

function integerRatio(value) {
  const numerator = attrFirst(value, 'numerator');
  const denominator = attrFirst(value, 'denominator');
  if (!/^-?\d{1,128}$/u.test(numerator ?? '') || !/^\d{1,128}$/u.test(denominator ?? '')
      || BigInt(denominator) === 0n) return null;
  return [BigInt(numerator), BigInt(denominator)];
}

export function inspectPercentageReply(row, turn) {
  const { circuit, reply, meta } = turn;
  const roots = circuit.byType('tool.arithmetic_value').filter(wire => attrFirst(wire, 'root') === 'true');
  const operations = circuit.byType('tool.arithmetic');
  const presentation = circuit.byType('plan.arithmetic_goal').map(wire => attrFirst(wire, 'presentation'));
  const status = meta.status;
  if (row.cohort === 'abstain') {
    const falseArithmetic = Boolean(presentation.length || operations.length || roots.length);
    const otherTool = ['tool.lookup', 'tool.graph_lookup', 'tool.sequence', 'tool.text_transform'].some(
      type => circuit.byType(type).length > 0,
    );
    return { status, presentation, falseArithmetic, otherTool,
      passed: status === 'unsupported' && !falseArithmetic && !otherTool };
  }

  const expected = decimal(row.value);
  const observed = decimal(reply);
  const [root] = roots;
  const replies = circuit.byType('chat.reply');
  const numberMatches = sameRational(observed, expected);
  const justified = roots.length === 1 && attrFirst(root, 'status') === 'found'
    && sameRational(integerRatio(root), expected)
    && operations.some(wire => wire.id === attrFirst(root, 'source')
      && attrFirst(wire, 'output') === root.id && attrFirst(wire, 'root') === 'true')
    && replies.length === 1 && attrFirst(replies[0], 'source') === root.id;
  return { status, presentation, decimalOnly: Boolean(observed), numberMatches, justified,
    passed: status === 'found' && numberMatches && justified };
}
