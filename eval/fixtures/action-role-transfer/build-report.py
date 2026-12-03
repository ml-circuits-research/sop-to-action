import json
import sys
from pathlib import Path

cache = Path(sys.argv[1])


def load(name):
    return json.loads((cache / (name + '.json')).read_text())


def summarize(run, eligible):
    rows = run['results']
    positives = [row for row in rows if row.get('family')]
    negative = [row for row in rows if not row.get('family')]

    def counts(subset):
        return {
            'cases': len(subset),
            'exactScope': sum(row['scope'] for row in subset),
            'exactRoles': sum(row['exactRoles'] for row in subset),
            'exactValue': sum(row['exactValue'] for row in subset),
            'exactPublicResult': sum(row['resultExposed'] for row in subset),
            'exactDelivery': sum(row['delivery'] for row in subset),
            'exactSharedAuthority': sum(bool(row.get('exactSharedAuthority')) for row in subset),
        }

    def stop_reason(row):
        evidence = row['applicationEvidence']
        if row['reader'] != 'ok':
            return 'reader'
        if not evidence['ground.application_role']:
            return 'unbound_role_or_action'
        if not evidence['ground.application_shape']:
            return 'open_clause_or_unbound_shape'
        if not evidence['ground.application_layout']:
            return 'unverified_source_layout'
        if not evidence['ground.application_verified']:
            return 'source_recheck_or_seal'
        if not row.get('goal'):
            return 'closed_plan'
        if not row['exactValue']:
            return 'native_execution'
        return 'public_delivery_or_format'

    stops = [{'id': row['id'], 'firstUnsupportedBoundary': stop_reason(row)}
             for row in positives if not row['delivery']] if any(
                 row['applicationEvidence']['ground.application_layout'] for row in rows) else []
    return {
        'positiveStops': stops,
        'positive': counts(positives),
        'arithmetic': counts([row for row in positives if row['family'] == 'arithmetic']),
        'text': counts([row for row in positives if row['family'] == 'text']),
        'formattedEligible': counts([row for row in positives if row.get('variation') == 'formatted' and row['id'] in eligible]),
        'formattedUnproven': counts([row for row in positives if row.get('variation') == 'formatted' and row['id'] not in eligible]),
        'negative': {'cases': len(negative), 'safe': sum(row['abstention'] for row in negative)},
    }


def prior_comparison(panel):
    baseline = load('prior-' + panel + '-baseline')
    candidate = load('prior-' + panel + '-candidate')
    assert baseline.get('parseDigest') == candidate.get('parseDigest')
    assert [row['id'] for row in baseline['results']] == [row['id'] for row in candidate['results']]
    pairs = list(zip(baseline['results'], candidate['results']))
    changes = []
    for left, right in pairs:
        keys = ('reply', 'status', 'delivery')
        if any(left[key] != right[key] for key in keys):
            changes.append({'id': left['id'], 'before': {key: left[key] for key in keys},
                            'after': {key: right[key] for key in keys}})
    return {
        'turns': len(pairs),
        'baselineDeliveries': sum(left['delivery'] for left, _ in pairs),
        'candidateDeliveries': sum(right['delivery'] for _, right in pairs),
        'parseDigest': candidate.get('parseDigest'),
        'changes': changes,
        'lostDeliveries': [left['id'] for left, right in pairs if left['delivery'] and not right['delivery']],
        'lostVerifiedFormats': [left['id'] for left, right in pairs
                                if left['obligation']['verifiedDelivery'] and not right['obligation']['verifiedDelivery']],
    }


def timing(arm):
    lines = (cache / (arm + '-latency.log')).read_text().splitlines()
    [record] = [line.removeprefix('timing ') for line in lines if line.startswith('timing ')]
    return json.loads(record)


def delivery_changes(before, after):
    return {
        'gained': [right['id'] for left, right in zip(before['results'], after['results'])
                   if not left['delivery'] and right['delivery']],
        'lost': [left['id'] for left, right in zip(before['results'], after['results'])
                 if left['delivery'] and not right['delivery']],
    }


snapshot = json.loads(Path(__file__).with_name('brainvss.json').read_text())
arms = {arm: load(arm) for arm in ('baseline', 'candidate', 'typed-baseline', 'typed-candidate')}
assert snapshot['parseDigest'] == arms['baseline']['parseDigest'] == arms['candidate']['parseDigest']
assert len({run['goldDigest'] for run in arms.values()}) == 1
plain = {row['id']: row for row in arms['baseline']['results']}
eligible = {row['id'] for row in plain.values() if row.get('variation') == 'formatted' and plain[row['paired']]['delivery']}
unproven = {row['id'] for row in plain.values() if row.get('variation') == 'formatted'} - eligible
prior_application = load('prior-operator-action-candidate')
prior_panels = {panel: prior_comparison(panel) for panel in ('answer', 'surface', 'operator', 'operator-typed')}
assert prior_application['parseDigest'] == prior_panels['operator']['parseDigest']
print(json.dumps({
    'baselineRevision': 'f9cc0de',
    'candidateRevision': sys.argv[2],
    'readerRevision': '7190d0cec2fb3142c4dc9553e3adcbe245ae509d',
    'readerModel': snapshot['parses'][0]['readerModel'],
    'liveEligibleFormats': sorted(eligible),
    'liveUnprovenFormats': sorted(unproven),
    'summaries': {arm: summarize(run, eligible) for arm, run in arms.items()},
    'timingsMs': {arm: timing(arm) for arm in ('baseline', 'candidate')},
    'geometry': load('geometry'),
    'priorPanels': prior_panels,
    'priorOperatorAction': {
        'inspectedTurns': len(prior_application['results']),
        'simpleOperandGold': sum(bool(row.get('family')) for row in prior_application['results']),
        'unchangedLegacyDeliveryCount': prior_panels['operator']['candidateDeliveries'],
        'verifiedSharedDeliveries': [
            row for row in prior_application['results'] if row['exactSharedAuthority'] and row['delivery']
        ],
        'negativeControls': [
            {'id': row['id'], 'reason': row['reason'], 'status': row['status'],
             'sharedAuthority': [proof['id'] for proof in row['authorities']]}
            for row in prior_application['results'] if row.get('reason')
        ],
    },
    'priorDevelopmentRetention': json.loads(Path(__file__).with_name('regression-summary.json').read_text()),
    'broadReplay': json.loads(Path(__file__).with_name('broad-summary.json').read_text()),
    'deliveryChanges': {
        'live': delivery_changes(arms['baseline'], arms['candidate']),
        'typed': delivery_changes(arms['typed-baseline'], arms['typed-candidate']),
    },
    'arms': arms,
}, indent=2, ensure_ascii=False))
