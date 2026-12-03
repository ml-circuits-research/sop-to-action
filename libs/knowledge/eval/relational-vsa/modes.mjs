import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SchemaValidator } from '../../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';

const config = new URL('../../../../knowledge/stages/relational-hint-mode/policy.sop', import.meta.url);
const validator = new SchemaValidator([new URL('../../../../knowledge/schema/data/relational-hint-mode.sop', import.meta.url)]);
export const modePolicySha256 = createHash('sha256').update(readFileSync(config)).digest('hex');

export function loadModePolicy() {
  const wires = parseSop(readFileSync(config, 'utf8'));
  const validation = validator.validate(wires, { strictUnknownTypes: true });
  if (!validation.ok) throw new TypeError('Invalid hint modes: ' + validation.violations[0]?.kind);
  const [panel, ...modes] = wires;
  const number = slot => Number(field(panel, slot));
  const policy = {
    panel: panel.id, packSha256: field(panel, 'pack_sha256'), seed: field(panel, 'seed'),
    sources: attrValues(panel, 'source'),
    calibrationStride: number('calibration_stride'), minimumCalibration: number('minimum_calibration'),
    evidenceLimit: number('evidence_limit'), k: attrValues(panel, 'k').map(Number),
    modes: modes.map(wire => ({ id: wire.id, use: field(wire, 'use'), direction: field(wire, 'direction'),
      maximumUnverified: Number(field(wire, 'maximum_unverified')) })),
  };
  assert.ok(policy.k.every(k => Number.isSafeInteger(k) && k > 0) && new Set(policy.k).size === policy.k.length);
  assert.ok(policy.modes.every(mode => mode.maximumUnverified >= 0 && mode.maximumUnverified < 1));
  return policy;
}

export function isCalibration(policy, scope, subject) {
  const digest = createHash('sha256').update(JSON.stringify([policy.seed, scope, subject])).digest().readUInt32LE();
  return digest % policy.calibrationStride === 0;
}

export function calibrate(records, mode, minimum) {
  const candidates = records.filter(row => row.ranked.length).sort((a, b) => b.ranked[0].score - a.ranked[0].score);
  let threshold = null;
  let wrong = 0;
  let emitted = 0;
  let unverified = 0;
  for (const [i, row] of candidates.entries()) {
    const [top] = row.ranked;
    wrong += Number(top.predicate !== row.target);
    const count = i + 1;
    if (candidates[count]?.ranked[0].score === top.score) continue;
    if (count >= minimum && wrong / count <= mode.maximumUnverified) {
      threshold = top.score;
      emitted = count;
      unverified = wrong;
    }
  }
  return { threshold, emitted, unverified };
}

export function proposalRecord(mode, source, subject, candidate, evidence) {
  assert.ok(evidence.training && evidence.training.source === source.name);
  assert.ok(evidence.context.every(witness => witness.source === source.name));
  return {
    mode: mode.id, use: mode.use, assertion: false, direction: mode.direction, subject, predicate: candidate.predicate,
    source: source.name, releaseSha256: source.releaseSha256, packSha256: source.packSha256, policy: source.policy,
    trainingPeers: candidate.trainingCount, trainingWitness: evidence.training, inputWitnesses: evidence.context,
  };
}

const quantile = (values, q) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? Number(sorted[Math.floor((sorted.length - 1) * q)].toFixed(4)) : 0;
};

export function summarizeArm(policy, source, rows, evidenceFor, timings) {
  const calibration = rows.filter(row => row.calibration);
  const test = rows.filter(row => !row.calibration);
  const summary = {
    targets: rows.length, withCandidates: rows.filter(row => row.ranked.length).length,
    crossTypeUnsupported: rows.filter(row => row.crossTypeUnsupported).length,
    hitAt: Object.fromEntries(policy.k.map(k => [k, rows.filter(row =>
      row.ranked.slice(0, k).some(item => item.predicate === row.target)).length])),
    calibrationTargets: calibration.length, testTargets: test.length, mode: {},
  };
  if (timings) summary.rankP50Ms = quantile(rows.map(row => row.ms), 0.5);
  for (const mode of policy.modes) {
    const rules = calibrate(calibration, mode, policy.minimumCalibration);
    const outcome = { calibration: rules, emitted: 0, abstained: 0, recovered: 0, unverified: 0,
      liveEmitted: 0, liveUnverified: 0, example: null };
    const latencies = [];
    for (const row of test) {
      const start = performance.now();
      const [top] = row.ranked;
      if (top && rules.threshold !== null && top.score >= rules.threshold) {
        const hint = proposalRecord(mode, source, row.subject, top, evidenceFor(row, top, false));
        outcome.emitted++;
        outcome.recovered += Number(top.predicate === row.target);
        outcome.unverified += Number(!row.truth.includes(top.predicate));
        outcome.example ??= hint;
      } else outcome.abstained++;
      latencies.push(row.ms + performance.now() - start);
      const [live] = row.live;
      if (live && rules.threshold !== null && live.score >= rules.threshold) {
        proposalRecord(mode, source, row.subject, live, evidenceFor(row, live, true));
        outcome.liveEmitted++;
        outcome.liveUnverified += Number(!row.truth.includes(live.predicate));
      }
    }
    if (timings) {
      outcome.queryP50Ms = quantile(latencies, 0.5);
      outcome.queryP95Ms = quantile(latencies, 0.95);
    }
    summary.mode[mode.id] = outcome;
  }
  return summary;
}
