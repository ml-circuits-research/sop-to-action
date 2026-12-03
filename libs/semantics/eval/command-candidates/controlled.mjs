const quote = JSON.stringify;
const nominal = (id, head, dependent) => '@' + id + ' syntax.nominal head=' + quote(head) +
  (dependent ? ' dependent=' + quote(dependent) : '');
const clause = (id, verb, complement, fields = '') => '@' + id + ' syntax.clause form=imperative verb=' +
  quote(verb) + ' complement=$' + complement + (fields ? ' ' + fields : '');
const relation = (id, from, to, marker) =>
  '@' + id + ' syntax.relation from=$' + from + ' to=$' + to + ' marker=' + quote(marker);
const command = (verb, object, fields) => [clause('command', verb, 'object', fields), nominal('object', object, 'the')];
const calibration = [...command('Calibrate', 'sensor'), relation('using', 'command', 'reference', 'with'),
  nominal('reference', 'block', 'the')];
const absent = [];

export const controlled = [
  {
    id: 'surface-and-direct-port', text: 'Deburr the bracket.',
    lines: command('Deburr', 'bracket'), ports: [['direct_complement', 'object']],
  },
  {
    id: 'unfamiliar-calibration-with-port', text: 'Calibrate the sensor with the block.',
    lines: calibration, ports: [['direct_complement', 'object'], ['prepositional_object', 'reference']],
  },
  {
    id: 'unfamiliar-calibration-residual', text: 'Calibrate the sensor with the block only after inspection.',
    lines: [...command('Calibrate', 'sensor', 'modifier="only after inspection"'), ...calibration.slice(2)],
    ports: [['direct_complement', 'object'], ['prepositional_object', 'reference']],
  },
  {
    id: 'caps-versus-lemma', text: 'DEBURR the bracket.',
    lines: command('DEBURR', 'bracket'), ports: [['direct_complement', 'object']],
  },
  {
    id: 'opaque-command', text: 'Zorbulate the plate.',
    lines: command('Zorbulate', 'plate'), ports: [['direct_complement', 'object']],
  },
  {
    id: 'source-head-mismatch', text: 'Deburr the bracket.',
    lines: command('Deburr', 'clamp'), ports: absent, withheld: true,
  },
  {
    id: 'independent-command-with-quoted-tail', text: 'Translate "Calibrate the sensor."',
    lines: [clause('command', 'Translate', 'payload'), nominal('payload', 'sensor', 'Calibrate the')],
    ports: [], form: 'opaque_tail',
  },
  {
    id: 'independent-command-with-colon-tail', text: 'Summarize: system status.',
    lines: [clause('command', 'Summarize', 'payload'), nominal('payload', 'status', 'system')],
    ports: [], form: 'opaque_tail',
  },
  {
    id: 'quoted-command', text: '“Calibrate the sensor.”',
    lines: command('Calibrate', 'sensor'), ports: absent, withheld: true,
  },
  {
    id: 'protected-supplied-text', text: 'Read this quote: Calibrate the sensor.',
    lines: command('Calibrate', 'sensor'), ports: absent, withheld: true,
  },
  {
    id: 'embedded-governed-command', text: 'I heard Calibrate the sensor.',
    lines: [...command('Calibrate', 'sensor'), '@report syntax.clause form=declarative verb="heard" subject=$speaker',
      nominal('speaker', 'I'), relation('embedding', 'report', 'command', 'heard')],
    ports: absent, withheld: true,
  },
  {
    id: 'negated-command', text: 'Do not calibrate the sensor.',
    lines: command('calibrate', 'sensor', 'negation="not"'), ports: absent, withheld: true,
  },
  {
    id: 'first-command-followed-by-sibling', text: 'Deburr the bracket. Calibrate the sensor.',
    lines: [...command('Deburr', 'bracket'), clause('second', 'Calibrate', 'second_object'),
      nominal('second_object', 'sensor', 'the')],
    ports: absent, withheld: true,
  },
  {
    id: 'command-is-sibling', text: 'Calibration is pending. Deburr the bracket.',
    lines: ['@statement syntax.clause form=declarative verb="is" subject=$state',
      nominal('state', 'Calibration'), ...command('Deburr', 'bracket')],
    ports: absent, withheld: true,
  },
  {
    id: 'explicit-subject', text: 'You calibrate the sensor.',
    lines: [...command('calibrate', 'sensor', 'subject=$person'), nominal('person', 'You')],
    ports: absent, withheld: true,
  },
  {
    id: 'source-verb-mismatch', text: 'Assess the bracket.',
    lines: command('Deburr', 'bracket'), ports: absent, withheld: true,
  },
  {
    id: 'no-current-reading', text: 'Deburr the bracket.',
    lines: [], ports: absent, withheld: true,
  },
];
