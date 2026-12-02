#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { existsSync, readFileSync } from 'node:fs';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { attrFirst } from '../src/core/sop.mjs';
import { AVAILABLE_STORAGES, AVAILABLE_STRATEGIES, createSynthesizer } from '../src/index.mjs';
import { buildAverageLines, buildResultsTableLines } from '../eval/run-eval.mjs';
import { createSpellBridge } from './spell-bridge.mjs';

const EVAL_LAST_RUN_PATH = fileURLToPath(new URL('../eval/last-run.json', import.meta.url));

// ── Chat palette ──────────────────────────────────────────────────────────
// Colors only when stdout is a TTY and NO_COLOR is unset. Blue = the human's
// prompt, gray = the engine's thinking line, bright bold white = the reply,
// yellow = system messages.
const USE_COLORS = output.isTTY && !process.env.NO_COLOR;
const C = {
  user: '\x1b[34m',      // blue — the human's prompt
  think: '\x1b[90m',      // gray — understanding / plan / execution line
  answer: '\x1b[1;97m',   // bright white, bold — the bot's reply
  system: '\x1b[33m',     // yellow — system messages
  reset: '\x1b[0m',
};
const paint = (code, s) => (USE_COLORS ? `${code}${s}${C.reset}` : String(s));
const sys = (s = '') => console.log(paint(C.system, s));

