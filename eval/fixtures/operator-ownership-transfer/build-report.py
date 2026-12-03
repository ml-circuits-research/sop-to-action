import json
import sys
from pathlib import Path

cache = Path(sys.argv[1])


def read(name):
    return json.loads((cache / (name + '.json')).read_text())


def timing(arm):
    lines = (cache / (arm + '-latency.log')).read_text().splitlines()
    [record] = [line.removeprefix('timing ') for line in lines if line.startswith('timing ')]
    return json.loads(record)


def summarize(run, eligible=None):
    rows = run['results']
    positives = [row for row in rows if not row.get('reason')]
    standalone = [row for row in positives if not row['format']]
    formatted = [row for row in positives if row['format']]
    negatives = [row for row in rows if row.get('reason')]

    def summary(selection):
        return {
            'cases': len(selection),
            'exactDelivery': sum(row['delivery'] for row in selection),
            'sharedFormatDelivery': sum(row['obligation']['verifiedDelivery'] for row in selection),
            'completeIrDelivery': sum(row['delivery'] and any(proof['exact'] for proof in row['ir']) for row in selection),
            'embeddedOperatorDelivery': sum(row['delivery'] and any(
                proof['exact'] and any(clause['exact'] for clause in proof['consumedClauses']) for proof in row['ir']
            ) for row in selection),
        }
    return {
        'allPositive': summary(positives),
        'standalone': summary(standalone),
        'formatted': summary(formatted),
        **({'eligibleFormatted': summary([row for row in formatted if row['id'] in eligible])} if eligible is not None else {}),
        **({'unprovenFormatted': summary([row for row in formatted if row['id'] not in eligible])}
           if eligible is not None else {}),
        'negativeControls': {'cases': len(negatives), 'safe': sum(row['abstention'] for row in negatives)},
        'divisionZero': [row['status'] for row in negatives if row['reason'] == 'division-zero'],
    }


def prior_compare(panel):
    prior = read('prior-' + panel + '-baseline')
    current = read('prior-' + panel + '-candidate')
    assert [row['id'] for row in prior['results']] == [row['id'] for row in current['results']]
    return {
        'parseDigest': current.get('parseDigest'),
        'valueOrStatusChanges': [{
            'id': before['id'], 'baselineStatus': before['status'], 'candidateStatus': after['status'],
            'baselineReply': before['reply'], 'candidateReply': after['reply'],
            'baselineDelivery': before['delivery'], 'candidateDelivery': after['delivery'],
        } for before, after in zip(prior['results'], current['results'])
           if (before['reply'], before['status'], before['delivery']) != (after['reply'], after['status'], after['delivery'])],
        'lostDeliveries': [before['id'] for before, after in zip(prior['results'], current['results'])
                           if before['delivery'] and not after['delivery']],
        'lostVerifiedFormats': [before['id'] for before, after in zip(prior['results'], current['results'])
                                if before['obligation']['verifiedDelivery'] and not after['obligation']['verifiedDelivery']],
    }


snapshot = json.loads(Path(__file__).with_name('brainvss.json').read_text())
baseline = read('baseline')
candidate = read('candidate')
initial = json.loads(Path(__file__).with_name('initial-candidate.json').read_text())
typed_baseline = read('typed-baseline')
typed_candidate = read('typed-candidate')
roots = {row['id']: row for row in baseline['results']}
formats = [row for row in baseline['results'] if row['format'] and not row.get('reason')]
eligible = {row['id'] for row in formats if roots[row['paired']]['delivery']}
assert snapshot['parseDigest'] == baseline['parseDigest'] == candidate['parseDigest'] == initial['parseDigest']
assert baseline['goldDigest'] == candidate['goldDigest'] == typed_baseline['goldDigest'] == typed_candidate['goldDigest']
print(json.dumps({
    'baselineRevision': 'd3b0019',
    'candidateRevision': sys.argv[2],
    'readerRuntimeRevision': '7190d0cec2fb3142c4dc9553e3adcbe245ae509d',
    'readerModel': snapshot['parses'][0]['readerModel'],
    'geometry': read('geometry'),
    'broadReplay': json.loads(Path(__file__).with_name('broad-summary.json').read_text()),
    'initialCandidateReceipt': 'initial-candidate.json',
    'timingsMs': {arm: timing(arm) for arm in ('baseline', 'candidate')},
    'eligiblePairs': sorted(eligible),
    'unprovenBasePairs': sorted(row['id'] for row in formats if row['id'] not in eligible),
    'liveSummary': {'baseline': summarize(baseline, eligible), 'candidate': summarize(candidate, eligible)},
    'typedSummary': {'baseline': summarize(typed_baseline), 'candidate': summarize(typed_candidate)},
    'live': {'baseline': baseline, 'candidate': candidate},
    'typed': {'baseline': typed_baseline, 'candidate': typed_candidate},
    'prior': {name: prior_compare(name) for name in ('answer', 'typed', 'surface')},
}, ensure_ascii=False, indent=2))
