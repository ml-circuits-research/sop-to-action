import json
import sys
from pathlib import Path

cache = Path(sys.argv[1])

def read(name):
    return json.loads((cache / (name + '.json')).read_text())

def broad():
    cohorts = {}
    for name in ('fixed', 'wb', 'wildchat1', 'wildchat2', 'fresh'):
        before, after = (read(name + '.' + arm) for arm in ('baseline', 'after'))
        assert [row['id'] for row in before['results']] == [row['id'] for row in after['results']]
        changes = []
        for previous, current in zip(before['results'], after['results']):
            assert len(previous['transcript']) == len(current['transcript'])
            for left, right in zip(previous['transcript'], current['transcript']):
                assert left['user'] == right['user']
                if (left['assistant'], left['outcome']) != (right['assistant'], right['outcome']):
                    changes.append({'id': previous['id'], 'turn': left['n'], 'before': left['outcome'], 'after': right['outcome']})
        cohorts[name] = {
            'turns': before['summary']['turns'],
            'baselineComplete': before['summary']['stageProgress']['all']['complete'],
            'candidateComplete': after['summary']['stageProgress']['all']['complete'],
            'changedReplyOrStatus': changes,
        }
    return cohorts

before = read('baseline')
after = read('candidate.final')
roots = {row['id']: row for row in before['results']}
pairs = [row for row in before['results'] if row.get('format') and not row.get('reason') and row.get('paired')]
eligible = {row['id'] for row in pairs if roots[row['paired']]['delivery']}
def stratify(run, eligible_ids):
    rows = run['results']
    standalone = [row for row in rows if not row.get('reason') and not row.get('format')]
    formatted = [row for row in rows if not row.get('reason') and row.get('format')]
    negatives = [row for row in rows if row.get('reason')]
    def deliveries(selection):
        return {'cases': len(selection), 'exact': sum(row['delivery'] for row in selection),
                'sharedProof': sum(row['obligation']['verifiedDelivery'] for row in selection)}
    return {
        'standalone': deliveries(standalone),
        'formatted': deliveries(formatted),
        **({'eligibleFromBaselinePairs': deliveries([row for row in formatted if row['id'] in eligible_ids])}
           if eligible_ids is not None else {}),
        'negativeControls': {'cases': len(negatives), 'safe': sum(
            not row['exposedResult'] and not row['obligation']['verifiedDelivery'] for row in negatives)},
    }

def timings():
    result = {}
    for arm in ('baseline', 'candidate', 'typed-baseline', 'typed-candidate'):
        lines = (cache / (arm + '-latency.log')).read_text().splitlines()
        [line] = [line.removeprefix('timing ') for line in lines if line.startswith('timing ')]
        result[arm] = json.loads(line)
    return result

report = {
    'baselineRevision': '3a5bd3d',
    'candidateRevision': sys.argv[2],
    'readerRuntimeRevision': '7190d0cec2fb3142c4dc9553e3adcbe245ae509d',
    'readerModel': read('private/brainvss')['parses'][0]['readerModel'],
    'geometry': read('geometry.final'),
    'timingsMs': timings(),
    'broad': broad(),
    'eligiblePairs': sorted(eligible),
    'unprovenBasePairs': sorted(row['id'] for row in pairs if row['id'] not in eligible),
    'heldOut': {'baseline': before, 'candidateFixedReader': after},
    'stratified': {'baseline': stratify(before, eligible), 'candidate': stratify(after, eligible),
                   'typedBaseline': stratify(read('typed-baseline'), None),
                   'typedCandidate': stratify(read('typed-candidate.final'), None)},
    'typed': {'baseline': read('typed-baseline'), 'candidate': read('typed-candidate.final')},
    'developmentRetention': read('regressions/summary'),
}
print(json.dumps(report, indent=2, ensure_ascii=False))
