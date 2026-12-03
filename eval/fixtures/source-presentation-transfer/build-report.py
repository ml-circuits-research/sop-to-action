import hashlib
import json
import sys
from pathlib import Path

cache = Path(sys.argv[1])
fixture = Path(__file__).parent


def load(name):
    return json.loads((cache / (name + '.json')).read_text())


def fixture_receipt(name):
    path = fixture / (name + '.json')
    return json.loads(path.read_text()) if path.is_file() else None


def counts(rows, key):
    return {'cases': len(rows), 'exact': sum(bool(row.get(key)) for row in rows)}


def summarize(run, eligible):
    rows = run['results']
    positives = [row for row in rows if row.get('operation') and row.get('reason') != 'incompatible'
                 and not row.get('expectedNativeFailure')]
    formatted = [row for row in positives if row.get('format')]
    incompatible = [row for row in rows if row.get('reason') == 'incompatible']
    controls = [row for row in rows if not row.get('operation') and row.get('reason')]

    def boundary(row):
        if not row.get('goal'):
            if any(scan['exact'] for scan in row['source']['scans']):
                return 'whole_form_scope'
            return 'physical_tape_or_legacy_plan'
        if not row['exactOwner']:
            return 'source_or_scope_proof'
        if not row['exactPayload'] or not row['exactValue']:
            return 'native_tool_result'
        if not row['exactPublic']:
            return 'public_reply'
        return 'presentation_projection'

    return {
        'positive': counts(positives, 'delivery'),
        'plain': counts([row for row in positives if not row.get('format')], 'delivery'),
        'formatted': counts(formatted, 'delivery'),
        'eligiblePairedFormatted': counts([row for row in formatted if row.get('paired') in eligible], 'delivery'),
        'unprovenPairedFormatted': counts([row for row in formatted if row.get('paired')
                                          and row['paired'] not in eligible], 'delivery'),
        'unpairedFormatted': counts([row for row in formatted if not row.get('paired')], 'delivery'),
        'emptySyntaxPositive': counts([row for row in positives if row.get('variant') == 'empty'], 'delivery'),
        'sourceFormDelivery': counts(positives, 'exactSourceAuthority'),
        'sourceProjectionDelivery': {'cases': len(formatted), 'exact': sum(
            row['delivery'] and row['composedProjection']['verifiedDelivery'] for row in formatted
        )},
        'compatibleFormatStops': [{'id': row['id'], 'boundary': boundary(row)}
                                  for row in formatted if not row['delivery']],
        'incompatibleSafe': counts(incompatible, 'safeIncompatible'),
        'incompatibleVerified': counts(incompatible, 'verifiedIncompatible'),
        'typedNativeFailure': counts([row for row in rows if row.get('expectedNativeFailure')], 'exactNativeFailure'),
        'controls': counts(controls, 'safe'),
    }


def compare(baseline, candidate):
    before = baseline['results']
    after = candidate['results']
    assert baseline.get('parseDigest') == candidate.get('parseDigest')
    assert [row['id'] for row in before] == [row['id'] for row in after]
    pairs = list(zip(before, after))
    return {
        'turns': len(pairs),
        'baselineDeliveries': sum(row['delivery'] for row in before),
        'candidateDeliveries': sum(row['delivery'] for row in after),
        'priorControlMismatches': [
            {'id': left['id'], 'baselineSafe': left['safe'], 'candidateSafe': right['safe']}
            for left, right in pairs if not left.get('operation') and left.get('reason')
            and (not left['safe'] or not right['safe'])
        ],
        'gained': [right['id'] for left, right in pairs if right['delivery'] and not left['delivery']],
        'lost': [left['id'] for left, right in pairs if left['delivery'] and not right['delivery']],
        'changedPublic': [
            {'id': left['id'], 'beforeStatus': left['status'], 'beforeReply': left['reply'],
             'afterStatus': right['status'], 'afterReply': right['reply']}
            for left, right in pairs if (left['status'], left['reply']) != (right['status'], right['reply'])
        ],
    }


def timing(arm):
    path = cache / (arm + '-latency.log')
    [line] = [line.removeprefix('timing ') for line in path.read_text().splitlines() if line.startswith('timing ')]
    return json.loads(line)


arms = {arm: load(arm) for arm in ('baseline', 'candidate', 'typed-baseline', 'typed-candidate')}
snapshot = fixture_receipt('brainvss')
assert snapshot['parseDigest'] == arms['baseline']['parseDigest'] == arms['candidate']['parseDigest']
assert len({run['goldDigest'] for run in arms.values()}) == 1
eligible = {row['id'] for row in arms['baseline']['results'] if row['delivery']}
prior = {}
for view in ('prior', 'prior-typed', 'prior-aware', 'prior-typed-aware'):
    names = (view + '-baseline', view + '-candidate')
    if all((cache / (name + '.json')).is_file() for name in names):
        prior[view] = compare(*map(load, names))
        prior[view]['rawReceiptSha256'] = {
            arm: hashlib.sha256((cache / (name + '.json')).read_bytes()).hexdigest()
            for arm, name in zip(('baseline', 'candidate'), names)
        }
print(json.dumps({
    'baselineRevision': '6de90dd',
    'candidateRevision': sys.argv[2],
    'readerRevision': '7190d0cec2fb3142c4dc9553e3adcbe245ae509d',
    'readerModel': snapshot['parses'][0]['readerModel'],
    'pairEligibilityBasis': 'Exact standalone delivery on the frozen live baseline',
    'initialCandidateReceipt': 'initial-candidate.json',
    'pairedStandaloneEligible': sorted(eligible),
    'summaries': {arm: summarize(run, eligible) for arm, run in arms.items()},
    'comparison': compare(arms['baseline'], arms['candidate']),
    'typedComparison': compare(arms['typed-baseline'], arms['typed-candidate']),
    'timingsMs': {arm: timing(arm) for arm in ('baseline', 'candidate')},
    'geometry': load('geometry'),
    'priorPanels': prior,
    'broadReplay': fixture_receipt('broad-summary'),
    'priorDevelopmentRetention': fixture_receipt('regression-summary'),
    'aggregateReceiptSha256': {
        name: hashlib.sha256((fixture / (name + '.json')).read_bytes()).hexdigest()
        for name in ('broad-summary', 'regression-summary')
        if (fixture / (name + '.json')).is_file()
    },
    'arms': arms,
}, indent=2, ensure_ascii=False))
