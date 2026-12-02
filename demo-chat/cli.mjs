#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { existsSync, readFileSync } from 'node:fs';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { sessionNames } from '../src/core/session-identity.mjs';
import { attrFirst } from '../src/core/sop.mjs';
import { AVAILABLE_STORAGES, AVAILABLE_STRATEGIES, DEFAULT_STRATEGY, LEGACY_STRATEGIES, createSynthesizer } from '../src/index.mjs';
import { NLU_STRATEGIES } from '../src/nlu/reader.mjs';
import { createInternetSearch } from '../src/rewriters/internet-search.mjs';
import { buildAverageLines, buildResultsTableLines } from '../eval/run-eval.mjs';
import { formatDebug } from './debug.mjs';
import { createSpellBridge } from './spell-bridge.mjs';

const EVAL_REPORTS = {
  wire: { path: '../eval/wire/last-run.json', label: 'Current wire evaluation' },
  legacy: { path: '../eval/last-run.json', label: 'Historical legacy evaluation' },
};

// ── Chat palette ──────────────────────────────────────────────────────────
// Colors only when stdout is a TTY and NO_COLOR is unset. Blue = the human's
// prompt, gray = the engine's thinking line, bright bold white = the reply,
// yellow = system messages.
const USE_COLORS = output.isTTY && !Object.hasOwn(process.env, 'NO_COLOR') && !process.argv.includes('--no-color');
const C = {
  user: '\x1b[34m',      // blue — the human's prompt
  think: '\x1b[90m',      // gray — understanding / plan / execution line
  answer: '\x1b[1;97m',   // bright white, bold — the bot's reply
  system: '\x1b[33m',     // yellow — system messages
  reset: '\x1b[0m',
};
const paint = (code, s) => (USE_COLORS ? `${code}${s}${C.reset}` : String(s));
const sys = (s = '', ...details) => console.log(paint(C.system, s), ...details);

function parseArgs(argv) {
  const opts = {
    spell: null,
    nlu: 'spacy',
    strategy: DEFAULT_STRATEGY,
    storage: 'sqlite',
    seed: 101,
    trace: false,
    once: null,
  };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--spell' || a === '-s') opts.spell = argv[++i] ?? 'hybrid';
    else if (a === '--nlu') opts.nlu = argv[++i] ?? 'spacy';
    else if (a === '--strategy' || a === '--st') opts.strategy = argv[++i] ?? DEFAULT_STRATEGY;
    else if (a === '--storage') opts.storage = argv[++i] ?? 'memory';
    else if (a === '--seed') opts.seed = Number(argv[++i] ?? 101);
    else if (a === '--trace' || a === '-t') opts.trace = true;
    else if (a === '--no-color') continue;
    else if (a === '--once') opts.once = argv[++i] ?? '';
    else if (a === '--help' || a === '-h') {
      sys(
        `Usage: node demo-chat/cli.mjs [--strategy ${AVAILABLE_STRATEGIES.join('|')}] [--storage ${AVAILABLE_STORAGES.join('|')}] [--spell hybrid|world-symspell|naive|off] [--nlu ${NLU_STRATEGIES.join('|')}] [--seed N] [--trace] [--no-color] [--once "<text>"]`,
      );
      process.exit(0);
    } else {
      rest.push(a);
    }
  }
  if (opts.once === null && rest.length > 0) opts.once = rest.join(' ');
  return opts;
}

const STRATEGY_SHORTCUT_LABEL = {
  wire: '/wire',
  'ensemble': '/6 /ens',
  'decision-table': '/1 /dt',
  'beam-kernel': '/2 /beam',
  'horn-regression': '/3 /horn',
  'guided-synthesis': '/4 /guided',
  'episodic-qud': '/5 /episodic',
};

function formatStrategyList(active) {
  return AVAILABLE_STRATEGIES
    .map((name) => {
      const label = STRATEGY_SHORTCUT_LABEL[name];
      return `  ${name === active ? '*' : ' '} ${name}${LEGACY_STRATEGIES.includes(name) ? ' [legacy reference]' : ''}${label ? ` (${label})` : ''}`;
    })
    .join('\n');
}

