const exploratoryIssues = new Map([
  ['empty_output', 'empty_output'],
  ['explicit_negative_output', 'negative_output'],
  ['expected_interruption', 'stage_interruption'],
  ['no_assessable_output', 'no_assessable_output'],
]);

const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function declaresEmptyControl(fixture) {
  if (fixture.resultPolicy === 'constraints' || fixture.resultPolicy === 'exploration') return false;
  const variants = fixture.variants ?? [{ expected: fixture.expected }];
  return variants.length > 0 && variants.every(({ expected }) => typeof expected === 'string' && !expected.trim());
}

function issueFor(fixture, receipt) {
  if (receipt.passed === false) {
    const failed = receipt.criteria?.find(check => check.status === 'fail');
    return {
      kind: 'symbolic_failure',
      check: failed?.id ?? 'evaluator_error',
      reason: failed?.reason ?? receipt.error ?? 'Case did not pass',
      evidence: failed?.evidence,
    };
  }
  const eligibility = receipt.subjectiveEligibility;
  if (fixture.resultPolicy !== 'exploration' || fixture.expectation !== 'positive') return null;
  const check = exploratoryIssues.get(eligibility?.reason);
  return check ? { kind: 'positive_exploration_observation', check, reason: eligibility.reason,
    evidence: eligibility.evidence } : null;
}

function addGroup(map, stage, kind, check) {
  const key = JSON.stringify([stage, kind, check]);
  if (!map.has(key)) map.set(key, { stage, kind, check, families: new Map() });
  return map.get(key);
}

/** Group real failing checks separately from observations made before a positive contract is frozen. */
export function summarizeDiagnostics(fixtures, receipts) {
  const denominators = {
    selected: receipts.length, symbolicFailures: 0, positiveExplorationObservations: 0,
    declaredEmptyControls: 0, passingEmptyControls: 0, emptyNegativeExplorationObservations: 0,
    exploration: { positive: 0, negative: 0, unspecified: 0 },
  };
  const selectedByFamily = new Map();
  const groups = new Map();
  const controls = new Map();
  function record(group, receipt, observation) {
    if (!group.families.has(receipt.family)) group.families.set(receipt.family, []);
    group.families.get(receipt.family).push({
      caseId: receipt.id, stageStatus: receipt.status, outputCount: receipt.outputCount,
      ...(observation?.reason && { reason: observation.reason.split('\n', 1)[0].slice(0, 240) }),
      ...(observation?.evidence !== undefined && { evidence: observation.evidence }),
    });
  }
  for (const [index, receipt] of receipts.entries()) {
    const fixture = fixtures[index];
    const key = JSON.stringify([receipt.stage, receipt.family]);
    if (!selectedByFamily.has(key)) selectedByFamily.set(key, { selected: 0, positiveExploration: 0 });
    const family = selectedByFamily.get(key);
    family.selected++;
    if (fixture.resultPolicy === 'exploration') {
      const expectation = Object.hasOwn(denominators.exploration, fixture.expectation) ? fixture.expectation : 'unspecified';
      denominators.exploration[expectation]++;
      if (expectation === 'positive') family.positiveExploration++;
      if (expectation === 'negative' && receipt.outputCount === 0) {
        denominators.emptyNegativeExplorationObservations++;
        record(addGroup(controls, receipt.stage, 'empty_control', 'negative_exploration_empty'), receipt);
      }
    }
    if (declaresEmptyControl(fixture)) {
      denominators.declaredEmptyControls++;
      if (receipt.passed && receipt.outputCount === 0) denominators.passingEmptyControls++;
      record(addGroup(controls, receipt.stage, 'empty_control', 'authored_empty'), receipt);
    }
    const issue = issueFor(fixture, receipt);
    if (!issue) continue;
    if (issue.kind === 'symbolic_failure') denominators.symbolicFailures++;
    else denominators.positiveExplorationObservations++;
    record(addGroup(groups, receipt.stage, issue.kind, issue.check), receipt, issue);
  }
  function format(grouped) {
    return [...grouped.values()].map(({ families, ...group }) => {
      const rows = [...families].map(([family, cases]) => {
        cases.sort((a, b) => compare(a.caseId, b.caseId));
        const totals = selectedByFamily.get(JSON.stringify([group.stage, family]));
        return {
          family, count: cases.length, ...totals,
          caseIds: cases.map(({ caseId }) => caseId),
          evidence: cases.slice(0, 3),
        };
      }).sort((a, b) => b.count - a.count || compare(a.family, b.family));
      return { ...group, count: rows.reduce((sum, row) => sum + row.count, 0), families: rows };
    }).sort((a, b) => b.count - a.count || compare(a.stage, b.stage) || compare(a.kind, b.kind) || compare(a.check, b.check));
  }
  return { denominators, groups: format(groups), emptyControls: format(controls) };
}
