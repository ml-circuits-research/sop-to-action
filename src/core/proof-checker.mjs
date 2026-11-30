/**
 * Independent Proof Checker (inspired by SOP_Lang_v2/soplab/proof_checker.py).
 * Verifies every Horn-derived conclusion against ground facts, detects circular
 * justification chains, and assigns explicit Open-World epistemic status:
 *   - 'DIRECT': verified single ground attribute on a known entity
 *   - 'ENTAILED': verified multi-hop Horn derivation backed by valid premises
 *   - 'UNKNOWN': open-world absence (never fabricated)
 *   - 'REJECTED': broken or cyclic derivation rejected by independent verifier
 */
export function verifyProofTree(derivations = [], groundFactIndex = new Set()) {
  const byConclusionId = new Map(derivations.map((d) => [d.id, d]));
  const verifiedIds = new Set();
  const reports = [];

  function verifyNode(node, stack = new Set()) {
    if (!node || !node.id) return { ok: false, reason: 'missing_node' };
    if (verifiedIds.has(node.id)) return { ok: true, status: 'ENTAILED' };
    if (stack.has(node.id)) return { ok: false, reason: `cycle_at:${node.id}` };

    const premises = Array.isArray(node.premises) ? node.premises : [];
    if (!premises.length) return { ok: false, reason: `empty_premises:${node.id}` };

    const nextStack = new Set(stack);
    nextStack.add(node.id);

    for (const p of premises) {
      if (p.kind === 'ground') {
        const sig = `${String(p.entity).toLowerCase()}|${p.attr}|${String(p.val).toLowerCase()}`;
        if (!groundFactIndex.has(sig)) {
          return { ok: false, reason: `missing_ground_premise:${sig}` };
        }
      } else if (p.kind === 'derived') {
        const sub = byConclusionId.get(p.refId);
        const subRes = verifyNode(sub, nextStack);
        if (!subRes.ok) return subRes;
      } else {
        return { ok: false, reason: `unknown_premise_kind:${p.kind}` };
      }
    }

    verifiedIds.add(node.id);
    return { ok: true, status: 'ENTAILED' };
  }

  for (const d of derivations) {
    const check = verifyNode(d, new Set());
    reports.push({
      id: d.id,
      ruleId: d.ruleId,
      ok: check.ok,
      status: check.ok ? 'ENTAILED' : 'REJECTED',
      reason: check.reason || 'verified',
      conclusion: d.text,
      premiseCount: d.premises?.length || 0,
    });
  }

  return {
    allValid: reports.every((r) => r.ok),
    verifiedCount: reports.filter((r) => r.ok).length,
    rejectedCount: reports.filter((r) => !r.ok).length,
    reports,
  };
}