function formatHelp(spellBridge) {
  return [
    'Chat commands',
    '  /help                          Show these commands',
    '  /st [name|1-6]                 List or switch engines (wire or legacy reference)',
    '  /wire | /legacy               Select the wire engine or legacy ensemble reference',
    '  /dt /beam /horn /guided /episodic /ens    Switch strategy by name',
    '  /compare [text]                Compare strategies on this or the last message',
    '  /storage [memory|sqlite]       Show or change knowledge storage',
    `  /nlu [${NLU_STRATEGIES.join('|')}]     Show or change the reader`,
    `  /spell [strategy]              Show or change spell checking (${spellBridge.availableStrategies().join(', ')})`,
    '  /facts | /forget               Show or clear learned facts, rules and sense corrections',
    '  /thinking | /trace             Toggle the short summary or the detailed trace',
    '  /debug                         Show the selected route and its SOP wire changes',
    '  /debug short                   Show the selected route and invoked tools only',
    '  /debug full | list | all | <number> | <strategy>   Inspect full circuits or other branches',
    '  /circuit                       Show the last SOP circuit and schema check',
    '  /memory | /table               Show session memory or the decision table',
    '  /eval [wire|legacy]            Show saved evaluation for this engine or an explicit mode',
    '  /seed <n> | /reset             Start a fresh session',
    '  /quit | /exit                  Close the chat',
  ].join('\n');
}

function formatEvalReport(run) {
  const lines = [];
  lines.push(`Last evaluation: ${run.runAt} | seed ${run.seed}`);
  lines.push(`NLU: ${(run.nlu || []).join(', ')} | strategies: ${(run.strategies || []).join(', ')} | cases: ${(run.cases || []).join(', ')}`);
  for (const nluName of run.nlu || []) {
    lines.push('');
    lines.push(`Results (NLU: ${nluName}):`);
    lines.push(...buildResultsTableLines(run, nluName));
    lines.push('');
    lines.push(`Strategy averages (NLU: ${nluName}):`);
    lines.push(...buildAverageLines(run, nluName));
  }
  lines.push('Auto counts passed checks. nat* estimates naturalness from fluency and coherence. nat and corr are optional external scores. A dash means unavailable.');
  return lines;
}

function formatThinkingLine(turnRes, spellRes, schemaCheck) {
  const qW = turnRes.circuit.byType('turn.question')[0];
  const qKind = attrFirst(qW, 'kind', turnRes.meta?.qKind || 'chat');
  const qAttr = attrFirst(qW, 'attr', '');
  const qDesc = qAttr && qAttr !== 'general' && qAttr !== 'about' ? `${qKind}(${qAttr})` : qKind;

  const ents = [...new Set(
    turnRes.circuit.byType('turn.entity').map((e) => {
      const n = attrFirst(e, 'name', '');
      const known = attrFirst(e, 'known') === 'true';
      return known ? n : `${n}?`;
    }).filter(Boolean),
  )];
  const rewrites = turnRes.circuit.byType('plan.rewrite').map((w) => attrFirst(w, 'reason'));
  const shards = [...new Set(
    turnRes.circuit
      .byType('solve.finding')
      .map((f) => attrFirst(f, 'source_shard'))
      .filter((s) => s && s !== 'none'),
  )];

  const parts = [];
  if (spellRes.changed) parts.push(`spell: "${spellRes.rawText.trim()}" -> "${spellRes.cleanText.trim()}"`);
  parts.push(`understood: ${qDesc}`);
  if (ents.length) parts.push(`focus: ${ents.join(', ')}`);
  if (turnRes.meta?.engine === 'wire') parts.push(`wire: ${turnRes.meta.status}, ${turnRes.waves} waves`);
  if (turnRes.meta?.reference) parts.push('legacy reference');
  if (turnRes.meta?.branch) parts.push(`mode: ${turnRes.meta.branch}`);
  if (turnRes.meta?.qudMode) parts.push(`qud: ${turnRes.meta.qudMode}`);
  if (turnRes.meta?.episodicRules || turnRes.meta?.episodicFacts) {
    parts.push(`episodic: ${turnRes.meta.episodicRules || 0}r/${turnRes.meta.episodicFacts || 0}f`);
  }
  if (rewrites.length) parts.push(`replan: ${rewrites.join('+')}`);
  if (turnRes.meta?.entailedCount) parts.push(`horn: ${turnRes.meta.entailedCount} proof`);
  parts.push(`src: ${shards.length ? shards.join(', ') : 'session'}`);
  if (!schemaCheck.ok) parts.push(`schema-err:${schemaCheck.violations.length}`);
  const synthMs = Math.max(0, turnRes.ms - (turnRes.nlu?.ms || 0)).toFixed(1);
  const ensemble = turnRes.meta?.ensemble;
  if (ensemble?.pick) {
    // The ensemble reports what it is: how many candidates ran, which one won and why.
    parts.push(`members ${ensemble.members.length} · pick ${ensemble.pick.strategy} (${ensemble.pick.reason}) · ${ensemble.ms}ms`);
  } else {
    parts.push(`${synthMs}ms`);
  }

  const line = `  💭 ${parts.join(' · ')}`;
  return output.isTTY ? `\x1b[90m${line}\x1b[0m` : line;
}

