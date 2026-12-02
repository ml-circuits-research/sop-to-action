#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline';
import { stdin, stdout } from 'node:process';
import { createSynthesizer } from '../src/index.mjs';
import { formatDebug } from './debug.mjs';

const { values } = parseArgs({ options: {
  once: { type: 'string' }, storage: { type: 'string', default: 'sqlite' },
  nlu: { type: 'string', default: 'brainvss' }, db: { type: 'string' },
  debug: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
} });
if (values.help) {
  console.log('Olivaw\n  --once TEXT  --debug  --storage sqlite|memory  --db FILE  --nlu brainvss|hmm|hmm-rules|rvss|spacy\n  /debug shows the last completed turn. /quit exits.');
} else {
  const runtime = await createSynthesizer({ storage: values.storage, sqlitePath: values.db,
    nluStrategy: values.nlu === 'hmm' ? 'hmm-rules' : values.nlu });
  try {
    const session = runtime.createSession();
    let previous;
    const debug = (full = false) => console.log(formatDebug(previous, { full, color: stdout.isTTY && !('NO_COLOR' in process.env) }));
    const submit = async text => {
      previous = await session.turn(text, { captureStages: true });
      console.log('Olivaw: ' + previous.reply);
      if (values.debug) debug();
    };
    if (values.once !== undefined) await submit(values.once);
    else {
      const rl = createInterface({ input: stdin, output: stdout, terminal: Boolean(stdin.isTTY && stdout.isTTY) });
      const prompt = () => { if (rl.terminal) rl.prompt(); };
      rl.setPrompt('You [' + runtime.nluEngine + '|' + values.storage + ']> ');
      console.log('Olivaw · /debug for the last turn · /quit to exit');
      prompt();
      try {
        for await (const input of rl) {
          const text = input.trim();
          if (text === '/quit' || text === '/exit') break;
          if (text === '/debug' || text === '/debug full') debug(text === '/debug full');
          else if (text) {
            try { await submit(text); } catch (error) { console.error(error.message); }
          }
          prompt();
        }
      } finally { rl.close(); }
    }
  } finally { await runtime.close(); }
}
