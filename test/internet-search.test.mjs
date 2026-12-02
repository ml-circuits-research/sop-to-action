import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, formatSop } from '../src/core/sop.mjs';
import { createInternetSearch } from '../src/rewriters/internet-search.mjs';

const SYNTAX = '@tm1 turn.meta bound=true assimilated=true';
const QUERY = 'Search Wikipedia for Apollo 11';
const reader = { parse: async () => ({ valid: true, sop: SYNTAX }) };

test('an explicit ensemble search makes one request and replays the captured sources offline', async () => {
  const calls = [];
  const internetSearch = createInternetSearch({
    braveApiKey: 'configured-in-test',
    async fetchImpl(url, options) {
      calls.push(url);
      assert.equal(options.headers['X-Subscription-Token'], undefined);
      return {
        ok: true,
        json: async () => ({
          query: { search: [{ title: 'Apollo 11', pageid: 662, snippet: 'NASA&#039;s <span>mission</span>' }] },
        }),
      };
    },
  });
  const synth = await createSynthesizer({ strategy: 'ensemble', nluReader: reader, internetSearch });
  try {
    const session = synth.createSession();
    const ordinary = await session.turn('Tell me how to search for Apollo 11');
    assert.equal(ordinary.circuit.byType('search.response').length, 0);
    await session.turn('The phrase “Search for Apollo 11” is an example.');
    assert.equal(calls.length, 0);
    const result = await session.turn(QUERY);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].hostname, 'en.wikipedia.org');
    assert.equal(calls[0].searchParams.get('srsearch'), 'Apollo 11');
    assert.equal(calls[0].searchParams.get('srwhat'), 'text');
    assert.equal(attrFirst(result.circuit.byType('plan.goal')[0], 'kind'), 'search_internet');
    assert.equal(result.circuit.byType('search.response').length, 1);
    assert.match(result.reply, /NASA's mission/);
    assert.match(result.reply, /https:\/\/en\.wikipedia\.org\/\?curid=662/);
    const check = synth.validateCircuit(result.circuit);
    assert.equal(check.ok, true, JSON.stringify(check.violations));

    const captured = result.circuit.wires.filter((wire) => wire.type.startsWith('search.'));
    const replay = await synth.createSession().turn(QUERY, { syntaxSopOverride: SYNTAX + '\n' + formatSop(captured) });
    assert.equal(calls.length, 1);
    assert.equal(replay.reply, result.reply);

    await synth.compareTurn(QUERY);
    assert.equal(calls.length, 2, 'all comparison candidates share one fetch');
  } finally {
    await synth.close();
  }
});

test('Brave web search passes only the query and reports provider errors honestly', async () => {
  let call;
  const internetSearch = createInternetSearch({
    braveApiKey: 'configured-in-test',
    async fetchImpl(url, options) {
      call = { url, options };
      return { ok: false, status: 503 };
    },
  });
  const synth = await createSynthesizer({ strategy: 'decision-table', nluReader: reader, internetSearch });
  try {
    const result = await synth.createSession().turn('Search the web for moon rocks');
    assert.equal(call.url.hostname, 'api.search.brave.com');
    assert.equal(call.url.searchParams.get('q'), 'moon rocks');
    assert.equal(call.options.headers['X-Subscription-Token'], 'configured-in-test');
    assert.equal(result.reply, 'Brave Search is unavailable for this turn.');
    assert.equal(result.circuit.byType('search.result').length, 0);
  } finally {
    await synth.close();
  }
});

test('an explicit search without a configured provider makes an offline response', async () => {
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', nluReader: reader });
  try {
    const result = await synth.createSession().turn('Search for Apollo 11');
    assert.equal(result.reply, 'Internet search is unavailable for this turn.');
    assert.equal(attrFirst(result.circuit.byType('search.response')[0], 'status'), 'unavailable');
  } finally {
    await synth.close();
  }
});
