#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { createSpellBridge } from './spell-bridge.mjs';

function parseArgs(argv) {
  const opts = {
    spell: 'hybrid',
    nlu: 'spacy',
    seed: 101,
    trace: false,
    once: null,
  };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--spell' || a === '-s') opts.spell = argv[++i] ?? 'hybrid';
    else if (a === '--nlu') opts.nlu = argv[++i] ?? 'spacy';
    else if (a === '--seed') opts.seed = Number(argv[++i] ?? 101);
    else if (a === '--trace' || a === '-t') opts.trace = true;
    else if (a === '--once') opts.once = argv[++i] ?? '';
    else if (a === '--help' || a === '-h') {
      console.log(
        `Usage: node demo-chat/cli.mjs [--spell hybrid|world-symspell|naive|off] [--nlu spacy|hmm-rules] [--seed N] [--trace] [--once "<text>"]`,
      );
      process.exit(0);
    } else {
      rest.push(a);
    }
  }
  if (opts.once === null && rest.length > 0) opts.once = rest.join(' ');
  return opts;
}

function formatHelp(spellBridge) {
  return [
    'Comenzi CLI:',
    '  /help                 — afișează comenzile disponibile',
    '  /trace                — pornește/oprește afișarea detaliată (syntax, plan, replan, fapte)',
    '  /circuit              — afișează ultimul circuit Blackboard SOP Lang v1.1 + validarea pe schemă',
    '  /memory               — afișează memoria de sesiune (nume, preferințe, focus, fapte spuse)',
    '  /table                — afișează tabelul de decizie compilat (Markdown)',
    `  /spell [strategie]    — afișează sau schimbă strategia spellchecker (${spellBridge.availableStrategies().join(', ')})`,
    '  /seed <n>             — setează un nou seed pentru diversitatea răspunsurilor și resetează sesiunea',
    '  /reset                — resetează conversația și memoria de sesiune',
    '  /quit sau /exit       — închide chat-ul',
  ].join('\n');
}

function summarizeTurn(turnRes, spellRes, schemaCheck) {
  const rewrites = turnRes.circuit.byType('plan.rewrite').map((w) => attrFirst(w, 'reason'));
  const shards = [...new Set(
    turnRes.circuit
      .byType('solve.finding')
      .map((f) => attrFirst(f, 'source_shard'))
      .filter((s) => s && s !== 'none'),
  )];
  const spellTag = spellRes.changed ? `${spellRes.strategy}:fixed(${spellRes.corrections.length || 1})` : `${spellRes.strategy}:clean`;
  const nluMs = turnRes.nlu?.ms !== undefined ? `${turnRes.nlu.ms.toFixed(0)}ms` : 'n/a';
  const schemaTag = schemaCheck.ok ? 'ok' : `err(${schemaCheck.violations.length})`;
  return `[spell=${spellTag} | nlu=${turnRes.nlu?.engine}(${nluMs}) | dt=${turnRes.ms.toFixed(1)}ms | waves=${turnRes.waves} | replans=${rewrites.length ? rewrites.join(',') : 'none'} | schema=${schemaTag} | sources=${shards.length ? shards.join(',') : 'session'}]`;
}

function printTrace(turnRes) {
  console.log('--- Trace ---');
  const syntaxWires = turnRes.circuit.byTypePrefix('syntax');
  console.log(`NLU (${syntaxWires.length} syntax wires):`);
  for (const w of syntaxWires) {
    const attrs = Object.entries(w.attrs).map(([k, vs]) => `${k}=${vs.join(',')}`).join(' ');
    console.log(`  @${w.id} ${w.type} ${attrs}`);
  }
  const steps = turnRes.circuit.byType('plan.step');
  console.log(`Plan steps: ${steps.map((s) => `${attrFirst(s, 'order')}:${attrFirst(s, 'cap')}[${attrFirst(s, 'status')}]`).join(' -> ') || 'none'}`);
  const rewrites = turnRes.circuit.byType('plan.rewrite');
  if (rewrites.length) {
    console.log(`Rewrites: ${rewrites.map((r) => `${attrFirst(r, 'reason')} -> +${attrFirst(r, 'new_cap')}`).join('; ')}`);
  }
  const findings = turnRes.circuit.byType('solve.finding');
  console.log('Findings:');
  for (const f of findings) {
    console.log(`  - [${attrFirst(f, 'kind')}] (${attrFirst(f, 'entity', '-')}) [${attrFirst(f, 'source_shard')}] ${attrFirst(f, 'text')}`);
  }
  console.log('-------------');
}

