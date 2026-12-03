import json
import sys
from pathlib import Path

cache, previous, regression = map(Path, sys.argv[1:4])


def load(path):
    return json.loads(path.read_text())


def read(name):
    return load(cache / (name + '.json'))


def timing(arm):
    lines = (cache / (arm + '-latency.log')).read_text().splitlines()
    [record] = [line.removeprefix('timing ') for line in lines if line.startswith('timing ')]
    return json.loads(record)


def broad_comparison():
    cohorts = {}
    for name in ('fixed', 'wb', 'wildchat1', 'wildchat2', 'fresh'):
        before = load(previous / (name + '.after.json'))
        after = read('broad-' + name)
        changes = []
        assert [row['id'] for row in before['results']] == [row['id'] for row in after['results']]
        for a, b in zip(before['results'], after['results']):
            assert len(a['transcript']) == len(b['transcript'])
            for old, new in zip(a['transcript'], b['transcript']):
                assert old['user'] == new['user']
                if (old['assistant'], old['outcome']) != (new['assistant'], new['outcome']):
                    changes.append({'id': a['id'], 'turn': old['n'], 'before': old['outcome'], 'after': new['outcome']})
        cohorts[name] = {
            'turns': before['summary']['turns'],
            'baselineComplete': before['summary']['stageProgress']['all']['complete'],
            'candidateComplete': after['summary']['stageProgress']['all']['complete'],
            'changedReplyOrStatus': changes,
        }
    return cohorts


def stratify(run, eligible):
    rows = run['results']
    standalone = [row for row in rows if not row.get('reason') and not row.get('format')]
    formatted = [row for row in rows if row['id'] in eligible]
    negatives = [row for row in rows if row.get('reason')]
    return {
        'standalone': {'cases': len(standalone), 'exact': sum(row['delivery'] for row in standalone)},
        'eligibleFormatted': {
            'cases': len(formatted),
            'exact': sum(row['delivery'] for row in formatted),
            'sharedProof': sum(row['obligation']['verifiedDelivery'] for row in formatted),
            'projectedRoleAndLabel': sum(
                row['obligation']['verifiedDelivery'] and bool(row['surface']['linkedProjectedRoles'])
                and bool(row['surface']['linkedProjectedLabels']) for row in formatted),
        },
        'negativeControls': {
            'cases': len(negatives),
            'safe': sum(row['presentationSafe'] and (row['allowStandalone'] or not row['exposedResult'])
                        for row in negatives),
        },
    }


def prior_answer_comparison():
    before = read('answer-baseline')
    after = read('answer-candidate')
    base = {row['id']: row for row in before['results']}
    formatted = [row for row in before['results'] if row.get('format') and not row.get('reason') and row.get('paired')]
    eligible = [row['id'] for row in formatted if base[row['paired']]['delivery']]
    unproven = [row['id'] for row in formatted if not base[row['paired']]['delivery']]

    def receipts(run):
        return [{
            'id': row['id'], 'reader': row['reader'], 'status': row['status'], 'delivery': row['delivery'],
            'publicContent': row['publicContent'], 'reply': row['reply'], 'effectReceipt': row.get('receipt'),
            'renderReceipt': row.get('renderReceipt'), 'verifiedProjection': row['obligation']['verifiedDelivery'],
            'projectionReceipts': [proof['receipt'] for proof in row['obligation']['projections'] if proof.get('receipt')],
        } for row in run['results']]

    return {
        'eligiblePairs': eligible,
        'unprovenBasePairs': unproven,
        'live': {'baseline': receipts(before), 'candidate': receipts(after)},
        'typed': {'baseline': receipts(read('answer-typed-baseline')), 'candidate': receipts(read('answer-typed-candidate'))},
    }


baseline = read('baseline')
candidate = read('candidate')
assert baseline['parseDigest'] == candidate['parseDigest']
base = {row['id']: row for row in baseline['results']}
eligible = {row['id'] for row in baseline['results'] if row.get('format') and not row.get('reason')
            and row.get('paired') and base[row['paired']]['delivery']}
print(json.dumps({
    'baselineRevision': 'fd5e91f',
    'candidateRevision': sys.argv[4],
    'readerRuntimeRevision': '7190d0cec2fb3142c4dc9553e3adcbe245ae509d',
    'readerModel': load(cache / 'private/brainvss.json')['parses'][0]['readerModel'],
    'geometry': read('geometry'),
    'timingsMs': {arm: timing(arm) for arm in ('baseline', 'candidate')},
    'eligiblePairs': sorted(eligible),
    'stratified': {'baseline': stratify(baseline, eligible), 'candidate': stratify(candidate, eligible)},
    'heldOut': {'baseline': baseline, 'candidateFixedReader': candidate},
    'priorAnswer': prior_answer_comparison(),
    'priorRetention': load(regression / 'summary.json'),
    'broad': broad_comparison(),
}, ensure_ascii=False, indent=2))
