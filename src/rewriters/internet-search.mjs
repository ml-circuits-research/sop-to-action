import { attrFirst, attrValues } from '../core/sop.mjs';

const RESULT_LIMIT = 3;
const WIKIPEDIA = 'English Wikipedia';
const BRAVE = 'Brave Search';

function plainText(value, maxLength) {
  const entities = { amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ' };
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|apos|quot|lt|gt|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi, (match, entity) => {
      const name = entity.toLowerCase();
      if (!name.startsWith('#')) return entities[name];
      const code = name.startsWith('#x') ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function publicUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function searchQuery(intent) {
  return String(attrFirst(intent, 'arg.query', '')).replace(/\s+/g, ' ').trim().slice(0, 400);
}

/** Build an opt-in provider for the interactive host. Ordinary library callers stay offline. */
export function createInternetSearch({ braveApiKey = '', fetchImpl = globalThis.fetch } = {}) {
  return async ({ query, provider }) => {
    const brave = Boolean(braveApiKey) && provider !== 'wikipedia';
    const name = brave ? BRAVE : WIKIPEDIA;
    const url = new URL(brave
      ? 'https://api.search.brave.com/res/v1/web/search'
      : 'https://en.wikipedia.org/w/api.php');
    const params = brave ? {
      q: query, count: RESULT_LIMIT, search_lang: 'en', result_filter: 'web', text_decorations: 'false',
    } : {
      action: 'query', list: 'search', srwhat: 'text', srsearch: query, srlimit: RESULT_LIMIT,
      srprop: 'snippet', format: 'json', formatversion: '2',
    };
    url.search = new URLSearchParams(params).toString();
    const headers = { Accept: 'application/json', 'User-Agent': 'Olivaw/0.1 (symbolic chat research prototype)' };
    if (brave) headers['X-Subscription-Token'] = braveApiKey;

    try {
      const response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(5000), redirect: 'error' });
      if (!response.ok) return { provider: name, status: 'error' };
      const data = await response.json();
      const rows = brave ? data?.web?.results ?? [] : data?.query?.search;
      if (!Array.isArray(rows)) return { provider: name, status: 'error' };
      return {
        provider: name,
        status: 'ok',
        results: rows.map((row) => ({
          title: row?.title,
          url: brave ? row?.url : Number.isSafeInteger(row?.pageid) && row.pageid > 0
            ? `https://en.wikipedia.org/?curid=${row.pageid}` : null,
          snippet: brave ? row?.description : row?.snippet,
        })),
      };
    } catch {
      return { provider: name, status: 'error' };
    }
  };
}

/** Capture the selected search goal's result once, before the strategy forks the circuit. */
export async function captureInternetSearch({ circuit, search, wave }) {
  const goal = circuit.byType('plan.goal')[0];
  const step = attrValues(goal, 'steps').map((id) => circuit.get(id))
    .find((wire) => attrFirst(wire, 'cap') === 'internet.search');
  if (!step) return;
  const intent = circuit.get(attrFirst(step, 'serves_intent'));
  const query = searchQuery(intent);
  if (!query || circuit.byType('search.response').some((wire) => attrFirst(wire, 'query') === query)) return;

  let response = { status: 'unavailable' };
  if (search) {
    try {
      response = await search({ query, provider: attrFirst(intent, 'arg.provider') });
    } catch {
      response = { status: 'error' };
    }
  }
  const candidates = Array.isArray(response?.results) ? response.results.slice(0, RESULT_LIMIT) : [];
  const results = candidates.map((row) => ({
    url: publicUrl(row?.url),
    title: plainText(row?.title, 160),
    snippet: plainText(row?.snippet, 200),
  })).filter((row) => row.url && row.title);
  const status = ['error', 'unavailable'].includes(response?.status)
    ? response.status : (results.length ? 'ok' : 'empty');
  const captured = circuit.makeWire(circuit.nextId('search'), 'search.response', {
    query, provider: plainText(response?.provider, 80) || 'Internet search', status,
  }, { query: 'string', provider: 'string', status: 'atom' });
  const entries = status === 'ok' ? results.map((result) =>
    circuit.makeWire(circuit.nextId('hit'), 'search.result', { response: `$${captured.id}`, ...result },
      { response: 'ref', url: 'string', title: 'string', snippet: 'string' })) : [];
  circuit.applyPatch({ add: [captured, ...entries] }, { viaOp: 'internet.search', wave });
}

/** Realize the captured source listings on the normal synchronous dispatch path. */
export function opInternetSearch({ circuit, wave, stepWire }) {
  const query = searchQuery(circuit.get(attrFirst(stepWire, 'serves_intent')));
  const response = circuit.byType('search.response').find((wire) => attrFirst(wire, 'query') === query);
  const provider = attrFirst(response, 'provider', 'Internet search');
  const status = attrFirst(response, 'status', 'unavailable');
  let text;
  if (status === 'ok') {
    const entries = circuit.byType('search.result')
      .filter((entry) => attrFirst(entry, 'response') === response.id)
      .map((entry) => [
        attrFirst(entry, 'title'), attrFirst(entry, 'snippet'), attrFirst(entry, 'url'),
      ].filter(Boolean).join('\n'));
    text = [`Results from ${provider}`, ...entries].join('\n\n');
  } else if (status === 'empty') {
    text = `${provider} found no matching pages.`;
  } else {
    text = `${provider} is unavailable for this turn.`;
  }
  const finding = circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: 'formatted_output', text, source_shard: 'utility:internet.search', source_wire: response?.id,
  }, { kind: 'atom', text: 'string', source_shard: 'string', source_wire: 'atom' });
  circuit.applyPatch({ add: [finding] }, { viaOp: 'internet.search', wave });
  return { summary: `search ${status}` };
}
