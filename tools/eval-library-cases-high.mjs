import { cases as syntax_to_semantics } from '../libs/semantics/cases/syntax_to_semantics/generate.mjs';
import { cases as plan_to_tool } from '../libs/lowering/cases/plan_to_tool/generate.mjs';
import { cases as plan_refinement } from '../libs/planning/cases/plan_refinement/generate.mjs';
import { cases as realization } from '../libs/realization/cases/realization/generate.mjs';
import { writeAuthoredCases } from '../libs/evaluation/write-fixtures.mjs';

writeAuthoredCases([...syntax_to_semantics, ...plan_to_tool, ...plan_refinement, ...realization], { path: import.meta.url, defaultCommand: '--write' });
