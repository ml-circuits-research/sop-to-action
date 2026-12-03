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
    positives = [row for row in rows if row.get('operation') and not row.get('expectedNativeFailure')]
    controls = [row for row in rows if row.get('reason')]
    invalid = [row for row in rows if row.get('expectedNativeFailure')]

    def counts(cases):
        return {
            'cases': len(cases),
            **{key: sum(bool(row.get(key)) for row in cases) for key in (
                'exactOwner', 'exactPayload', 'exactValue', 'exactPublic', 'delivery', 'exactSourceAuthority',
            )},
        }

    def boundary(row):
        scans = row.get('source', {}).get('scans', [])
        applications = row.get('source', {}).get('applications', [])
        if not row.get('goal'):
            if not any(scan.get('exact') for scan in scans):
                return 'before_verified_physical_tape'
            if not applications:
                return 'outside_source_form'
            if not any(check['exact'] for app in applications for check in app.get('rechecks', [])):
                return 'source_recheck_or_seal'
            return 'closed_plan'
        if not row['exactValue']:
            return 'native_tool_or_provenance'
        return 'public_reply_or_format'

    return {
        'readerOK': sum(row['reader'] == 'ok' for row in rows),
        'verifiedPhysicalTape': sum(any(scan.get('exact') for scan in row.get('source', {}).get('scans', []))
                                    for row in rows),
        'sourceFormCandidates': sum(bool(row.get('source', {}).get('applications')) for row in rows),
        'positiveStops': [{'id': row['id'], 'boundary': boundary(row)} for row in positives if not row['delivery']],
        'positive': counts(positives),
        'count': counts([row for row in positives if row['operation'] == 'count']),
        'unary': counts([row for row in positives if row['operation'] != 'count']),
        'emptySyntaxPositive': counts([row for row in positives if row.get('variant') == 'empty']),
        'eligibleFormatted': counts([row for row in positives if row['format'] and row['paired'] in eligible]),
        'unprovenFormatted': counts([row for row in positives if row['format'] and row['paired'] not in eligible]),
        'nativeInvalid': {'cases': len(invalid), 'exact': sum(row['exactNativeFailure'] for row in invalid),
                          'rows': [{key: row[key] for key in ('id', 'status', 'exactNativeFailure')} for row in invalid]},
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
eligible = {row['id'] for row in arms['baseline']['results'] if row['delivery']}
prior = {}
for panel in ('literal', 'literal-typed', 'action', 'action-typed', 'operator', 'operator-typed'):
    names = ('prior-' + panel + '-baseline', 'prior-' + panel + '-candidate')
    if all((cache / (name + '.json')).is_file() for name in names):
        prior[panel] = compare(*map(load, names))
updated_prior = {}
for panel in ('literal', 'literal-typed', 'action', 'action-typed'):
    names = ('prior-' + panel + '-source-baseline', 'prior-' + panel + '-source-candidate')
    if all((cache / (name + '.json')).is_file() for name in names):
        before, after = map(load, names)
        updated_prior[panel] = {
            **compare(before, after),
            'exactSourceDeliveries': [row for row in after['results'] if row.get('exactSourceAuthority')],
            'baselineAuditedTextDeliveries': sum(row['delivery'] for row in before['results']),
            'candidateAuditedTextDeliveries': sum(row['delivery'] for row in after['results']),
            'unsafeControlIds': [row['id'] for row in after['results'] if row.get('reason') and not row['safe']],
        }
print(json.dumps({
    'baselineRevision': '99cc180',
    'candidateRevision': sys.argv[2],
    'readerRevision': '7190d0cec2fb3142c4dc9553e3adcbe245ae509d',
    'readerModel': snapshot['parses'][0]['readerModel'],
    'eligibleFormattedRows': [row['id'] for row in arms['baseline']['results']
                              if row['format'] and row['paired'] in eligible],
    'unprovenFormattedRows': [row['id'] for row in arms['baseline']['results']
                              if row['format'] and row['paired'] not in eligible],
    'summaries': {arm: measure(run, eligible) for arm, run in arms.items()},
    'comparison': compare(arms['baseline'], arms['candidate']),
    'typedComparison': compare(arms['typed-baseline'], arms['typed-candidate']),
    'timingsMs': {arm: timing(arm) for arm in ('baseline', 'candidate')},
    'geometry': load('geometry'),
    'priorPanels': prior,
    'priorCurrentProvenance': updated_prior,
    'broadReplay': receipt('broad-summary'),
    'priorDevelopmentRetention': receipt('regression-summary'),
    'naturalEligibilityAudit': receipt('eligibility-audit'),
    'initialCandidateReceipt': 'initial-candidate.json',
    'arms': arms,
}, indent=2, ensure_ascii=False))
