import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrValues, formatSop, writeVal } from '../core/sop.mjs';
import { isStandaloneFact } from '../knowledge/standalone-fact.mjs';
import { buildShardHeader, describeShardWires } from './skw-header.mjs';

const CULTURE_DIR = fileURLToPath(new URL('../../knowledge/knowledge/culture', import.meta.url));
const CULTURE_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.culture.schema.sop', import.meta.url));
const USER_AGENT = 'sop-to-action/0.2 (https://github.com/ml-circuits-research/sop-to-action)';
const WIKI_NOT_FOUND = 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found';
const FETCH_ATTEMPTS = 3;

export const CULTURE_CATALOG = {
  history: [
    'Renaissance', 'Ancient Greece', 'Roman Empire', 'Industrial Revolution', 'French Revolution',
    'Scientific Revolution', 'Age of Enlightenment', 'Silk Road', 'Library of Alexandria', 'Middle Ages',
    'Byzantine Empire', 'Mesopotamia', 'Ancient Egypt', 'Magna Carta', 'Cold War',
    'Space Race', 'Apollo 11', 'Printing', 'Cuneiform', 'History of the Internet',
    'World War I', 'World War II', 'Ottoman Empire', 'Persian Empire', 'Han dynasty',
    'Tang dynasty', 'Ottoman conquest of Constantinople', 'Fall of the Western Roman Empire',
    'American Revolution', 'Age of Discovery', 'Bronze Age', 'Iron Age', 'Neolithic Revolution',
    'United Nations', 'European Union', 'Roman Republic', 'Black Death', 'Viking Age',
    'Hellenistic period', 'Russian Revolution',
  ],
  science: [
    'General relativity', 'Quantum mechanics', 'Photosynthesis', 'DNA', 'Evolution',
    'Plate tectonics', 'Gravity', 'Electromagnetism', 'Thermodynamics', 'Black hole',
    'Neutron star', 'Supernova', 'Milky Way', 'Atom', 'Periodic table',
    'Big Bang', 'Greenhouse effect', 'Water cycle', 'Radioactive decay', 'Vaccine',
    'Immune system', 'Germ theory of disease', 'Cellular respiration', 'Sleep', 'Human brain',
    'Human heart', 'Cell (biology)', 'Mitosis', 'Neurotransmitter', 'Speed of light',
    'Entropy', 'Nuclear fission', 'Nuclear fusion', 'Doppler effect', 'Osmosis',
    'Climate change', 'Ozone layer', 'Carbon cycle', 'Dark matter', 'Dark energy',
    'Exoplanet', 'Solar System', 'Aurora', 'Tide',
  ],
  biographies: [
    'Leonardo da Vinci', 'Michelangelo', 'Galileo Galilei', 'Isaac Newton', 'Marie Curie',
    'Albert Einstein', 'Nikola Tesla', 'Ada Lovelace', 'Alan Turing', 'Johannes Gutenberg',
    'Charles Darwin', 'Rosalind Franklin', 'Aristotle', 'Plato', 'Socrates',
    'Constantin Brâncuși', 'George Enescu', 'William Shakespeare', 'Wolfgang Amadeus Mozart',
    'Ludwig van Beethoven', 'Archimedes', 'Euclid', 'Napoleon', 'Julius Caesar',
    'Cleopatra', 'Alexander the Great', 'Augustus', 'Johann Sebastian Bach', 'Frédéric Chopin',
    'Vincent van Gogh', 'Pablo Picasso', 'Frida Kahlo', 'Salvador Dalí', 'Rembrandt',
    'Louis Pasteur', 'Alexander Fleming', 'Carl Sagan', 'Stephen Hawking', 'Richard Feynman',
    'Grace Hopper', 'Tim Berners-Lee', 'Mahatma Gandhi', 'Nelson Mandela', 'Martin Luther King Jr.',
    'wright brothers', 'Mihai Eminescu', 'Mircea Eliade', 'Henri Coandă',
  ],
  inventions: [
    'Printing press', 'Transistor', 'Integrated circuit', 'Internet', 'World Wide Web',
    'Compass', 'Steam engine', 'Penicillin', 'Antibiotic', 'Incandescent light bulb',
    'Electrical telegraph', 'Telephone', 'Camera', 'Microscope', 'Telescope',
    'Airplane', 'Electric battery', 'Solar cell', 'Paper', 'Mechanical clock',
    'Refrigerator', 'Heat pump', 'Internal combustion engine', 'Electric motor', 'Electric generator',
    'Wi-Fi', 'Global Positioning System', 'Laser', 'MRI', 'X-ray',
    'Lithium-ion battery', 'LED', 'Smartphone', 'Algorithm', 'Encryption',
    'Public-key cryptography', 'Python (programming language)', 'JavaScript', 'Linux', 'Artificial intelligence',
    '3D printing', 'Radar', 'Rocket', 'Jet engine',
  ],
  'arts-literature': [
    'Mona Lisa', 'Sistine Chapel ceiling', 'The Starry Night', 'Endless Column', 'Guernica (Picasso)',
    'Odyssey', 'Iliad', 'Hamlet', 'Don Quixote', 'Symphony',
    'Jazz', 'Classical music', 'Opera', 'Impressionism', 'Surrealism',
    'Gothic architecture', 'Sculpture', 'Poetry', 'Novel', 'Polyphony',
    'Baroque', 'Romanticism', 'Modernism', 'Cinema', 'Blues',
    'Rock music', 'Electronic music', 'Sonata', 'Fresco', 'Origami',
    'Divine Comedy', 'Crime and Punishment', 'Nineteen Eighty-Four', 'The Little Prince', 'Architecture',
    'Theater', 'Photography',
  ],
  'philosophy-society': [
    'Stoicism', 'Ethics', 'Logic', 'Democracy', 'Republic',
    'Constitution', 'Epistemology', 'Scientific method', 'Rationalism', 'Empiricism',
    'Existentialism', 'Justice', 'Economics', 'Human rights', 'Rule of law',
    'Socratic method', 'Renaissance humanism', 'Utilitarianism', 'Inflation', 'Supply and demand',
    'Game theory', 'Gross domestic product', 'Cognitive bias', 'Critical thinking', 'Psychology',
    'Memory', 'Attention', 'Motivation', 'Social contract', 'Freedom of speech',
    'Pragmatism', 'Phenomenology', 'Aesthetics',
  ],
  'geography-landmarks': [
    'Danube', 'Carpathian Mountains', 'Mediterranean Sea', 'Amazon River', 'Sahara',
    'Himalayas', 'Pacific Ocean', 'Arctic Ocean', 'Mount Everest', 'Machu Picchu',
    'Acropolis of Athens', 'Colosseum', 'Eiffel Tower', 'Great Wall of China', 'Petra',
    'Panama Canal', 'Suez Canal', 'Alps', 'Nile', 'Mississippi River',
    'Grand Canyon', 'Great Barrier Reef', 'Mariana Trench', 'Taj Mahal', 'Pyramids of Giza',
    'Transylvania', 'Danube Delta', 'Black Sea', 'Antarctica', 'Iceland',
    'Tokyo', 'London', 'Paris', 'Rome', 'Istanbul', 'New York City',
  ],
  'nature-everyday': [
    'Octopus', 'Honey bee', 'Coral reef', 'Sequoioideae', 'Mycelium',
    'Virus', 'Bacteria', 'Coffee', 'Tea', 'Chocolate',
    'Olive oil', 'Fermentation', 'Glass', 'Steel', 'Ceramic',
    'Volcano', 'Earthquake', 'Camel', 'Blue whale', 'Dinosaur',
    'Dolphin', 'Migration (ecology)', 'Hibernation', 'Bioluminescence', 'Caffeine',
    'Vitamin C', 'Protein', 'Bread', 'Cheese', 'Soap',
    'Magnet', 'Lightning', 'Rainbow', 'Cloud', 'Glacier',
  ],
};

