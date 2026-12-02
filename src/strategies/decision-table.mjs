import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { extractFeatures } from '../features/extract.mjs';

const DEFAULT_DT_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.dt.schema.sop', import.meta.url));

function parseRuleMatcher(wire) {
  const f = {};
  const not = {};
  const min = {};
  const max = {};
  const args = {};

  for (const key of Object.keys(wire.attrs || {})) {
    const vals = attrValues(wire, key);
    if (key.startsWith('f.')) f[key.slice(2)] = vals;
    else if (key.startsWith('not.')) not[key.slice(4)] = vals;
    else if (key.startsWith('min.')) min[key.slice(4)] = Number(vals[0]);
    else if (key.startsWith('max.')) max[key.slice(4)] = Number(vals[0]);
    else if (key.startsWith('arg.')) args[key.slice(4)] = vals.length === 1 ? vals[0] : vals;
  }
  return { f, not, min, max, args };
}

function matchesConditions(matcher, features) {
  for (const [k, expected] of Object.entries(matcher.f)) {
    if (expected.includes('*')) continue;
    const actual = features[k];
    const actualArr = Array.isArray(actual) ? actual.map(String) : [String(actual)];
    if (!expected.some((v) => actualArr.includes(String(v)))) return false;
  }
  for (const [k, forbidden] of Object.entries(matcher.not)) {
    const actual = features[k];
    const actualArr = Array.isArray(actual) ? actual.map(String) : [String(actual)];
    if (forbidden.some((v) => actualArr.includes(String(v)))) return false;
  }
  for (const [k, bound] of Object.entries(matcher.min)) {
    const val = Number(features[k]);
    if (Number.isNaN(val) || val < bound) return false;
  }
  for (const [k, bound] of Object.entries(matcher.max)) {
    const val = Number(features[k]);
    if (Number.isNaN(val) || val > bound) return false;
  }
  return true;
}

/**
 * Wildcard & Group Decision-Table engine parsed from SOP Lang v1.1 wires (`dt.group` + `dt.rule`).
 * Drives the recursive circuit-rewriting loop until `plan.status=ready` or budget exhaustion.
 */
export class DecisionTableEngine {
  constructor(dtFiles = [], { schemaFiles = existsSync(DEFAULT_DT_SCHEMA) ? [DEFAULT_DT_SCHEMA] : [] } = {}) {
    this.groups = [];
    this.rules = [];
    this.rawWires = [];
    this.schemaValidator = schemaFiles.length ? new SchemaValidator(schemaFiles) : null;
    for (const file of dtFiles) this.loadSop(readFileSync(file, 'utf8'));
    if (this.schemaValidator && this.rawWires.length) {
      const check = this.schemaValidator.validate(this.rawWires, { strictUnknownTypes: true });
      if (!check.ok) {
        throw new Error(`Invalid decision-table schema violations: ${JSON.stringify(check.violations.slice(0, 5))}`);
      }
    }
    this.groups.sort((a, b) => b.priority - a.priority);
    this.rules.sort((a, b) => b.priority - a.priority);
  }

  loadSop(sopText) {
    const wires = parseSop(sopText);
    this.rawWires.push(...wires);
    for (const w of wires) {
      if (w.type === 'dt.group') {
        const matcher = parseRuleMatcher(w);
        this.groups.push({
          id: w.id,
          name: attrFirst(w, 'name'),
          phase: attrFirst(w, 'phase'),
          policy: attrFirst(w, 'policy', 'first_match'),
          priority: Number(attrFirst(w, 'priority', 50)),
          preOps: attrValues(w, 'pre_op'),
          postOps: attrValues(w, 'post_op'),
          matcher,
        });
      } else if (w.type === 'dt.rule') {
        const matcher = parseRuleMatcher(w);
        const ops = attrValues(w, 'op');
        // Pair each op with its arg.* overrides; when multiple ops share one rule, allow op-specific or shared args.
        this.rules.push({
          id: w.id,
          group: attrFirst(w, 'group'),
          name: attrFirst(w, 'name'),
          priority: Number(attrFirst(w, 'priority', 50)),
          weight: Number(attrFirst(w, 'weight', 1)),
          ops,
          args: matcher.args,
          rawAttrs: w.attrs,
          matcher,
        });
      }
    }
  }