function printTrace(turnRes) {
  sys('--- Trace ---');
  const syntaxWires = turnRes.circuit.byTypePrefix('syntax');
  sys(`NLU (${syntaxWires.length} syntax wires):`);
  for (const w of syntaxWires) {
    const attrs = Object.entries(w.attrs).map(([k, vs]) => `${k}=${vs.join(',')}`).join(' ');
    sys(`  @${w.id} ${w.type} ${attrs}`);
  }
  const steps = turnRes.circuit.byType('plan.step');
  sys(`Plan steps: ${steps.map((s) => `${attrFirst(s, 'order')}:${attrFirst(s, 'cap')}[${attrFirst(s, 'status')}]`).join(' -> ') || 'none'}`);
  const rewrites = turnRes.circuit.byType('plan.rewrite');
  if (rewrites.length) {
    sys(`Rewrites: ${rewrites.map((r) => `${attrFirst(r, 'reason')} -> +${attrFirst(r, 'new_cap')}`).join('; ')}`);
  }
  const ensemble = turnRes.meta?.ensemble;
  if (ensemble) {
    sys(`Candidates (${ensemble.members.length}, ${ensemble.membersMs}ms + ${ensemble.scoreMs}ms scoring):`);
    for (const candidate of ensemble.members) {
      const mark = candidate.strategy === ensemble.pick?.strategy ? '*' : ' ';
      sys(`${mark} [${candidate.strategy}] ${candidate.ms}ms q=${candidate.quality == null ? '—' : Number(candidate.quality).toFixed(2)}`
        + `${candidate.error ? ` error=${candidate.error}` : ''}: ${candidate.text}`);
    }
  }
  const findings = turnRes.circuit.byType('solve.finding');
  sys('Findings:');
  for (const f of findings) {
    sys(`  - [${attrFirst(f, 'kind')}] (${attrFirst(f, 'entity', '-')}) [${attrFirst(f, 'source_shard')}] ${attrFirst(f, 'text')}`);
  }
  sys('-------------');
}

const opts = parseArgs(process.argv.slice(2));
const spellBridge = await createSpellBridge({ strategy: opts.spell || 'off' });
let explicitSpell = Boolean(opts.spell);
const internetSearch = createInternetSearch({ braveApiKey: process.env.BRAVE_SEARCH_API_KEY });
let synth = await createSynthesizer({
  strategy: opts.strategy,
  storage: opts.storage,
  nluStrategy: opts.nlu,
  seed: opts.seed,
  internetSearch,
});

let currentSeed = opts.seed;
let traceMode = opts.trace;
let showThinking = true;
let chat = synth.createSession({ sessionSeed: currentSeed });
let lastResult = null;
let lastCleanInput = '';
let lastChatInput;