// Display-friendly canonical names when Wikipedia article titles use technical disambiguation
const TITLE_OVERRIDES = {
  'Guernica (Picasso)': 'Guernica',
  Sequoioideae: 'Redwood',
  'Radioactive decay': 'Radioactivity',
  'Honey bee': 'Honeybee',
  'Cell (biology)': 'Cell',
  'Python (programming language)': 'Python',
  'Migration (ecology)': 'Animal migration',
  'wright brothers': 'Wright brothers',
};

const EXTRA_ALIASES = {
  'Leonardo da Vinci': ['Da Vinci', 'Leonardo'],
  'Constantin Brâncuși': ['Constantin Brancusi', 'Brancusi', 'Brâncuși'],
  'George Enescu': ['Enescu'],
  'Marie Curie': ['Curie', 'Madame Curie'],
  'Albert Einstein': ['Einstein'],
  'Isaac Newton': ['Newton'],
  'Nikola Tesla': ['Tesla'],
  'Ada Lovelace': ['Lovelace'],
  'Alan Turing': ['Turing'],
  'Johannes Gutenberg': ['Gutenberg'],
  'Charles Darwin': ['Darwin'],
  'Rosalind Franklin': ['Franklin'],
  'Galileo Galilei': ['Galileo'],
  'Napoleon': ['Napoleon Bonaparte', 'Bonaparte'],
  'William Shakespeare': ['Shakespeare'],
  'Wolfgang Amadeus Mozart': ['Mozart'],
  'Ludwig van Beethoven': ['Beethoven'],
  'Johann Sebastian Bach': ['Bach'],
  'Vincent van Gogh': ['Van Gogh'],
  'Pablo Picasso': ['Picasso'],
  'Julius Caesar': ['Caesar'],
  'Alexander the Great': ['Alexander'],
  'World Wide Web': ['WWW', 'Web'],
  'Global Positioning System': ['GPS'],
  'Wi-Fi': ['WiFi', 'wireless internet'],
  'Refrigerator': ['Fridge', 'refrigerators'],
  'Antibiotic': ['Antibiotics'],
  'Radioactivity': ['Radioactive decay'],
  'Honeybee': ['Honey bee', 'Bees'],
  'Printing press': ['Press'],
  'General relativity': ['Relativity'],
  'Quantum mechanics': ['Quantum physics'],
  'Endless Column': ['Coloana Infinitului', 'The Endless Column'],
  'Carpathian Mountains': ['Carpathians'],
  'Acropolis of Athens': ['Acropolis'],
  'Blue whale': ['Whale', 'Whales'],
  'Camel': ['Camels'],
  'Human brain': ['Brain'],
  'Human heart': ['Heart'],
  'Artificial intelligence': ['AI'],
  'Public-key cryptography': ['Cryptography', 'asymmetric cryptography'],
  'Stephen Hawking': ['Hawking'],
  'Richard Feynman': ['Feynman'],
  'Mihai Eminescu': ['Eminescu'],
};