  /** Run recursive circuit rewriting loop over the Blackboard. */
  async run(circuit, ctx) {
    // 24 waves, not 14 (docs/design/m8-plan-first.md): a request turn spends waves on goal
    // synthesis + one expansion per capability-tagged step before the question planner's waves.
    // The budget is per-turn and the loop still exits on `plan_status=ready` or no matching group.
    const maxWaves = ctx.maxWaves ?? 24;
    let waves = 0;

    while (waves < maxWaves) {
      const features = extractFeatures(circuit, ctx.session);
      if (features.plan_status === 'ready') break;

      const activeGroup = this.groups.find((g) => matchesConditions(g.matcher, features));
      if (!activeGroup) break;

      const candidates = this.rules.filter(
        (r) => r.group === activeGroup.name && matchesConditions(r.matcher, features),
      );
      if (!candidates.length) break;

      let chosenRules = [];
      if (activeGroup.policy === 'first_match') {
        chosenRules = [candidates[0]];
      } else if (activeGroup.policy === 'weighted_random') {
        const pick = ctx.rng.pickWeighted(candidates, (r) => r.weight);
        if (pick) chosenRules = [pick];
      } else {
        chosenRules = candidates;
      }

      waves += 1;
      const waveRecord = {
        wave: waves,
        phase: activeGroup.phase,
        group: activeGroup.name,
        rules: chosenRules.map((r) => r.name),
        featuresSnapshot: { ...features },
        ops: [],
      };

      const executeOp = async (opName, opArgs, ruleName) => {
        const fn = ctx.rewriters[opName];
        if (!fn) throw new Error(`Unknown rewriter op "${opName}" in rule "${ruleName}"`);
        const res = await fn({ circuit, args: opArgs, ctx, wave: waves, ruleName });
        waveRecord.ops.push({ op: opName, rule: ruleName, args: opArgs, summary: res?.summary || 'ok' });
      };

      for (const pre of activeGroup.preOps) {
        await executeOp(pre, {}, `${activeGroup.name}:pre`);
      }

      for (const rule of chosenRules) {
        // Support multi-op rules where repeated arg.* keys align or share defaults
        const multiArgs = expandRuleOpArgs(rule);
        for (let idx = 0; idx < rule.ops.length; idx++) {
          await executeOp(rule.ops[idx], multiArgs[idx], rule.name);
        }
      }

      for (const post of activeGroup.postOps) {
        await executeOp(post, {}, `${activeGroup.name}:post`);
      }

      circuit.recordTrace(waveRecord);
    }

    return { waves, features: extractFeatures(circuit, ctx.session) };
  }

  /** Export the compiled wildcard decision tables as readable Markdown for inspection. */
  exportMarkdownTable() {
    const lines = ['| Phase | Group (policy) | Rule | Priority | Conditions (`f.*` / `not.*` / `min/max`) | Actions (`op`) |',
      '| --- | --- | --- | ---: | --- | --- |'];
    const groupByName = new Map(this.groups.map((g) => [g.name, g]));
    for (const r of this.rules) {
      const g = groupByName.get(r.group);
      const conds = [
        ...Object.entries(r.matcher.f).map(([k, vs]) => `f.${k}=${vs.join('|')}`),
        ...Object.entries(r.matcher.not).map(([k, vs]) => `not.${k}=${vs.join('|')}`),
        ...Object.entries(r.matcher.min).map(([k, v]) => `min.${k}=${v}`),
        ...Object.entries(r.matcher.max).map(([k, v]) => `max.${k}=${v}`),
      ].join(', ') || '*';
      lines.push(`| ${g?.phase ?? '?'} | ${r.group} (${g?.policy ?? '?'}) | ${r.name} | ${r.priority} | \`${conds}\` | \`${r.ops.join(' -> ')}\` |`);
    }
    return lines.join('\n');
  }
}

function expandRuleOpArgs(rule) {
  const nOps = rule.ops.length;
  if (nOps <= 1) return [rule.args];
  const perOp = Array.from({ length: nOps }, () => ({}));
  for (const [k, v] of Object.entries(rule.args)) {
    if (Array.isArray(v) && v.length === nOps) {
      for (let i = 0; i < nOps; i++) perOp[i][k] = v[i];
    } else {
      for (let i = 0; i < nOps; i++) perOp[i][k] = v;
    }
  }
  return perOp;
}