function spellStatus() {
  if (explicitSpell) return spellBridge.getStrategy();
  return synth.strategy === DEFAULT_STRATEGY ? 'off' : 'hybrid';
}

async function checkSpelling(text) {
  if (!explicitSpell && spellBridge.getStrategy() === 'off') await spellBridge.setStrategy('hybrid');
  return spellBridge.check(text, { names: sessionNames(chat.session) });
}

function promptLabel() {
  return paint(C.user, `You [${synth.strategy}|${synth.storage}]> `);
}

/** The bot's name is DATA: knowledge/preferences/identity.sop (pref.bot_name). */
function botName() {
  return synth.prefs?.get('pref.bot_name', 'Bot') || 'Bot';
}

const SHORTCUT_STRATEGIES = new Map([
  ['/wire', 'wire'],
  ['/legacy', 'ensemble'],
  ['/dt', 'decision-table'],
  ['/beam', 'beam-kernel'],
  ['/horn', 'horn-regression'],
  ['/guided', 'guided-synthesis'],
  ['/episodic', 'episodic-qud'],
  ['/qud', 'episodic-qud'],
  ['/1', 'decision-table'],
  ['/2', 'beam-kernel'],
  ['/3', 'horn-regression'],
  ['/4', 'guided-synthesis'],
  ['/5', 'episodic-qud'],
  ['/6', 'ensemble'],
  ['/ens', 'ensemble'],
]);