const CLAIM_MAP = [
  ['P31', 'instance_of', 2],
  ['P101', 'field', 3],
  ['P106', 'field', 3],
  ['P136', 'field', 2],
  ['P135', 'era', 2],
  ['P2348', 'era', 2],
  ['P17', 'country', 2],
  ['P27', 'country', 2],
  ['P495', 'country', 2],
  ['P170', 'creator', 3],
  ['P61', 'creator', 3],
  ['P50', 'creator', 3],
  ['P112', 'creator', 3],
  ['P800', 'notable_work', 4],
  ['P828', 'cause', 3],
  ['P1542', 'effect', 3],
  ['P737', 'influenced_by', 3],
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJsonWithRetry(url, { allowMissingPage = false, validate }) {
  for (let attempt = 1; ; attempt++) {
    let status;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      });
      status = res.status;
      if (!res.ok && !(status === 404 && allowMissingPage)) throw new Error(`HTTP ${status}`);
      const data = await res.json();
      if (status === 404 && allowMissingPage) {
        // Wikipedia has returned both RESTBase problem details and this shorter
        // JSON shape for a missing title. A route-level or HTML 404 is an error.
        if (data?.type === WIKI_NOT_FOUND || (data?.status === 404 && data?.type === 'Internal error')) return null;
        throw new Error('HTTP 404 without a recognized missing-page response');
      }
      validate(data);
      return data;
    } catch (err) {
      const permanent = status >= 400 && status < 500 && status !== 408 && status !== 429;
      if (permanent || attempt === FETCH_ATTEMPTS) {
        throw new Error(`Could not fetch ${url} after ${attempt} attempt(s): ${err.message}`, { cause: err });
      }
      await sleep(350 * attempt);
    }
  }
}

