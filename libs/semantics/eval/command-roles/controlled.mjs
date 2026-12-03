import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSop } from '../../../kernel/src/sop.mjs';

export function readEnglishInputs(file) {
  const markdown = readFileSync(new URL(file, import.meta.url), 'utf8');
  return new Map(markdown.split(/^## /mu).slice(1).map(section => {
    const blocks = /^(.*?)\n\n### Context\n(.*?)^### Request\n(.*)(?![\s\S])/msu.exec(section);
    assert.ok(blocks, 'Each controlled family declares Context and Request');
    const [, name, context, request] = blocks;
    assert.ok(request.trim(), name + ' must supply a request');
    return [name, { context: context.trim(), request: request.trim() }];
  }));
}

const templates = readEnglishInputs('./controlled.md');

const vocabulary = [
  ['package', 'depot', 'scanner', 'annex', 'model', 'parcel', 'report', 'French', 'PDF'],
  ['crate', 'warehouse', 'reader', 'dock', 'sample', 'pallet', 'proposal', 'Spanish', 'HTML'],
  ['folder', 'archive', 'meter', 'office', 'proof', 'envelope', 'document', 'German', 'JSON'],
  ['carton', 'station', 'probe', 'terminal', 'prototype', 'box', 'article', 'Italian', 'Markdown'],
  ['ticket', 'queue', 'terminal', 'inbox', 'template', 'alert', 'script', 'Arabic', 'XML'],
  ['plate', 'workshop', 'gauge', 'bench', 'specimen', 'bracket', 'manual', 'Japanese', 'DOCX'],
  ['sample', 'lab', 'timer', 'cabinet', 'standard', 'tube', 'summary', 'Portuguese', 'CSV'],
  ['widget', 'plant', 'sensor', 'shed', 'fixture', 'part', 'letter', 'Korean', 'WebP'],
  ['record', 'registry', 'console', 'vault', 'entry', 'log', 'memo', 'Greek', 'JPEG'],
  ['drawing', 'studio', 'tablet', 'gallery', 'sketch', 'poster', 'excerpt', 'English', 'PNG'],
];

function request(text, verb, object = 'item', relations = [], extra = '') {
  const sop = verb ? [
    '@command syntax.clause form=imperative verb=' + JSON.stringify(verb) + ' complement=$' + object + extra,
    ...relations.map(([id, marker, owner = 'command']) =>
      '@marker.' + id + ' syntax.relation from=$' + owner + ' to=$' + id + ' marker=' + JSON.stringify(marker)),
  ] : [];
  return { text, parse: { sop: sop.join('\n'), status: sop.length ? 'parsed' : 'no_parse', candidateCount: Number(Boolean(sop.length)) } };
}

const preposition = 'prepositional_object';
const direct = 'direct_complement';
const requirement = (frame, role, kind, extra = '') =>
  '@fixture.' + frame + '.' + role + ' sem.command_role_requirement frame=$fixture.' + frame +
  ' role=' + role + ' port_kind=' + kind + extra;
const frame = verb => '@fixture.' + verb + ' sem.command_frame verb=' + JSON.stringify(verb);
const marker = value => ' marker=' + JSON.stringify(value);
const bound = (name, roles, open = []) => ({ frames: [name], roles, open });
const none = { frames: [], roles: {}, open: [] };
const route = (roles, open) => bound('fixture.route', roles, open);

