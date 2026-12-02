import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { buildBrowser } from '../tools/knowledge/build-browser.mjs';
import { openKnowledgeStore } from '../src/knowledge-pack/store.mjs';
import { parseSop } from '../src/core/sop.mjs';

test('portable graph preserves wire identity, evidence and both directions through the public store', async t => {
  const dir = mkdtempSync(join(tmpdir(),'graph-test-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'browser.sqlite'), articles=join(dir,'articles.gz'), source='w3c_rdf';
  writeFileSync(articles,gzipSync('@simplewiki.fixture kb.record label="Example" relation=description value="Fixture" source=simplewiki source_id="fixture:wiki"'));
  const line='@w3c_rdf.1 kb.edge subject="urn:test:A" predicate="urn:rel:p" object="urn:test:B" source=w3c_rdf source_id="fixture:1"';
  const shard=join(dir, source+'.sop.gz');
  writeFileSync(shard,gzipSync(line));
  const aliases=[['urn:test:A','Example']];
  writeFileSync(join(dir,source+'.labels.sop.gz'),gzipSync('@w3c_rdf.label.test kb.label term="urn:test:A" text="Example" source=w3c_rdf source_id="urn:test:A"'));
  const build=options => buildBrowser({path,inputs:dir,articles,sources:[source],...options});
  const result=await build({});
  assert.equal(result.edges.w3c_rdf,1);
  const disk = openKnowledgeStore({path}), memory = openKnowledgeStore({storage:'memory',edges:parseSop(line),aliases});
  try {
    for (const store of [disk,memory]) {
      assert.deepEqual(store.resolve(' ExAmPlE '),['urn:test:A']);
      assert.deepEqual(store.neighbors('urn:test:A',{predicate:'urn:rel:p'}),parseSop(line));
      assert.deepEqual(store.neighbors('urn:test:B',{incoming:true}),parseSop(line));
      assert.deepEqual(store.neighbors('urn:test:A',{predicate:'absent'}),[]);
    }
  } finally {disk.close();memory.close();}
  const before=readFileSync(path);
  await assert.rejects(build({maxBytes:10}),/budget/);
  writeFileSync(shard,gzipSync(line.replace('object=', 'unexpected=')));
  await assert.rejects(build({}),/Invalid edge/);
  assert.deepEqual(readFileSync(path),before);
});