function asciiFold(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[șş]/gi, (m) => (m === m.toUpperCase() ? 'S' : 's'))
    .replace(/[țţ]/gi, (m) => (m === m.toUpperCase() ? 'T' : 't'));
}

function slugId(s) {
  return asciiFold(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'item';
}

function splitCleanSentences(extract) {
  const clean = String(extract ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\((?:[^()]{0,60})\)/g, '')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
  if (!clean) return [];
  const raw = clean.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/);
  return raw.map((s) => s.trim()).filter((s) => s.length >= 25 && s.length <= 260);
}

const CAUSAL_HINTS = ['because', ' due to ', ' by ', 'allowing', 'allows', 'led to', 'resulting in', 'through ', 'enabling', 'used to', 'used for', 'converts', 'produces', 'caused by'];

function extractSentenceFacts(extract) {
  const sentences = splitCleanSentences(extract);
  const lead = sentences[0] || '';
  const detail = sentences.find((s, i) => i >= 1 && s !== lead) || '';
  const causal = sentences.find((s) => {
    if (s === lead) return false;
    const low = ` ${s.toLowerCase()} `;
    return CAUSAL_HINTS.some((h) => low.includes(h));
  }) || '';
  return { lead, detail, causal };
}

function parseWikidataYear(claims) {
  for (const prop of ['P571', 'P585', 'P569', 'P575']) {
    const arr = claims?.[prop];
    if (!arr?.length) continue;
    const t = arr[0]?.mainsnak?.datavalue?.value?.time;
    if (!t) continue;
    const m = String(t).match(/^([+-]?\d{1,5})-/);
    if (!m) continue;
    const yr = Number(m[1]);
    if (Number.isNaN(yr) || yr === 0) continue;
    return yr < 0 ? `${Math.abs(yr)} BCE` : String(yr);
  }
  return '';
}