function tests(words) {
  const { instrument, reference } = words;
  const catalog = parseSop([
    frame('route'),
    requirement('route', 'theme', direct),
    requirement('route', 'destination', preposition, marker('to')),
    requirement('route', 'instrument', preposition, marker('with')),
    frame('inspect'),
    requirement('inspect', 'theme', direct),
    requirement('inspect', 'instrument', preposition, marker('with')),
    frame('compare'),
    '@fixture.instrument.class sem.command_head_class member=' + JSON.stringify(instrument),
    '@fixture.reference.class sem.command_head_class member=' + JSON.stringify(reference),
    requirement('compare', 'theme', direct),
    requirement('compare', 'instrument', preposition, marker('with') + ' head_class=$fixture.instrument.class'),
    requirement('compare', 'reference', preposition, marker('with') + ' head_class=$fixture.reference.class'),
  ].join('\n'));

  return [
    ['Transfer', ['Route', 'item', [['destination', 'to'], ['instrument', 'with']]],
      route({ theme: 'item', destination: 'destination', instrument: 'instrument' })],
    ['Destination before item', ['Route', 'item', [['destination', 'to'], ['instrument', 'with']]],
      route({ theme: 'item', destination: 'destination', instrument: 'instrument' })],
    ['Contrasting frame', ['Inspect', 'item', [['instrument', 'with']]],
      bound('fixture.inspect', { theme: 'item', instrument: 'instrument' })],
    ['No applicable frame', ['Zorbulate', 'item', [['destination', 'to'], ['instrument', 'with']]], none],
    ['Two competing destinations', ['Route', 'item', [['destination', 'to'], ['alternative', 'to']]],
      route({ theme: 'item', destination: ['destination', 'alternative'] }, ['instrument'])],
    ['Same marker, distinct roles', ['Compare', 'item', [['reference', 'with'], ['instrument', 'with']]],
      bound('fixture.compare', { theme: 'item', instrument: 'instrument', reference: 'reference' })],
    ['Missing destination', ['Route', 'item', [['instrument', 'with']]],
      route({ theme: 'item', instrument: 'instrument' }, ['destination'])],
    ['No borrowing from history', ['Route', 'other'], route({ theme: 'other' }, ['destination', 'instrument'])],
    ['Nested purpose', ['Route', 'item', [['destination', 'for', 'item']]],
      route({ theme: 'item' }, ['destination', 'instrument'])],
    ['Opaque payload', ['Route', 'item', [['destination', 'to']]], none],
    ['Missing current syntax', [], none],
    ['Negation', ['route', 'item', [['destination', 'to']], ' auxiliary="Do" negation="not"'], none],
    ['Translation', ['Translate', 'document', [['language', 'into']]],
      bound('command.translate', { theme: 'document', target_language: 'language' }), true],
    ['Conversion', ['Convert', 'document', [['format', 'to']]],
      bound('command.convert', { theme: 'document', target_format: 'format' }), true],
    ['Right marker, wrong head class', ['Translate', 'document', [['destination', 'into']]],
      bound('command.translate', { theme: 'document' }, ['target_language']), true],
  ].map(([family, reading, expected, defaults]) => ({
    family, reading, expected, catalog: defaults ? undefined : catalog,
  }));
}

export const controlled = vocabulary.flatMap((values, index) => {
  const variables = ['item', 'destination', 'instrument', 'alternative', 'reference', 'other', 'document', 'language', 'format'];
  const words = Object.fromEntries(variables.map((name, offset) => [name, values[offset]]));
  const fill = source => source.replaceAll(/\{(\w+)\}/gu, (_, name) => {
    assert.ok(Object.hasOwn(words, name), name);
    return words[name];
  });
  const line = (text, [verb, object, relations = [], extra]) => {
    const value = request(text, verb, object, relations, extra);
    if (!verb) return value;
    const ids = [object, ...relations.map(([id]) => id)];
    value.parse.sop += '\n' + ids.map(id => '@' + id + ' syntax.nominal head=' + JSON.stringify(words[id]) + (['language', 'format'].includes(id) ? '' : ' dependent="the"')).join('\n');
    return value;
  };
  const entries = tests(words);
  assert.deepEqual(entries.map(({ family }) => family), [...templates.keys()]);
  return entries.map(({ family, reading, expected, catalog }) => {
    const template = templates.get(family);
    return {
      id: family + '/' + (index + 1), family, expected, catalog,
      context: template.context ? line(fill(template.context), ['Route', 'item', [['destination', 'to']]]) : null,
      request: line(fill(template.request), reading),
    };
  });
});
