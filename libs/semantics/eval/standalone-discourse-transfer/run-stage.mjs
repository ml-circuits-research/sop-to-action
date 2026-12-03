import { readdirSync, readFileSync } from 'node:fs';
import { readStageCase } from '../../../evaluation/markdown.mjs';
import { runStageCorpus } from '../../../evaluation/run.mjs';
import { discourseCompositeStrategies } from '../../src/strategies/discourse-composition.mjs';

const stage = 'syntax_to_semantics';
const directory = new URL('./cases/', import.meta.url);
const fixtures = readdirSync(directory).filter(name => name.endsWith('.md')).sort().map(name =>
  readStageCase(readFileSync(new URL(encodeURIComponent(name), directory), 'utf8')));
if (!fixtures.length || fixtures.some(fixture => fixture.stage !== stage)) throw new Error('Missing or invalid semantic cases');
const report = runStageCorpus(fixtures, { stageStrategies: { [stage]: discourseCompositeStrategies[stage] } });
console.log(JSON.stringify(report, null, 2));
if (report.failed) process.exitCode = 1;
