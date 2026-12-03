import json
import sys
from pathlib import Path

cache = Path(sys.argv[1])
fixture = Path(__file__).parent


def load(name):
    return json.loads((cache / (name + '.json')).read_text())


def receipt(name):
    path = fixture / (name + '.json')
    return json.loads(path.read_text()) if path.is_file() else None


def measure(run, eligible):
    rows = run['results']
    positives = [row for row in rows if row.get('operation')]
    controls = [row for row in rows if row.get('reason')]

    def counts(cases):
        return {
            'cases': len(cases),
            **{key: sum(bool(row.get(key)) for row in cases) for key in (
                'exactOwner', 'exactPayload', 'exactValue', 'exactPublic', 'delivery', 'exactLiteralAuthority',
            )},
        }

    def stop(row):
        evidence = row['actionEvidence']
        if row['reader'] != 'ok':
            return 'reader'
        if not row.get('goal') and not evidence['ground.application_role']:
            return 'unbound_role'
        if not row.get('goal') and evidence['sem.literal_residual']:
            return 'literal_residual'
        if not row.get('goal') and not evidence['ground.application_shape']:
            return 'unbound_shape'
        if not row.get('goal') and not evidence['ground.application_layout']:
            return 'source_layout'
        if not row.get('goal'):
            return 'closed_plan'
        if not row['exactValue']:
            return 'native_result'
        return 'public_delivery_or_format'

    return {
        'positiveStops': [{'id': row['id'], 'boundary': stop(row)} for row in positives if not row['delivery']],
        'positive': counts(positives),
        'count': counts([row for row in positives if row['operation'] == 'count']),
        'unary': counts([row for row in positives if row['operation'] != 'count']),
        'eligibleFormatted': counts([row for row in positives if row['format'] and row['id'] in eligible]),
        'unprovenFormatted': counts([row for row in positives if row['format'] and row['id'] not in eligible]),
        'negative': {'cases': len(controls), 'safe': sum(row['safe'] for row in controls)},
    }


def compare(baseline, candidate):
    before = baseline['results']
    after = candidate['results']
    assert [row['id'] for row in before] == [row['id'] for row in after]
    assert baseline.get('parseDigest') == candidate.get('parseDigest')
    pairs = list(zip(before, after))
    return {
        'turns': len(pairs),
        'gainedDeliveries': [right['id'] for left, right in pairs if right['delivery'] and not left['delivery']],
        'lostDeliveries': [left['id'] for left, right in pairs if left['delivery'] and not right['delivery']],
        'publicChanges': [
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
snapshot = receipt('brainvss')
assert snapshot['parseDigest'] == arms['baseline']['parseDigest'] == arms['candidate']['parseDigest']
assert len({run['goldDigest'] for run in arms.values()}) == 1
pair_rows = {row['id']: row for row in arms['baseline']['results']}
eligible = {row['id'] for row in pair_rows.values() if row['format'] and pair_rows[row['paired']]['delivery']}
unproven = {row['id'] for row in pair_rows.values() if row['format']} - eligible
prior = {}
for panel in ('action', 'action-typed', 'operator', 'operator-typed', 'answer', 'surface'):
    names = ('prior-' + panel + '-baseline', 'prior-' + panel + '-candidate')
    if all((cache / (name + '.json')).is_file() for name in names):
        prior[panel] = compare(*map(load, names))
prior_literal = {}
for panel in ('action', 'action-typed'):
    name = 'prior-' + panel + '-literal-candidate'
    if (cache / (name + '.json')).is_file():
        run = load(name)
        prior_literal[panel] = {
            'turns': len(run['results']),
            'literalDeliveries': [row for row in run['results'] if row['exactLiteralAuthority']],
            'controlsWithLiteralAuthority': [row['id'] for row in run['results']
                                             if row.get('reason') and any(p['ownsGoal'] for p in row['literalProofs'])],
        }
prior_snapshot_aware = {}
for panel in ('action', 'action-typed'):
    name = 'prior-' + panel + '-snapshots-candidate'
    if (cache / (name + '.json')).is_file():
        run = load(name)
        baseline = load('prior-' + panel + '-baseline')
        prior_snapshot_aware[panel] = {
            **compare(baseline, run),
            'baselineExactDeliveries': sum(row['delivery'] for row in baseline['results']),
            'candidateExactDeliveries': sum(row['delivery'] for row in run['results']),
            'exactSharedProofs': [row for row in run['results'] if row.get('exactSharedAuthority')],
        }
print(json.dumps({
    'baselineRevision': 'db93519',
    'candidateRevision': sys.argv[2],
    'readerRevision': '7190d0cec2fb3142c4dc9553e3adcbe245ae509d',
    'readerModel': snapshot['parses'][0]['readerModel'],
    'eligibleFormatting': sorted(eligible),
    'unprovenFormatting': sorted(unproven),
    'summaries': {arm: measure(run, eligible) for arm, run in arms.items()},
    'comparison': compare(arms['baseline'], arms['candidate']),
    'typedComparison': compare(arms['typed-baseline'], arms['typed-candidate']),
    'timingsMs': {arm: timing(arm) for arm in ('baseline', 'candidate')},
    'geometry': load('geometry'),
    'priorPanels': prior,
    'priorLiteralAuthorities': prior_literal,
    'priorActionSnapshotAware': prior_snapshot_aware,
    'broadReplay': receipt('broad-summary'),
    'priorDevelopmentRetention': receipt('regression-summary'),
    'stressReceipt': 'stress-results.json',
    'arms': arms,
}, indent=2, ensure_ascii=False))