async function fetchWikiBatch(titles, concurrency = 8) {
  const results = new Map();
  let idx = 0;
  let failure;
  async function worker() {
    while (!failure && idx < titles.length) {
      const title = titles[idx++];
      const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
      const data = await fetchJsonWithRetry(url, {
        allowMissingPage: true,
        validate(summary) {
          if (summary?.error || typeof summary?.title !== 'string' || typeof summary?.extract !== 'string') {
            throw new Error('Invalid Wikipedia summary');
          }
        },
      }).catch((error) => {
        failure ??= error;
        return null;
      });
      if (data) results.set(title, data);
      await sleep(35);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  if (failure) throw failure;
  return results;
}

async function fetchWikidataEntities(qids, props = 'labels|descriptions|aliases|claims') {
  const entities = {};
  const chunkSize = props.includes('claims') ? 10 : 35;
  for (let i = 0; i < qids.length; i += chunkSize) {
    const chunk = qids.slice(i, i + chunkSize);
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${chunk.join('|')}&props=${encodeURIComponent(props)}&languages=en&format=json`;
    const json = await fetchJsonWithRetry(url, {
      validate(data) {
        const complete = chunk.every((qid) => typeof data?.entities?.[qid]?.id === 'string');
        if (data?.error || data?.success !== 1 || !complete) {
          const code = data?.error?.code;
          throw new Error(code ? `Wikidata API error: ${code}` : 'Incomplete Wikidata entity response');
        }
      },
    });
    Object.assign(entities, json.entities);
    await sleep(80);
  }
  return entities;
}

function makeWireObj(id, type, attrsMap) {
  const attrs = {};
  for (const [k, vals] of Object.entries(attrsMap)) {
    const list = (Array.isArray(vals) ? vals : [vals]).filter((v) => v !== undefined && v !== null && String(v).trim() !== '');
    if (!list.length) continue;
    const kind = (k === 'domain' || k === 'qid') ? 'atom' : (k === 'core.source' || k === 'name' ? null : 'string');
    attrs[k] = list.map((v) => writeVal(String(v).trim(), kind));
  }
  return { id, type, attrs };
}

export async function runCultureImport({ outputDir = CULTURE_DIR, catalog = CULTURE_CATALOG } = {}) {
  const t0 = performance.now();

  const entries = [];
  for (const [domain, titles] of Object.entries(catalog)) {
    for (const title of titles) entries.push({ domain, title });
  }

  console.log(`Fetching Wikipedia summaries for ${entries.length} topics across ${Object.keys(catalog).length} domains...`);
  const wikiMap = await fetchWikiBatch(entries.map((e) => e.title), 8);
  if (entries.length && !wikiMap.size) throw new Error('Wikipedia returned no summaries for the culture catalog');

  const qids = [...new Set([...wikiMap.values()].map((d) => d.wikibase_item).filter(Boolean))];
  console.log(`Fetching Wikidata claims/descriptions for ${qids.length} Q-IDs...`);
  const wdPrimary = await fetchWikidataEntities(qids, 'labels|descriptions|aliases|claims');

  // Gather referenced Q-IDs to resolve human-readable labels in 1 batched pass
  const refQids = new Set();
  for (const qid of qids) {
    const claims = wdPrimary[qid]?.claims || {};
    for (const [prop, , limit] of CLAIM_MAP) {
      for (const c of (claims[prop] || []).slice(0, limit)) {
        const ref = c?.mainsnak?.datavalue?.value?.id;
        if (ref && ref.startsWith('Q') && !wdPrimary[ref]) refQids.add(ref);
      }
    }
  }
  console.log(`Resolving ${refQids.size} linked Wikidata entity labels...`);
  const wdLabels = refQids.size ? await fetchWikidataEntities([...refQids], 'labels') : {};
  const labelOf = (id) => wdPrimary[id]?.labels?.en?.value || wdLabels[id]?.labels?.en?.value || '';

  const validator = existsSync(CULTURE_SCHEMA) ? new SchemaValidator([CULTURE_SCHEMA]) : null;
  const domainCounts = {};
  let totalItems = 0;
  let totalAliases = 0;
  const shards = [];

  for (const [domain, titles] of Object.entries(catalog)) {
    const wires = [];
    const seenAliases = new Set();

    for (const title of titles) {
      const wiki = wikiMap.get(title);
      if (!wiki) continue;
      const canonicalName = TITLE_OVERRIDES[title] || title;
      const slug = slugId(canonicalName);
      const qid = wiki.wikibase_item || '';
      const wd = wdPrimary[qid] || {};
      const desc = wd.descriptions?.en?.value || wiki.description || '';
      const { lead, detail, causal } = wiki.type === 'disambiguation' ? {} : extractSentenceFacts(wiki.extract);

      const attrs = {
        name: [canonicalName],
        domain: [domain],
        qid: qid ? [qid] : [],
        summary: desc ? [desc] : [],
        lead_fact: isStandaloneFact(lead) ? [lead] : [],
        detail_fact: detail && detail !== causal ? [detail] : [],
        causal_fact: causal ? [causal] : [],
      };

      const claims = wd.claims || {};
      for (const [prop, slot, limit] of CLAIM_MAP) {
        const vals = [];
        for (const c of (claims[prop] || []).slice(0, limit)) {
          const ref = c?.mainsnak?.datavalue?.value?.id;
          const lbl = ref ? labelOf(ref) : '';
          if (lbl && !vals.includes(lbl) && lbl.toLowerCase() !== canonicalName.toLowerCase()) {
            vals.push(lbl);
          }
        }
        if (vals.length) {
          attrs[slot] = [...new Set([...(attrs[slot] || []), ...vals])].slice(0, limit);
        }
      }

      const yr = parseWikidataYear(claims);
      if (yr) attrs.year = [yr];
      attrs['core.source'] = [`wikipedia+wikidata ${qid || 'rest'}`.trim()];

      const itemWire = makeWireObj(`k.cul.${slug}`, 'k.culture.item', attrs);
      if (validator) {
        const vRes = validator.validate([itemWire], { strictUnknownTypes: true });
        if (!vRes.ok) {
          throw new Error(`Culture schema validation failed for ${canonicalName}: ${JSON.stringify(vRes.violations)}`);
        }
      }
      wires.push(itemWire);
      totalItems += 1;

      // Build clean core.word alias wires (ASCII folded, EXTRA_ALIASES, Wikipedia title if overridden, short Wikidata aliases)
      const aliasSet = new Set();
      const folded = asciiFold(canonicalName);
      if (folded.toLowerCase() !== canonicalName.toLowerCase()) aliasSet.add(folded);
      if (title !== canonicalName) aliasSet.add(title);
      for (const ea of EXTRA_ALIASES[canonicalName] || EXTRA_ALIASES[title] || []) aliasSet.add(ea);
      for (const wa of (wd.aliases?.en || []).slice(0, 3)) {
        const v = wa.value?.trim();
        if (v && v.length >= 3 && v.length <= 36 && v.toLowerCase() !== canonicalName.toLowerCase()) aliasSet.add(v);
      }

      const cleanedAliases = [...aliasSet].filter((a) => {
        const k = a.toLowerCase();
        if (seenAliases.has(k) || k === canonicalName.toLowerCase()) return false;
        seenAliases.add(k);
        return true;
      });

      if (cleanedAliases.length) {
        wires.push(makeWireObj(`k.cul.alias.${slug}`, 'core.word', {
          text: cleanedAliases,
          means: [canonicalName],
          of: ['k.culture.item.name'],
          'core.source': ['wikidata+culture-alias'],
        }));
        totalAliases += cleanedAliases.length;
      }
    }

    const outPath = join(outputDir, `${domain}.sop`);
    if (titles.length && !wires.length && existsSync(outPath)) {
      throw new Error(`Wikipedia returned no summaries for existing culture shard ${domain}`);
    }
    const header = buildShardHeader({
      world: 'k.culture',
      shard: domain,
      description: describeShardWires(wires),
      sources: [...new Set(wires.flatMap((w) => attrValues(w, 'core.source')))],
      license: 'CC-BY-SA-4.0',
      script: 'import-culture (src/ingest/import-culture.mjs)',
      named: wires.some((w) => (w.attrs?.named || []).length) ? 'model' : 'none',
      notes: [
        `# General-culture SOP Lang v1.1 shard (${domain}) — deterministically compiled from Wikipedia REST + Wikidata (Zero LLM)`,
        'Wikidata values are CC0-1.0; the Wikipedia REST summaries are CC-BY-SA-4.0 and govern this file.',
      ],
    });
    shards.push([outPath, `${header}\n${formatSop(wires)}\n`]);
    domainCounts[domain] = wires.filter((w) => w.type === 'k.culture.item').length;
  }

  mkdirSync(outputDir, { recursive: true });
  for (const [outPath, text] of shards) writeFileSync(outPath, text, 'utf8');

  const elapsedSec = ((performance.now() - t0) / 1000).toFixed(2);
  console.log(`Done in ${elapsedSec}s: ${totalItems} k.culture.item wires + ${totalAliases} alias forms written to ${outputDir}`);
  console.log('Per-domain counts:', domainCounts);
  return { totalItems, totalAliases, domainCounts, elapsedSec };
}

if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  runCultureImport().catch((err) => {
    console.error('Import failed:', err);
    process.exit(1);
  });
}
