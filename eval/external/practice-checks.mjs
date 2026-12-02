// Score narrow, independently checkable parts of numeric practice requests.
// This oracle does not import generation, planning, or tool code.
const MAX_REPLY_LENGTH = 100_000;
const MAX_ITEMS = 100;
const NUMBER = String.raw`[+−-]?(?:\d{1,30}(?:\.\d{1,30})?|\.\d{1,30})`;
const FRACTION = String.raw`[+−-]?\d{1,30}\s*\/\s*[+−-]?\d{1,30}`;
const NUMBER_OR_FRACTION = `(?:${FRACTION}|${NUMBER})`;
const fractionPattern = new RegExp(`^(${FRACTION})$`, 'u');
const numberPattern = new RegExp(`^${NUMBER}$`, 'u');
const binaryPattern = new RegExp(`^(${NUMBER_OR_FRACTION})\\s*([+−×÷*-])\\s*(${NUMBER_OR_FRACTION})$`, 'u');
const closedAbstention = new Set(['unsupported', 'missing', 'unavailable']);
const marker = /\b(?:multiple[- ]choice|multi[- ]choice)\b/iu;
const countRequest = /\b(?:generate|create|write|make|give|provide|prepare)\s+(?:me\s+)?(?:exactly\s+)?(\d{1,3})\s+(?:(?:multiple[- ]choice|multi[- ]choice)\s+)?(?:practice\s+)?(?:questions|items|exercises)\b/iu;
const choiceRequest = /\b(\d{1,2})\s+(?:answer\s+)?(?:choices|options)\s+(?:each|per\s+(?:question|item|exercise))\b/iu;
const operations = {
  factor: /\bfactors?\b/iu,
  decimal_conversion: /\b(?:conversion|converting|convert)\b/iu,
  decimal_addition: /\b(?:addition|adding|add)\b/iu,
  decimal_subtraction: /\b(?:subtraction|subtracting|subtract)\b/iu,
};