async function handleLine(rawLine) {
  const trimmed = rawLine.trim();
  if (!trimmed) return true;

  if (trimmed.startsWith('/')) {
    const [rawCmd, ...args] = trimmed.split(/\s+/);
    const cmd = rawCmd.toLowerCase();

    if (cmd === '/quit' || cmd === '/exit') return false;
    if (cmd === '/help') {
      sys(formatHelp(spellBridge));
      return true;
    }

    if (SHORTCUT_STRATEGIES.has(cmd)) {
      const next = synth.setStrategy(SHORTCUT_STRATEGIES.get(cmd));
      sys(`Strategy switched to: ${next} (session memory preserved)`);
      return true;
    }

    if (cmd === '/strategy' || cmd === '/strategies' || cmd === '/st') {
      if (!args.length) {
        sys(`Active strategy: ${synth.strategy} (storage=${synth.storage}, nlu=${synth.nluEngine}, spell=${spellStatus()})\n${formatStrategyList(synth.strategy)}`);
      } else {
        try {
          const next = synth.setStrategy(args[0]);
          sys(`Strategy switched to: ${next} (session memory preserved)`);
        } catch (err) {
          sys(`Error: ${err.message}`);
        }
      }
      return true;
    }

    if (cmd === '/compare' || cmd === '/cmp') {
      const targetText = args.length ? args.join(' ') : lastCleanInput;
      if (!targetText) {
        sys('Usage: /compare <text> (or send a message, then type /compare)');
        return true;
      }
      const spellRes = args.length
        ? await checkSpelling(targetText)
        : { changed: false, cleanText: targetText };
      if (spellRes.changed) {
        for (const line of spellBridge.formatReport(spellRes)) sys(line);
      }
      const cmp = await synth.compareTurn(spellRes.cleanText, {
        sessionSnapshot: chat.getMemory(),
        compareSeed: currentSeed,
      });
      sys(`--- Compare ${LEGACY_STRATEGIES.length} legacy reference strategies on: "${cmp.text}" ---`);
      for (const r of cmp.results) {
        const mark = r.strategy === synth.strategy ? '*' : ' ';
        sys(`${mark} [${r.strategy}] (${r.ms.toFixed(1)}ms, schema=${r.valid ? 'ok' : 'err'}): ${r.reply}`);
      }
      sys('---------------------------------------------');
      return true;
    }

    if (cmd === '/storage') {
      if (!args.length) {
        sys(`Active storage: ${synth.storage} (${JSON.stringify(synth.storeStats)})`);
      } else {
        const nextStorage = args[0].toLowerCase();
        if (!AVAILABLE_STORAGES.includes(nextStorage)) {
          sys(`Unknown storage "${nextStorage}". Choose one of: ${AVAILABLE_STORAGES.join(', ')}`);
          return true;
        }
        const savedMem = chat.getMemory();
        const curStrat = synth.strategy;
        const curNlu = synth.nluEngine;
        await synth.close();
        synth = await createSynthesizer({
          strategy: curStrat,
          storage: nextStorage,
          nluStrategy: curNlu,
          seed: currentSeed,
          internetSearch,
        });
        chat = synth.createSession({ sessionSeed: currentSeed, initialSession: savedMem });
        sys(`Storage switched to: ${synth.storage} (${synth.storeStats.wireCount} wires, ${synth.storeStats.filesSynced ?? synth.storeStats.filesRead} .sop files, open=${(synth.storeStats.syncMs ?? synth.storeStats.parseMs ?? 0).toFixed(1)}ms)`);
      }
      return true;
    }

    if (cmd === '/nlu') {
      if (!args.length) {
        sys(`Active NLU strategy: ${synth.nluEngine} (available: ${NLU_STRATEGIES.join(', ')})`);
      } else {
        try {
          const next = await synth.setNluStrategy(args[0]);
          sys(`NLU strategy switched to: ${next}`);
        } catch (err) {
          sys(`Error: ${err.message}`);
        }
      }
      return true;
    }

    if (cmd === '/thinking') {
      showThinking = !showThinking;
      sys(`Thinking display: ${showThinking ? 'ON' : 'OFF'}`);
      return true;
    }
    if (cmd === '/debug') {
      if (!lastResult) {
        sys('Send a message first.');
      } else {
        for (const line of formatDebug(lastResult, args.join(' '), { rawInput: lastChatInput, color: USE_COLORS })) {
          console.log(line);
        }
        console.log('');
      }
      return true;
    }
    if (cmd === '/trace') {
      traceMode = !traceMode;
      sys(`Trace mode: ${traceMode ? 'ON' : 'OFF'}`);
      return true;
    }
    if (cmd === '/memory') {
      sys(JSON.stringify(chat.getMemory(), null, 2));
      return true;
    }
    if (cmd === '/facts') {
      const mem = chat.getMemory();
      const ep = mem.episodic || { rules: [], facts: [], derived: [] };
      const qud = mem.qud || { lastResultSet: [], forcedSenses: {} };
      sys(`Episodic rules (${ep.rules?.length || 0}):`, (ep.rules || []).map((r) => r.rawText));
      sys(`Episodic facts (${ep.facts?.length || 0}):`, (ep.facts || []).map((f) => f.rawText));
      sys(`Derived (${ep.derived?.length || 0}):`, (ep.derived || []).map((d) => `${d.subj} ${d.verb} ${d.obj}`));
      sys(`QUD state:`, JSON.stringify(qud));
      return true;
    }
    if (cmd === '/forget') {
      chat.session.episodic = { facts: [], rules: [], derived: [], entityOrder: [], lastFocus: null };
      chat.session.qud = { lastResultSet: [], lastPolysemous: null, forcedSenses: {} };
      sys('Cleared episodic rules/facts and QUD disambiguation overrides.');
      return true;
    }
    if (cmd === '/table') {
      sys(synth.dtEngine.exportMarkdownTable());
      return true;
    }
    if (cmd === '/eval') {
      const mode = args[0] ?? (synth.strategy === DEFAULT_STRATEGY ? 'wire' : 'legacy');
      if (mode !== 'wire' && mode !== 'legacy') {
        sys('Usage: /eval [wire|legacy]');
        return true;
      }
      const { path, label } = EVAL_REPORTS[mode];
      const reportPath = fileURLToPath(new URL(path, import.meta.url));
      if (!existsSync(reportPath)) {
        const command = mode === 'legacy' ? 'npm run eval:chat -- --strategies legacy-all --no-external' : 'npm run eval:chat';
        sys(`No saved ${mode} evaluation. Run ${command} first.`);
        return true;
      }
      let lastRun;
      try {
        lastRun = JSON.parse(readFileSync(reportPath, 'utf8'));
      } catch (err) {
        sys(`Could not read the ${mode} evaluation: ${err.message}`);
        return true;
      }
      sys(label);
      const selected = (lastRun.strategies || []).filter((strategy) => (strategy === 'wire') === (mode === 'wire'));
      for (const line of formatEvalReport({ ...lastRun, strategies: selected })) sys(line);
      return true;
    }
    if (cmd === '/circuit') {
      if (!lastResult) {
        sys('Send a message first.');
      } else {
        const schemaCheck = synth.validateCircuit(lastResult.circuit);
        sys(`Schema check: ok=${schemaCheck.ok}, violations=${schemaCheck.violations.length}`);
        if (!schemaCheck.ok) sys(JSON.stringify(schemaCheck.violations, null, 2));
        sys(lastResult.circuit.toSop());
      }
      return true;
    }
    if (cmd === '/spell') {
      if (!args.length) {
        sys(`Active spell strategy: ${spellStatus()} (available: ${spellBridge.availableStrategies().join(', ')})`);
      } else {
        try {
          const next = await spellBridge.setStrategy(args[0]);
          explicitSpell = true;
          sys(`Spell strategy switched to: ${next}`);
        } catch (err) {
          sys(`Error: ${err.message}`);
        }
      }
      return true;
    }
    if (cmd === '/seed') {
      const n = Number(args[0]);
      if (!Number.isFinite(n)) {
        sys(`Current seed: ${currentSeed}. Usage: /seed <number>`);
      } else {
        currentSeed = n;
        chat = synth.createSession({ sessionSeed: currentSeed });
        lastResult = null;
        lastCleanInput = '';
        lastChatInput = undefined;
        sys(`Session reset with seed=${currentSeed}`);
      }
      return true;
    }
    if (cmd === '/reset') {
      chat = synth.createSession({ sessionSeed: currentSeed });
      lastResult = null;
      lastCleanInput = '';
      lastChatInput = undefined;
      sys('Session reset.');
      return true;
    }
    sys(`Unknown command: ${cmd}. Type /help for available commands.`);
    return true;
  }

  const useSpell = explicitSpell || synth.strategy !== DEFAULT_STRATEGY;
  const spellRes = useSpell ? await checkSpelling(rawLine)
    : { cleanText: rawLine, changed: false, corrections: [] };

  lastCleanInput = spellRes.cleanText;
  const turnRes = await chat.turn(spellRes.cleanText, { captureStages: true });
  lastResult = turnRes;
  lastChatInput = rawLine;
  const schemaCheck = synth.validateCircuit(turnRes.circuit);

  if (showThinking) console.log(paint(C.think, formatThinkingLine(turnRes, spellRes, schemaCheck)));
  console.log(paint(C.answer, `${botName()}: ${turnRes.reply}`) + '\n');
  if (traceMode) printTrace(turnRes);
  return true;
}

try {
  if (opts.once !== null) {
    await handleLine(opts.once);
  } else {
    const isInteractive = Boolean(input.isTTY);
    if (isInteractive) {
      sys(`sop-to-action Demo Chat | strategy=${synth.strategy} | storage=${synth.storage} | spell=${spellStatus()} | nlu=${synth.nluEngine} | seed=${currentSeed}`);
      sys('Strategy shortcuts: /wire /legacy /ens /dt /beam /horn /guided | /st [1-6] | /compare [text] | /thinking | /help | /quit\n');
    }
    const rl = createInterface({ input, output, terminal: isInteractive });
    if (isInteractive) {
      rl.setPrompt(promptLabel());
      rl.prompt();
    }
    try {
      for await (const line of rl) {
        const keepGoing = await handleLine(line);
        if (!keepGoing) break;
        if (isInteractive) {
          rl.setPrompt(promptLabel());
          rl.prompt();
        }
      }
    } finally {
      rl.close();
    }
  }
} finally {
  await spellBridge.close();
  await synth.close();
}