const opts = parseArgs(process.argv.slice(2));
const spellBridge = await createSpellBridge({ strategy: opts.spell });
const synth = await createSynthesizer({ nluStrategy: opts.nlu, seed: opts.seed });

let currentSeed = opts.seed;
let traceMode = opts.trace;
let chat = synth.createSession({ sessionSeed: currentSeed });
let lastResult = null;

async function handleLine(rawLine) {
  const trimmed = rawLine.trim();
  if (!trimmed) return true;

  if (trimmed.startsWith('/')) {
    const [cmd, ...args] = trimmed.split(/\s+/);
    if (cmd === '/quit' || cmd === '/exit') return false;
    if (cmd === '/help') {
      console.log(formatHelp(spellBridge));
      return true;
    }
    if (cmd === '/trace') {
      traceMode = !traceMode;
      console.log(`Trace mode: ${traceMode ? 'ON' : 'OFF'}`);
      return true;
    }
    if (cmd === '/memory') {
      console.log(JSON.stringify(chat.getMemory(), null, 2));
      return true;
    }
    if (cmd === '/table') {
      console.log(synth.dtEngine.exportMarkdownTable());
      return true;
    }
    if (cmd === '/circuit') {
      if (!lastResult) {
        console.log('Nicio tură rulată încă.');
      } else {
        const schemaCheck = synth.validateCircuit(lastResult.circuit);
        console.log(`Schema check: ok=${schemaCheck.ok}, violations=${schemaCheck.violations.length}`);
        if (!schemaCheck.ok) console.log(JSON.stringify(schemaCheck.violations, null, 2));
        console.log(lastResult.circuit.toSop());
      }
      return true;
    }
    if (cmd === '/spell') {
      if (!args.length) {
        console.log(`Active spell strategy: ${spellBridge.getStrategy()} (available: ${spellBridge.availableStrategies().join(', ')})`);
      } else {
        try {
          const next = await spellBridge.setStrategy(args[0]);
          console.log(`Spell strategy switched to: ${next}`);
        } catch (err) {
          console.log(`Error: ${err.message}`);
        }
      }
      return true;
    }
    if (cmd === '/seed') {
      const n = Number(args[0]);
      if (!Number.isFinite(n)) {
        console.log(`Current seed: ${currentSeed}. Usage: /seed <number>`);
      } else {
        currentSeed = n;
        chat = synth.createSession({ sessionSeed: currentSeed });
        lastResult = null;
        console.log(`Session reset with seed=${currentSeed}`);
      }
      return true;
    }
    if (cmd === '/reset') {
      chat = synth.createSession({ sessionSeed: currentSeed });
      lastResult = null;
      console.log('Session reset.');
      return true;
    }
    console.log(`Comandă necunoscută: ${cmd}. Scrie /help pentru listă.`);
    return true;
  }

  const spellRes = await spellBridge.check(rawLine);
  if (spellRes.changed) {
    for (const line of spellBridge.formatReport(spellRes)) console.log(line);
  }

  // Strictly feed only the spellchecked cleanText into soplang-nlu & sop-to-action
  const turnRes = await chat.turn(spellRes.cleanText);
  lastResult = turnRes;
  const schemaCheck = synth.validateCircuit(turnRes.circuit);

  console.log(`Bot: ${turnRes.reply}`);
  console.log(summarizeTurn(turnRes, spellRes, schemaCheck));
  if (traceMode) printTrace(turnRes);
  return true;
}

try {
  if (opts.once !== null) {
    await handleLine(opts.once);
  } else {
    const isInteractive = Boolean(input.isTTY);
    if (isInteractive) {
      console.log(`sop-to-action Demo Chat | spell=${spellBridge.getStrategy()} | nlu=${synth.nluEngine} | seed=${currentSeed}`);
      console.log('Scrie în engleză (cu sau fără typo-uri). Scrie /help pentru comenzi sau /quit pentru ieșire.\n');
    }
    const rl = createInterface({ input, output, terminal: isInteractive });
    try {
      while (true) {
        const line = await rl.question(isInteractive ? 'You> ' : '');
        const keepGoing = await handleLine(line);
        if (!keepGoing) break;
      }
    } catch (err) {
      if (err?.code !== 'ERR_USE_AFTER_CLOSE') throw err;
    } finally {
      rl.close();
    }
  }
} finally {
  await spellBridge.close();
  await synth.close();
}
