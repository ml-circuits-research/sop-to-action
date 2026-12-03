import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { attrFirst as a, attrValues as values } from '../../../src/core/sop.mjs';
import { graphRulePrimitive, parseGraphRules } from '../../../src/core/graph-rules.mjs';
import { compileWireProgram, createWireSession } from '../../../src/runtime/program.mjs';

const hash = text => createHash('sha256').update(text).digest('hex');
const supported = new Set([1, 4, 8, 16, 32, 63, 64]);
const args = process.argv.slice(2);
const options = { heads: 8, beforeSealOrder: false };
for (let index = 0; index < args.length; index += 1) {
  const flag = args[index];
  if (flag === '--heads') {
    options.heads = Number(args[++index]);
    if (!supported.has(options.heads)) throw new RangeError('Use --heads 1, 4, 8, 16, 32, 63, or 64');
  } else if (flag === '--before-seal-order') {
    options.beforeSealOrder = true;
  } else {
    throw new Error('Unknown stress argument ' + flag);
  }
}

function beforeSealOrder(source) {
  const lines = source.split('\n');
  const rules = lines.flatMap((line, index) => line.startsWith('@application.seal_anchor graph.rule ') ? [index] : []);
  if (rules.length !== 1) throw new Error('Expected exactly one seal selector overlay');
  const declaration = rules[0];
  let end = lines.findIndex((line, index) => index > declaration && line.startsWith('@'));
  if (end < 0) end = lines.length;
  const body = lines.slice(declaration + 1, end);
  const index = body.findIndex(line => line.includes('when="tool.action_source_anchor '));
  if (index < 0) throw new Error('No native anchor selectors in the seal rule');
  const anchors = body.slice(index, index + 2);
  const membership = body.slice(index + 2, index + 6);
  if (anchors.some(line => !line.includes('when="tool.action_source_anchor '))
    || membership.filter(line => line.includes('when="tool.action_layout_result ')).length !== 2
    || membership.filter(line => line.includes('when="exec.receipt ')).length !== 2) {
    throw new Error('Unexpected selector layout in the seal rule');
  }
  lines.splice(declaration + 1 + index, 6, ...membership, ...anchors);
  return lines.join('\n');
}

const { program, validator } = compileWireProgram(null);
const validation = program.find(part => part.stage.name === 'expression_validation');
if (!validation) throw new Error('The expression validation stage is required');
const source = validation.stage.ruleWorlds.map(world =>
  readFileSync(new URL('../../../knowledge/stages/' + world, import.meta.url), 'utf8')).join('\n');
const selectedSource = options.beforeSealOrder ? beforeSealOrder(source) : source;
if (options.beforeSealOrder) {
  validation.registry.set(validation.stage.entry, graphRulePrimitive(parseGraphRules(selectedSource), {
    maxFirings: validation.limits.maxFirings,
  }));
}

const words = Array.from({ length: options.heads }, (_, index) => 'piece' + index);
const payload = words.join(' ');
const prompt = 'Repeat “' + payload + '”.';
const syntax = [
  '@a syntax.clause form=imperative verb="Repeat" complement=$p0',
  ...words.map((word, index) => '@p' + index + ' syntax.nominal head=' + JSON.stringify(word)),
].join('\n');

const app = createWireSession({ program, validator, reader: { name: 'owned-head-stress' } });
const start = performance.now();
const result = await app.turn(prompt, { syntaxSopOverride: syntax, captureStages: true, captureOutputTypes: true });
const wallMs = performance.now() - start;
const { circuit } = result;
const scopes = circuit.byType('exec.receipt').filter(wire => a(wire, 'operation') === 'tool.verify_action_layout');
const native = circuit.byType('tool.action_layout_result').map(wire => {
  const receipt = scopes.find(candidate => a(candidate, 'activation') === a(wire, 'query')
    && values(candidate, 'writes').includes(wire.id));
  return {
    scope: a(receipt, 'scope'), id: wire.id, status: a(wire, 'status'),
    anchorCount: values(wire, 'anchor').length, valueCount: values(wire, 'value').length,
  };
});
const exactRawReply = result.reply === payload;
const expected = options.heads <= 63 ? 'exact_reply' : 'native_limit';
const verified = options.heads <= 63
  ? result.meta.status === 'found' && exactRawReply && native.length === 2
    && native.every(wire => wire.status === 'verified' && wire.anchorCount === options.heads + 1)
  : result.meta.status === 'unsupported' && !exactRawReply && native.length === 2
    && native.every(wire => wire.status === 'limit' && wire.anchorCount === 0)
    && circuit.byType('plan.text_goal').length === 0;
console.log(JSON.stringify({
  variant: options.beforeSealOrder ? 'before-seal-order' : 'installed',
  installedValidationSha256: hash(source),
  executedValidationSha256: hash(selectedSource),
  overlayScriptSha256: hash(readFileSync(new URL(import.meta.url), 'utf8')),
  heads: options.heads, wallMs, status: result.meta.status, expected, verified, exactRawReply, rawReply: result.reply,
  native,
  stages: result.stages.map(stage => ({
    name: stage.name, outputCount: stage.outputCount,
    graphFirings: stage.waves.flatMap(wave => wave.firings).reduce((count, firing) =>
      count + (Array.isArray(firing.evidence) ? firing.evidence.length : 0), 0),
  })),
}, null, 2));
if (!verified) process.exitCode = 1;
