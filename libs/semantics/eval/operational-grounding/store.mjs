import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { buildBrowser } from '../../../../tools/knowledge/build-browser.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { parseSop } from '../../../kernel/src/sop.mjs';
import { entity, labels, predicate, triples } from './panel.mjs';

export const aliasNamespace = 'http://www.wikidata.org/entity/';
const iri = value => value.startsWith('Q') ? entity(value) : value;
const quoted = JSON.stringify;
const releases = ['wikidata5m', 'w3c_rdf'];
export const rows = triples.map(([subject, relation, object, source = 'wikidata5m'], index) => ({
  id: source + '.' + (index + 1), subject: iri(subject), predicate: predicate(relation), object: iri(object),
  source, sourceId: (source === 'wikidata5m' ? 'edges.csv:' : 'urn:fixture:rdf:') + (index + 1),
}));

const lines = rows.map(row =>
  '@' + row.id + ' kb.edge subject=' + quoted(row.subject) + ' predicate=' + quoted(row.predicate) +
  ' object=' + quoted(row.object) + ' source=' + row.source + ' source_id=' + quoted(row.sourceId));
const aliases = Object.entries(labels).flatMap(([label, terms]) => terms.map(term => [iri(term), label]));
const labelLines = aliases.map(([term, label], index) => {
  const source = term.startsWith(aliasNamespace) && label !== 'Stowaway' ? 'wikidata5m' : 'w3c_rdf';
  return '@' + source + '.label.' + index + ' kb.label term=' + quoted(term) + ' text=' + quoted(label) +
    ' source=' + source + ' source_id=' + quoted(term);
});

export async function openFixture() {
  const dir = mkdtempSync(join(tmpdir(), 'operational-grounding-'));
  const path = join(dir, 'browser.sqlite');
  const write = (file, names) => writeFileSync(join(dir, file), gzipSync(names.join('\n')));
  let disk;
  let memory;
  try {
    write('articles.gz', [
      '@simplewiki.fixture kb.record label="Fixture" relation=description value="Fixture only" source=simplewiki source_id="fixture:wiki"',
    ]);
    for (const source of releases) {
      write(source + '.sop.gz', lines.filter(line => line.startsWith('@' + source + '.')));
      write(source + '.labels.sop.gz', labelLines.filter(line => line.startsWith('@' + source + '.')));
    }
    write('wikidata_english.labels.sop.gz', []);
    await buildBrowser({ path, inputs: dir, articles: join(dir, 'articles.gz'), sources: releases });
    disk = openKnowledgeStore({ path });
    memory = openKnowledgeStore({ storage: 'memory', aliases, edges: parseSop(lines.join('\n')) });
    return {
      disk, memory,
      close() {
        disk.close();
        memory.close();
        rmSync(dir, { recursive: true, force: true });
      },
    };
  } catch (error) {
    disk?.close();
    memory?.close();
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}

export function traceStore(store) {
  const calls = [];
  return {
    calls,
    store: {
      graphAvailable: store.graphAvailable,
      resolve(...args) { calls.push(['resolve', ...args]); return store.resolve(...args); },
      neighbors(...args) { calls.push(['neighbors', ...args]); return store.neighbors(...args); },
      lookup(...args) { calls.push(['lookup', ...args]); return store.lookup(...args); },
      displayLabel(...args) { calls.push(['displayLabel', ...args]); return store.displayLabel(...args); },
    },
  };
}