function requestedPractice(user) {
  if (typeof user !== 'string' || !marker.test(user)) return null;
  const ask = countRequest.exec(user);
  // Exclude quoted examples and requests with an exception or prohibition.
  // The checker only grades affirmative obligations it can attribute to the user.
  if (ask && [...user.matchAll(/"[^"]*"|“[^”]*”|`[^`]*`/gu)].some(span =>
    span.index <= ask.index && ask.index < span.index + span[0].length)) return null;
  if (/\b(?:without|except|exclude|omit|no|avoid|never|do not|don't)\s+(?:(?:include|show|provide|give|mark|any|an?|the|correct|worked)\s+)*(?:solutions?|answers?|workings?|keys?)\b/iu.test(user)) return null;
  if (!ask || /\b(?:do not|don't|never)\s*$/iu.test(user.slice(0, ask.index))) return null;
  const count = Number(ask[1]);
  if (!Number.isInteger(count) || count < 1 || count > MAX_ITEMS) return null;
  const decimalTopic = /\bdecimals?\b/iu.test(user);
  const topics = Object.entries(operations).filter(([name, pattern]) =>
    (name === 'factor' || decimalTopic) && pattern.test(user)).map(([name]) => name);
  if (!topics.length) return null;
  const choices = Number(choiceRequest.exec(user)?.[1] ?? 0);
  return {
    count, topics, choices,
    wantsKey: /\b(?:answer\s+key|correct\s+answers?|(?:include|mark|give)\s+(?:the\s+)?answers?)\b/iu.test(user),
    wantsSolution: /\b(?:solutions?|workings?|worked\s+steps?)\b/iu.test(user),
  };
}

const strips = (text) => text.trim().replace(/^\*\*|\*\*$/gu, '').trim();
const ordinalLine = /^(\d{1,3})[.)]\s+(\S.*)$/u;
const choiceLine = /^(?:\(([A-Z])\)|([A-Z])[.)])\s+(\S.*)$/u;
const sectionLine = /^(?:correct\s+)?(answer|solution|working|explanation)\s*:\s*(.*)$/iu;

function parseItems(reply) {
  const items = [];
  let item;
  let section;
  for (const raw of reply.split(/\r?\n/u)) {
    const line = strips(raw).replace(/^#{1,6}\s+/u, '');
    if (!line) continue;
    const ordinal = ordinalLine.exec(line);
    if (ordinal) {
      item = { ordinal: Number(ordinal[1]), prompt: strips(ordinal[2]), choices: [], answers: [], solutions: [] };
      items.push(item);
      section = undefined;
      if (items.length > MAX_ITEMS) return items;
      continue;
    }
    if (!item) continue;
    const field = sectionLine.exec(line);
    if (field) {
      section = field[1].toLowerCase() === 'answer' ? 'answers' : 'solutions';
      const content = strips(field[2].replace(/^\*\*/u, ''));
      if (content) item[section].push(content);
      continue;
    }
    const choice = choiceLine.exec(line);
    if (choice && section === undefined) {
      item.choices.push({ label: choice[1] ?? choice[2], text: strips(choice[3]) });
    } else if (section === 'solutions') {
      item.solutions.push(line);
    }
  }
  return items;
}

function quantity(text) {
  const input = strips(text).replaceAll('−', '-');
  const fraction = fractionPattern.exec(input);
  if (fraction) {
    const [numerator, denominator] = fraction[1].split('/').map((value) => BigInt(value.trim()));
    return denominator === 0n ? null : { numerator, denominator, form: 'fraction' };
  }
  if (!numberPattern.test(input)) return null;
  const [whole, decimal = ''] = input.split('.');
  return {
    numerator: BigInt(whole + decimal),
    denominator: 10n ** BigInt(decimal.length),
    form: input.includes('.') ? 'decimal' : 'integer',
  };
}

function equal(left, right) {
  return left.numerator * right.denominator === right.numerator * left.denominator;
}

function calculate(text) {
  const input = strips(text);
  const binary = binaryPattern.exec(input);
  if (!binary) return quantity(input);
  const left = quantity(binary[1]);
  const right = quantity(binary[3]);
  if (!left || !right) return null;
  const operator = binary[2];
  const a = left.numerator, b = left.denominator, c = right.numerator, d = right.denominator;
  if (operator === '÷' && c === 0n) return null;
  let numerator = a * d;
  let denominator = b * d;
  if (operator === '+') numerator += c * b;
  if (operator === '-' || operator === '−') numerator -= c * b;
  if (operator === '×' || operator === '*') numerator = a * c;
  if (operator === '÷') denominator = b * c;
  return { numerator, denominator, operator: operator === '−' ? '-' : operator, left, right };
}

function simplest({ numerator, denominator }) {
  let a = numerator < 0n ? -numerator : numerator;
  let b = denominator;
  if (b < 1n) return false;
  while (b) [a, b] = [b, a % b];
  return a === 1n;
}

function stem(text) {
  const prompt = text.replace(/[?.]$/u, '').trim();
  const factor = /^(?:which (?:of the following|of these|number)|what number) is a (?:positive )?factor of (\d{1,30})$/iu.exec(prompt);
  if (factor && BigInt(factor[1]) > 0n) {
    const dividend = BigInt(factor[1]);
    return {
      topic: 'factor',
      check: (answer) => answer.form === 'integer' && answer.numerator > 0n && dividend % answer.numerator === 0n,
      matchesStep: (terms, selected) => selected?.form === 'integer' && terms.some(({ operator, left, right, numerator, denominator }) => {
        if (operator === '÷') {
          return left.form === 'integer' && left.numerator === dividend && right.form === 'integer'
            && right.numerator === selected.numerator && right.numerator > 0n && numerator % denominator === 0n;
        }
        return (operator === '*' || operator === '×') && left.form === 'integer' && right.form === 'integer'
          && left.numerator > 0n && right.numerator > 0n && numerator === dividend
          && [left.numerator, right.numerator].includes(selected.numerator);
      }),
    };
  }

  const conversion = /^(?:convert|write|express)\s+(.+?)\s+(?:to|as)\s+(?:a\s+)?(decimal|fraction)(?:\s+in\s+(simplest|lowest)\s+(?:form|terms))?$/iu.exec(prompt);
  if (conversion) {
    const value = quantity(conversion[1]);
    const target = conversion[2].toLowerCase();
    if (value && value.form !== target && (target === 'fraction' || value.form === 'fraction')) {
      const targetForm = (answer) => (answer.form === target || (target === 'decimal' && answer.form === 'integer'))
        && (!conversion[3] || simplest(answer));
      return {
        topic: 'decimal_conversion',
        check: (answer) => equal(value, answer) && targetForm(answer),
        matchesStep: (terms) => terms.some((term) => (term.form === value.form && equal(term, value))
          || (value.form === 'fraction' && term.operator === '÷' && term.left.form === 'integer'
            && term.right.form === 'integer' && term.left.numerator === value.numerator
            && term.right.numerator === value.denominator))
          && terms.some(targetForm),
      };
    }
  }
  const expression = prompt.replace(/^(?:what is|calculate|compute|evaluate|find)\s+/iu, '');
  const binary = binaryPattern.exec(expression);
  const result = binary && calculate(expression);
  if (!result) return null;
  const topic = binary[2] === '+' ? 'decimal_addition'
    : ['−', '-'].includes(binary[2]) ? 'decimal_subtraction' : null;
  return {
    topic: [binary[1], binary[3]].some((operand) => /[./]/u.test(operand)) ? topic : null,
    check: (answer) => equal(result, answer),
    matchesStep: (terms) => terms.some(({ operator, left, right }) =>
      operator === result.operator && equal(left, result.left) && equal(right, result.right)),
  };
}

function answerLabel(item) {
  if (item.answers.length !== 1) return null;
  return /^(?:\(([A-Z])\)|([A-Z])(?:[.)]|(?=\s|$)))(?:\s|$)/u.exec(item.answers[0]);
}

function correctKey(item, math) {
  const label = answerLabel(item);
  if (!label || !math || item.choices.length < 2) return null;
  const key = label[1] ?? label[2];
  const choices = item.choices.map(({ label, text }) => ({ label, value: quantity(text) }));
  if (choices.some(({ value }) => !value)) return null;
  const right = choices.filter(({ value }) => math.check(value));
  if (right.length !== 1 || right[0].label !== key) return false;
  const extraAnswer = item.answers[0].slice(label[0].length).trim();
  if (!extraAnswer) return true;
  const supplied = quantity(extraAnswer);
  return supplied ? equal(right[0].value, supplied) : null;
}

function solutionArithmetic(item, math) {
  if (!item.solutions.length) return null;
  const verdicts = [];
  let linked = false;
  const key = answerLabel(item);
  const selected = key && item.choices.find(({ label }) => label === (key[1] ?? key[2]));
  for (const text of item.solutions.flatMap((line) => line.split(/\.\s+/u))) {
    const equation = text.replace(/[.]$/u, '').split('=');
    if (equation.length < 2) continue;
    const terms = equation.map(calculate);
    verdicts.push(terms.every(Boolean) ? terms.every((term) => equal(terms[0], term)) : null);
    if (terms.every(Boolean) && math?.matchesStep(terms, selected && quantity(selected.text))) linked = true;
  }
  return aggregate(verdicts, linked);
}

function aggregate(verdicts, complete) {
  return verdicts.includes(false) ? false : complete && verdicts.every((verdict) => verdict === true) ? true : null;
}

export function practiceChecks(user, reply, outcome) {
  const request = requestedPractice(user);
  if (!request) return [];
  const abstained = closedAbstention.has(outcome);
  const items = typeof reply === 'string' && reply.length <= MAX_REPLY_LENGTH ? parseItems(reply) : [];
  const assessable = items.length > 0;
  const complete = items.length === request.count;
  const math = items.map(({ prompt }) => stem(prompt));
  const check = (name, ok) => ({ name: `practice_${name}`, ok: abstained ? false : assessable ? ok : null });
  const results = [
    check('item_count', complete),
    check('unique_ordinals', items.every(({ ordinal }, i) => ordinal === i + 1)),
    check('choice_count', items.every(({ choices }) => request.choices ? choices.length === request.choices : choices.length >= 2)),
    check('distinct_choices', items.every(({ choices }) =>
      choices.length >= 2 && new Set(choices.map(({ label }) => label)).size === choices.length
      && new Set(choices.map(({ text }) => text.normalize('NFC').toLowerCase().replace(/\s+/gu, ' '))).size === choices.length)),
  ];
  if (request.wantsKey) {
    results.push(
      check('marked_keys', items.every((item) => {
        const key = answerLabel(item);
        return key !== null && item.choices.some(({ label }) => label === (key[1] ?? key[2]));
      })),
      check('correct_keys', aggregate(items.map((item, i) => correctKey(item, math[i])), complete)),
    );
  }
  if (request.wantsSolution) {
    results.push(
      check('worked_solution_presence', items.every(({ solutions }) => solutions.length > 0)),
      check('solution_equations', aggregate(items.map((item, i) => solutionArithmetic(item, math[i])), complete)),
    );
  }
  for (const topic of request.topics) {
    results.push(check(`coverage_${topic}`, math.some((item) => item?.topic === topic) ? true : math.every(Boolean) ? false : null));
  }
  return results;
}
