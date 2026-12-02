// These overrides replay a subset of the frozen text panel. They isolate the
// stage boundary by supplying syntax, including its attachment decisions.
const clause = (id, form, verb, object) =>
  '@' + id + ' syntax.clause form=' + form + ' verb=' + JSON.stringify(verb)
  + (object ? ' complement=$' + object : '');
const nominal = (id, phrase) => {
  const words = phrase.split(' ');
  const head = ' head=' + JSON.stringify(words.pop());
  return '@' + id + ' syntax.nominal' + head + words.map(word => ' dependent=' + JSON.stringify(word)).join('');
};
const relation = (id, from, to, marker) => '@' + id + ' syntax.relation from=$' + from + ' to=$' + to
  + (marker ? ' marker=' + JSON.stringify(marker) : '');

function request(verb, document, recipient, nounPhrases, markers) {
  return [
    clause('directive', 'imperative', verb, 'document'),
    nominal('document', document),
    nominal('recipient', recipient),
    relation('address', 'document', 'recipient', 'to'),
    relation('purpose', 'document', 'request'),
    clause('request', 'nonfinite', 'requesting', 'n0'),
    ...nounPhrases.map((phrase, i) => nominal('n' + i, phrase)),
    ...markers.map((marker, i) => relation('q' + i, 'n' + i, 'n' + (i + 1), marker)),
  ].join('\n');
}

export const controlled = new Map([
  ['note-from-source', request('Write', 'a note', 'Keira', ['the receipt', 'the repair shop'], ['from'])],
  ['email-with-feature', request('Draft', 'an email', 'Rowan', ['the cabinet', 'the glass doors'], ['with'])],
  ['email-in-place', request('Write', 'an email', 'Ellis', ['the parcel', 'the side locker'], ['in'])],
  ['letter-of-source', request('Draft', 'a letter', 'the records office', ['a copy', 'the inspection report'], ['of'])],
  ['email-nested-of-for', request('Draft', 'an email', 'the training office',
    ['a copy', 'the timetable', 'the ceramics course'], ['of', 'for'])],
  ['unresolved-qualifier', request('Write', 'an email', 'Nell', ['a pass', 'their room'], ['for'])],
]);
