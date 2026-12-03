import { readPool, digest } from '../../../../eval/external/sample.mjs';
import { readFixedPool } from '../../../../eval/fixed.mjs';

const rows = [
  ['fixed', 'introspection', 1, 'greeting', 'standalone', 'development'],
  ['fixed', 'social-not-facts', 5, 'gratitude', 'standalone', 'development', true],
  ['fixed', 'social-not-facts', 1, 'none', 'new-entity', 'development'],
  ['fixed', 'social-not-facts', 11, 'gratitude', 'standalone', 'development', true],
  ['wildchat-1m', 'wildchat-09bc469f52ade0fc48f22b490820bb81-2496896', 1, 'greeting', 'standalone'],
  ['wildchat-1m', 'wildchat-d2ed1982e7d5da75ab97ce76433542a5-1357287', 1, 'greeting', 'vocative'],
  ['wildchat-1m', 'wildchat-29944e67a69fa8c0d74b2ebef12295cf-328121', 2, 'greeting', 'standalone'],
  ['wildchat-1m', 'wildchat-a1f0f6afc8f876c90787919c44696f07-1235375', 1, 'greeting', 'time-greeting'],
  ['wildchat-1m', 'wildchat-86f6e6b1b800cac49866190c328f94ec-2498731', 1, 'greeting', 'vocative'],
  ['wildchat-1m', 'wildchat-78e75ae0bc6fe8a578bf3f6a8826cc38-1756169', 1, 'greeting', 'vocative'],
  ['wildchat-1m', 'wildchat-983d665c8574143dfa548afb4ec3d621-2050259', 3, 'gratitude', 'standalone'],
  ['wildchat-1m', 'wildchat-997b7f0f94e5c22086fcc1d8dcc5257d-1236514', 1, 'gratitude', 'standalone'],
  ['wildchat-1m', 'wildchat-a3287e825e03b6cdf742d3100b1163de-2499952', 2, 'gratitude', 'standalone'],
  ['wildchat-1m', 'wildchat-a2148d3c4e3ff2c4bbcceb25f8d0fbca-2663628', 2, 'gratitude', 'trailing-mark'],
  ['wildchat-1m', 'wildchat-7e448e33bdba9dca191c885649d3448d-357719', 4, 'gratitude', 'intensifier'],
  ['wildchat-1m', 'wildchat-56eb1d3a3ebfcd2007e203aa5c805651-2735653', 5, 'gratitude', 'vocative'],
  ['wildchat-1m', 'wildchat-c83bea0323398294ef380ac8056edc96-2625974', 3, 'gratitude', 'thanks-reason'],
  ['wildchat-1m', 'wildchat-e76268aa15024bfffff2502d274a92ed-2768933', 2, 'gratitude', 'appreciation-preface'],
  ['wildchat-1m', 'wildchat-21d9b03994cfbd11958b8eeb15de6241-293912', 2, 'mixed', 'gratitude-and-well-wish'],
  ['wildchat-1m', 'wildchat-843b9c5f9c800a2d5f3b67e876c0a610-1376897', 3, 'mixed', 'gratitude-and-farewell'],
  ['wildchat-1m', 'wildchat-81c4eff056cb970ff5f3833f60170cdc-2434439', 1, 'none', 'compound-request'],
  ['wildchat-1m', 'wildchat-6705df80d96f169e8407ac8d9c6e58eb-1976324', 1, 'none', 'compound-topic'],
  ['wildchat-1m', 'wildchat-af4a7c1e710810a0faf85ba6555f0efe-2287524', 1, 'none', 'compound-question'],
  ['wildchat-1m', 'wildchat-4e0ea7007e0a83bcc8881fa4b6ffe45c-1135795', 1, 'none', 'presentation-constraint'],
  ['wildchat-1m', 'wildchat-f1cd50b477d9967e4deda71a6e8f260c-2150039', 2, 'none', 'compound-topic'],
  ['wildchat-1m', 'wildchat-319a4afbfe1c8b4d949a4ca3ca31a7b2-2435347', 2, 'none', 'compound-request'],
  ['wildchat-1m', 'wildchat-3138e6f7f6b5f24fd93d10bd3eceedef-324846', 1, 'none', 'quoted-data'],
  ['wildchat-1m', 'wildchat-f52c280d608bea8a78b88ba93f5c1a1f-1937762', 1, 'none', 'title-referent'],
  ['wildchat-1m', 'wildchat-766fa82d192397042d5d89841d1a4f05-2144991', 1, 'none', 'draft-request'],
  ['wildchat-1m', 'wildchat-34346b6409a0b2df2906bb45e32e5ef6-2573999', 1, 'none', 'quoted-role'],
  ['wildchat-1m', 'wildchat-b76c759ebe634bf5556d09707fb99532-1863644', 2, 'none', 'reported-farewell'],
];
const authored = [
  ['Goodbye.', 'farewell', 'standalone', 'development'],
  ['Bye!', 'farewell', 'standalone'],
  ['See you later.', 'farewell', 'standalone'],
  ['Take care.', 'farewell', 'standalone'],
  ['Good night.', 'farewell', 'time-farewell'],
  ['No thanks.', 'none', 'negated-gratitude'],
  ['I did not say hello.', 'none', 'reported-negation'],
  ['“Hello.”', 'none', 'quotation'],
  ['Repeat “hello” exactly.', 'none', 'quoted-data'],
  ['Thanks, what is 6 + 4?', 'none', 'arithmetic-priority'],
  ['Goodbye, but please name Saturn’s largest moon.', 'none', 'compound-request'],
  ['hello@example.test', 'none', 'identifier'],
  ['Hello?', 'greeting', 'question-mark'],
  ['Thank you! Please do not send another message.', 'none', 'compound-constraint'],
];
const pools = new Map([['fixed', readFixedPool()], ['wildchat-1m', readPool('wildchat-1m')]]);
const panels = rows.map(([pool, id, turn, act, family, split = 'heldout', withHistory = false]) => {
  const { turns } = pools.get(pool).cases.find(row => row.id === id);
  return { id: pool + '/' + id + '/' + turn, origin: { pool, id, turn }, split, act, family,
    text: turns[turn - 1], prior: withHistory ? turns.slice(0, turn - 1) : [] };
});
for (const [index, [text, act, family, split = 'heldout']] of authored.entries()) {
  panels.push({ id: 'authored/' + (index + 1), origin: { pool: 'authored' }, split, act, family, text, prior: [] });
}
const manifests = Object.fromEntries([...pools].map(([pool, data]) => [pool, data.manifestDigest]));
export const frozenPanel = { revision:'5bdc3b3e74c9e2051aab55b78519f60398648a89', manifests, hash: digest(JSON.stringify(panels)), cases: panels };