function parseArgs(argv) {
  const opts = {
    spell: 'hybrid',
    nlu: 'spacy',
    strategy: 'ensemble',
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
    else if (a === '--strategy' || a === '--st') opts.strategy = argv[++i] ?? 'ensemble';
    else if (a === '--storage') opts.storage = argv[++i] ?? 'memory';
    else if (a === '--seed') opts.seed = Number(argv[++i] ?? 101);
    else if (a === '--trace' || a === '-t') opts.trace = true;
    else if (a === '--once') opts.once = argv[++i] ?? '';
    else if (a === '--help' || a === '-h') {
      sys(
        `Usage: node demo-chat/cli.mjs [--strategy ${AVAILABLE_STRATEGIES.join('|')}] [--storage ${AVAILABLE_STORAGES.join('|')}] [--spell hybrid|world-symspell|naive|off] [--nlu spacy|rvss|brainvss|hmm-rules] [--seed N] [--trace] [--once "<text>"]`,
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
      return `  ${name === active ? '*' : ' '} ${name}${label ? ` (${label})` : ''}`;
    })
    .join('\n');
}

function formatHelp(spellBridge) {
  return [
    'Comenzi CLI:',
    '  /help                     — afișează comenzile disponibile',
    '  /st | /strategy [nume|1-6]— listează sau schimbă instant strategia (dt, beam, horn, guided, episodic, ensemble)',
    '  /dt /beam /horn /guided /episodic /ens — scurtături directe (merg și /1 /2 /3 /4 /5 /6, /qud)',
    '  /compare [text]           — compară toate cele 6 strategii pe text (sau pe ultima ta replică)',
    '  ensemble (implicit)       — rulează toate cele 5 strategii pe aceeași formalizare și alege răspunsul cel mai bun după metricele no-LLM',
    `  /storage [memory|sqlite]  — afișează sau schimbă strategia de stocare (.sop pur)`,
    '  /nlu [spacy|rvss|brainvss|hmm-rules]— afișează sau schimbă parserul soplang-nlu',
    `  /spell [strategie]        — afișează/schimbă spellchecker (${spellBridge.availableStrategies().join(', ')})`,
    '  /facts | /forget          — afișează sau șterge regulile/faptele învățate episodic + corecțiile WSD',
    '  /thinking                 — pornește/oprește linia gri de gândire (💭)',
  '  /debug                    — circuitul pe etape: formalizare → plan → tool-uri → candidați → alegere',
    '  /trace                    — pornește/oprește trace-ul detaliat (syntax, plan, fapte)',
    '  /circuit                  — afișează ultimul circuit Blackboard SOP Lang v1.1 + schema check',
    '  /memory                   — afișează memoria sesiunii (nume, like-uri, focus, istoric)',
    '  /table                    — afișează tabelul de decizie din knowledge/rules/decision-table/tables.sop',
    '  /eval                     — afișează ultima rulare de evaluare (scoruri 1-10 pe caz și strategie)',
    '  /seed <n> | /reset        — schimbă seed-ul sau resetează sesiunea',
    '  /quit sau /exit           — închide chat-ul',
  ].join('\n');
}

/** True when no slot of the run carries a judge score yet (judge tasks were never applied). */
function hasJudgeScores(run) {
  for (const nluName of run.nlu || []) {
    for (const caseId of run.cases || []) {
      for (const strategy of run.strategies || []) {
        if (Number.isFinite(run.results?.[nluName]?.[caseId]?.[strategy]?.naturalness)) return true;
      }
    }
  }
  return false;
}

function formatEvalReport(run) {
  const lines = [];
  lines.push(`Ultima rulare de evaluare: ${run.runAt} | seed ${run.seed}`);
  lines.push(`NLU: ${(run.nlu || []).join(', ')} | strategii: ${(run.strategies || []).join(', ')} | cazuri: ${(run.cases || []).join(', ')}`);
  for (const nluName of run.nlu || []) {
    lines.push('');
    lines.push(`Rezultate (nlu: ${nluName}):`);
    lines.push(...buildResultsTableLines(run, nluName));
    lines.push('');
    lines.push(`Medii per strategie (nlu: ${nluName}):`);
    lines.push(...buildAverageLines(run, nluName));
  }
  if (!hasJudgeScores(run)) {
    lines.push('');
    lines.push('add judge scores via eval/judge/ to compare (nat*/corr sunt încă „—”).');
  }
  lines.push('');
  lines.push('Legendă: auto x/y = verificări exacte trecute (fără LLM) · nat* N (f/c) = naturalness fără LLM (f = fluență medie, c = coerență medie) · weird = replici semnalate ca incoerente · nat N / corr N = scoruri 1-10 de la judge · — = nejudecat încă.');
  return lines;
}

/**
 * /debug — the turn's circuits per stage: what the NLU formalized, how the request
 * became a goal + plan steps matched to tools (op names), what each ensemble member
 * produced with its quality score, and which one was picked and why. Gray like the
 * thinking line: diagnostic detail, not conversation.
 */
function formatDebug(turnRes) {
  const c = turnRes.circuit;
  const L = [];
  const short = (s, n = 100) => {
    s = String(s || '');
    return s.length > n ? `${s.slice(0, n)}…` : s;
  };
  const f = (w, k, d = '') => attrFirst(w, k, d);

  L.push('── formalization (ce a înțeles NLU) ──');
  const intents = c.byType('turn.intent');
  if (!intents.length) L.push('  (niciun fir de intent)');
  for (const w of intents) {
    const parts = [`kind=${f(w, 'kind')}`];
    for (const k of ['name', 'target', 'target_scope']) {
      const v = f(w, k);
      if (v) parts.push(`${k}=${short(v, 42)}`);
    }
    for (const k of ['q_kind', 'cap', 'style', 'genre', 'instruction']) {
      const v = f(w, `arg.${k}`);
      if (v) parts.push(`${k}=${short(v, 42)}`);
    }
    L.push(`  intent ${parts.join(' ')}`);
  }
  const ents = c.byType('turn.entity');
  if (ents.length) {
    L.push(`  entities: ${ents.map((w) => f(w, 'surface', f(w, 'name')) + (f(w, 'known') === 'false' ? '?' : '')).join(', ')}`);
  }
  for (const w of c.byType('turn.question')) {
    L.push(`  question kind=${f(w, 'kind')} focus=${short(f(w, 'focus'), 42)}`);
  }

  L.push('── plan (goal → pași → tool-uri) ──');
  const goals = c.byType('plan.goal');
  if (!goals.length) L.push('  (niciun fir de goal)');
  for (const w of goals) {
    L.push(`  goal kind=${f(w, 'kind', f(w, 'mode'))} topic=${short(f(w, 'topic'), 42)} artifact=${f(w, 'artifact', '—')} status=${f(w, 'status')}`);
  }
  for (const w of c.byType('plan.step')) {
    const req = f(w, 'requires');
    L.push(`  step #${f(w, 'order', '?')} cap=${f(w, 'cap')}${req ? ` requires=${req}` : ''} → ${f(w, 'status')}${f(w, 'reason') ? ` (${short(f(w, 'reason'), 48)})` : ''}`);
  }
  for (const w of c.byType('plan.gap')) {
    L.push(`  GAP capability=${f(w, 'capability')} requires=${f(w, 'requires')} nearest=${short(f(w, 'nearest'), 56)}`);
  }
  for (const w of c.byType('plan.rewrite')) {
    const r = f(w, 'reason');
    if (r) L.push(`  replan: ${short(r, 70)}`);
  }

  const ens = turnRes.meta?.ensemble;
  if (ens?.members?.length) {
    L.push(`── candidați (${ens.members.length} membri, ${ens.membersMs}ms + ${ens.scoreMs}ms scorare) ──`);
    for (const m of ens.members) {
      const ok = m.complies === null || m.complies === undefined ? '' : (m.complies ? ' ·blocked-ok' : ' ·blocked-fail');
      const q = m.quality === null || m.quality === undefined ? '—' : String(Number(m.quality.toFixed(2)));
      L.push(`  ${m.strategy} [${m.ms}ms · quality ${q}${ok}] ${short(m.error ? `EROARE: ${m.error}` : m.text, 92)}`);
    }
    if (ens.pick) L.push(`  pick → ${ens.pick.strategy} (${ens.pick.reason})`);
    if (ens.plan?.state) L.push(`  plan: ${ens.plan.state}${ens.plan.gaps?.length ? ` · gaps: ${ens.plan.gaps.join(', ')}` : ''}`);
  }

  const findings = c.byType('solve.finding');
  if (findings.length) {
    L.push(`── findings (${findings.length}) ──`);
    for (const w of findings.slice(0, 6)) {
      L.push(`  [${f(w, 'kind', 'fact')}] (${f(w, 'entity', '-')}) [${f(w, 'source_shard', '-')}] ${short(f(w, 'text'), 86)}`);
    }
    if (findings.length > 6) L.push(`  … +${findings.length - 6} în plus`);
  }

  L.push('── reply ──');
  L.push(`  ${short(turnRes.reply, 140)}`);
  return L;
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
const spellBridge = await createSpellBridge({ strategy: opts.spell });
let synth = await createSynthesizer({
  strategy: opts.strategy,
  storage: opts.storage,
  nluStrategy: opts.nlu,
  seed: opts.seed,
});

let currentSeed = opts.seed;
let traceMode = opts.trace;
let showThinking = true;
let chat = synth.createSession({ sessionSeed: currentSeed });
let lastResult = null;
let lastCleanInput = '';

function promptLabel() {
  return paint(C.user, `You [${synth.strategy}|${synth.storage}]> `);
}

/** The bot's name is DATA: knowledge/preferences/identity.sop (pref.bot_name). */
function botName() {
  return synth.prefs?.get('pref.bot_name', 'Bot') || 'Bot';
}

const SHORTCUT_STRATEGIES = new Map([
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
        sys(`Active strategy: ${synth.strategy} (storage=${synth.storage}, nlu=${synth.nluEngine}, spell=${spellBridge.getStrategy()})\n${formatStrategyList(synth.strategy)}`);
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
        sys('Usage: /compare <text> (sau trimite întâi o replică și apoi scrie /compare)');
        return true;
      }
      const spellRes = args.length ? await spellBridge.check(targetText) : { changed: false, cleanText: targetText };
      if (spellRes.changed) {
        for (const line of spellBridge.formatReport(spellRes)) sys(line);
      }
      const cmp = await synth.compareTurn(spellRes.cleanText, {
        sessionSnapshot: chat.getMemory(),
        compareSeed: currentSeed,
      });
      sys(`--- Compare ${AVAILABLE_STRATEGIES.length} strategies on: "${cmp.text}" ---`);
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
        });
        chat = synth.createSession({ sessionSeed: currentSeed, initialSession: savedMem });
        sys(`Storage switched to: ${synth.storage} (${synth.storeStats.wireCount} wires, ${synth.storeStats.filesSynced ?? synth.storeStats.filesRead} .sop files, open=${(synth.storeStats.syncMs ?? synth.storeStats.parseMs ?? 0).toFixed(1)}ms)`);
      }
      return true;
    }

    if (cmd === '/nlu') {
      if (!args.length) {
        sys(`Active NLU strategy: ${synth.nluEngine} (available: spacy, rvss, brainvss, hmm-rules)`);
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
        sys('Nicio tură rulată încă.');
      } else {
        for (const line of formatDebug(lastResult)) console.log(paint(C.think, line));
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
      if (!existsSync(EVAL_LAST_RUN_PATH)) {
        sys('Nicio rulare de eval — rulează mai întâi `npm run eval:chat`.');
        return true;
      }
      let lastRun;
      try {
        lastRun = JSON.parse(readFileSync(EVAL_LAST_RUN_PATH, 'utf8'));
      } catch (err) {
        sys(`Nu pot citi eval/last-run.json: ${err.message}`);
        return true;
      }
      for (const line of formatEvalReport(lastRun)) sys(line);
      return true;
    }
    if (cmd === '/circuit') {
      if (!lastResult) {
        sys('Nicio tură rulată încă.');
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
        sys(`Active spell strategy: ${spellBridge.getStrategy()} (available: ${spellBridge.availableStrategies().join(', ')})`);
      } else {
        try {
          const next = await spellBridge.setStrategy(args[0]);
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
        sys(`Session reset with seed=${currentSeed}`);
      }
      return true;
    }
    if (cmd === '/reset') {
      chat = synth.createSession({ sessionSeed: currentSeed });
      lastResult = null;
      lastCleanInput = '';
      sys('Session reset.');
      return true;
    }
    sys(`Comandă necunoscută: ${cmd}. Scrie /help pentru listă.`);
    return true;
  }

  const spellRes = await spellBridge.check(rawLine);

  // Strictly feed only the spellchecked cleanText into soplang-nlu & sop-to-action
  lastCleanInput = spellRes.cleanText;
  const turnRes = await chat.turn(spellRes.cleanText);
  lastResult = turnRes;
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
      sys(`sop-to-action Demo Chat | strategy=${synth.strategy} | storage=${synth.storage} | spell=${spellBridge.getStrategy()} | nlu=${synth.nluEngine} | seed=${currentSeed}`);
      sys('Comenzi rapide strategie: /ens /dt /beam /horn /guided | /st [1-6] | /compare [text] | /thinking | /help | /quit\n');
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
