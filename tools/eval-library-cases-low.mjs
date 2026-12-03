import { cases as source_analysis } from '../libs/semantics/cases/source_analysis/generate.mjs';
import { cases as expression_analysis } from '../libs/semantics/cases/expression_analysis/generate.mjs';
import { cases as expression_validation } from '../libs/semantics/cases/expression_validation/generate.mjs';
import { cases as effect_verification } from '../libs/execution/cases/effect_verification/generate.mjs';
import { cases as session_export } from '../libs/memory/cases/session_export/generate.mjs';
import { writeAuthoredCases } from '../libs/evaluation/write-fixtures.mjs';

writeAuthoredCases([...source_analysis, ...expression_analysis, ...expression_validation, ...effect_verification, ...session_export], { path: import.meta.url, defaultCommand: '--check', checkOrigin: 'independent contract fixture: ' });
