import { editPreservationChecks } from './edit-preservation.mjs';
import { practiceChecks } from './practice-checks.mjs';
import { sequenceChecks } from './sequence-checks.mjs';
import { sourceSummaryChecks } from './source-summary-checks.mjs';
import { attrFirst } from '../../src/core/sop.mjs';
import { splitSentencesClean } from '../../src/nlu/reader.mjs';
import { checkReplyFormat } from '../diagnostics/reply-format.mjs';

const COUNT_WORDS = new Map(['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
  .map((word, index) => [word, index + 1]));
const COUNT = `([1-9][0-9]{0,3}|${[...COUNT_WORDS.keys()].join('|')})`;
const START = '(?:^|[.!?]\\s+|\\n)(?:please\\s+)?';
const BOUNDS = 'exactly|at least|at most|no more than|no fewer than|under|fewer than|over|more than';
const END = '(?=\\s*(?:[.!?]|$))';
const ACTION_LENGTH_REQUEST = new RegExp(
  `${START}(?:explain|summarize|describe|retell|rewrite|translate|write)(?:[^.!?\\n]{0,120}?)\\s+in\\s+(?:(${BOUNDS})\\s+)?${COUNT}\\s+(words?|lines?|sentences?)(?:\\s+(or fewer|or less|or more|only))?${END}`,
  'iu',
);
const LENGTH_REQUEST = new RegExp(
  `${START}(?:(answer|reply|respond|keep (?:it|your (?:answer|reply))|limit your (?:answer|reply)|use)(?:\\s+(?:to|in|using|with))?\\s+)?(?:(${BOUNDS})\\s+)?${COUNT}\\s+(words?|lines?|sentences?)(?:\\s+(or fewer|or less|or more|max(?:imum)?|minimum|only))?${END}`,
  'iu',
);
const STRUCTURED_LIST_REQUEST = new RegExp(
  `${START}(?:give(?: me)?|provide|write|list|use|format (?:it|(?:your |the )?answer) (?:as|with)|(?:answer|reply|respond) (?:as|with|in))\\s+(?:(${BOUNDS})\\s+)?(?:${COUNT}\\s+)?(?:a\\s+)?(bullets|bullet(?:ed)? (?:points?|list)|numbered (?:items?|list|steps?))\\b`,
  'iu',
);
const LIST_REQUEST = new RegExp(
  `${START}(list|give(?: me)?|provide|suggest|name|show me|recommend)\\s+(?:(${BOUNDS})\\s+)?${COUNT}\\s+(\\p{L}+)\\b`,
  'iu',
);
const COUNTABLE_LIST_NOUNS = new Set([
  'examples', 'ideas', 'alternatives', 'options', 'ways', 'types', 'items', 'steps', 'tips',
  'reasons', 'names', 'suggestions', 'recommendations', 'questions', 'titles', 'points',
]);
const JSON_REQUEST = /(?:^|[.!?]\s+|\n)(?:please\s+)?(?:only\s+)?(?:return(?: (?:your|the) answer as)?|output|reply (?:with|in)|respond (?:with|in)|answer in|format (?:your|the) (?:answer|response) as|give me|provide|use)\s+(?:only\s+)?(?:an?\s+)?(?:valid\s+)?JSON(?:\s+(object|array))?(?:\s+format)?(?=\s*(?:$|[.!?:]|only\b|with\b|containing\b|for\b))/iu;
const ONE_WORD_REQUEST = /(?:^|[.!?]\s+|\n)(?:please )?(?:(?:answer|reply|respond) (?:with|in) (?:only |just )?(?:one|a single) word(?: only)?|(?:only |just )(?:one|a single) word|(?:one|a single) word only)[.!]?$/iu;
const ONE_NUMBER_REQUEST = /(?:^|[.!?]\s+|\n)(?:please )?(?:(?:answer|reply|respond) (?:with|in) (?:only |just )?(?:a single|the|one) number(?: only)?|(?:only |just )the number|(?:the|a single|one) number only)[.!]?$/iu;
const YES_NO_REQUEST = /(?:^|[.!?]\s+|\n)(?:please )?(?:answer|reply|respond) (?:(?:with|in) )?(?:(?:one|a single) word:\s*)?(?:only |just )?yes or no(?: only)?[.!]?$/iu;
const LETTER_COUNT_REQUEST = /^(?:how many times does ['"“‘](\p{L})['"”’] appear in|how many ['"“‘](\p{L})['"”’](?:['’])?s (?:are )?in)\s+['"“‘](\p{L}{1,80})['"”’]\s*\?$/iu;
const ARITHMETIC_OPERATORS = new Map([
  ['+', '+'], ['plus', '+'],
  ['-', '-'], ['−', '-'], ['minus', '-'],
  ['*', '*'], ['×', '*'], ['times', '*'],
  ['/', '/'], ['÷', '/'], ['divided by', '/'],
  ['% of', '% of'],
]);
const INTEGER_OPERATION = /^(?:(?:what(?:\s+is|'s)|calculate|compute|evaluate|solve)\s+)?([+−-]?\d{1,9})\s*(\+|[-−]|\*|×|\/|÷|plus|minus|times|divided by|% of)\s*([+−-]?\d{1,9})\s*(?:[=.!?])?$/iu;
const INTEGER_ANSWER = /^([+−-]?(?:\d{1,19}|\d{1,3}(?:,\d{3}){1,6}))(?:\.0+)?[.!?]?$/u;
const WORD = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
const BULLET_ITEM = /^[-*+•]\s+\S/u;
const NUMBERED_ITEM = /^(\d{1,2})[.)]\s+\S/u;
const abstentionOutcomes = new Set([
  'missing', 'unavailable', 'unsupported', 'artifact_missing', 'artifact_ambiguous',
  'artifact_expand_unsupported', 'artifact_constraint_unsupported', 'extract_not_shorter', 'document_unavailable',
  'extract_required', 'answer_format_unmet',
]);
const ABSTENTION = /^(?:(?:sorry|i'm sorry)[,.!]\s*)?(?:i (?:do not|don't) (?:know|have (?:any )?(?:verified|reliable) (?:information|knowledge|evidence))\b|i (?:can't|cannot|couldn't) (?:verify|confirm|find)\b|i(?:'m| am) (?:not sure|uncertain)\b)/iu;

function countMeets(actual, bound, countText) {
  const count = COUNT_WORDS.get(countText.toLowerCase()) ?? Number(countText);
  if (bound === 'at least' || bound === 'no fewer than') return actual >= count;
  if (bound === 'at most' || bound === 'no more than') return actual <= count;
  if (bound === 'over' || bound === 'more than') return actual > count;
  if (bound === 'under' || bound === 'fewer than') return actual < count;
  return actual === count;
}

function listItems(reply) {
  // Inspect only top-level markers. A nested list does not increase the number of requested items.
  let fence = null;
  const items = reply.split(/\r?\n/u).flatMap((line) => {
    const marker = line.trimStart();
    const fenceMarker = /^(?:```+|~~~+)/u.exec(marker)?.[0];
    if (fenceMarker && !fence) {
      fence = fenceMarker;
      return [];
    }
    if (fence) {
      if (fenceMarker?.startsWith(fence) && !marker.slice(fenceMarker.length).trim()) fence = null;
      return [];
    }
    const numbered = NUMBERED_ITEM.exec(marker);
    if (!numbered && !BULLET_ITEM.test(marker)) return [];
    return [{ indent: line.length - marker.length, number: numbered ? Number(numbered[1]) : null }];
  });
  const baseIndent = items.reduce((min, { indent }) => Math.min(min, indent), Infinity);
  return items.filter(({ indent }) => indent === baseIndent);
}

function listChecks(user, reply) {
  const requested = STRUCTURED_LIST_REQUEST.exec(user);
  const generic = requested ? null : LIST_REQUEST.exec(user);
  if (!requested && (!generic || (generic[1].toLowerCase() !== 'list' && !COUNTABLE_LIST_NOUNS.has(generic[4].toLowerCase())))) return [];
  const bound = requested?.[1] ?? generic?.[2];
  const count = requested?.[2] ?? generic?.[3];
  const items = reply === null ? [] : listItems(reply);
  const checks = [];
  if (requested) {
    const numbered = requested[3].toLowerCase().startsWith('numbered');
    checks.push({
      name: numbered ? 'numbered_list' : 'bullet_list',
      ok: reply === null ? null : items.length > 0 && items.every(({ number }) => numbered === (number !== null)),
    });
  }
  if (count) {
    // Unmarked prose may still enumerate the right concepts. Count only visible list items.
    checks.push({
      name: 'list_item_count',
      ok: items.length ? countMeets(items.length, bound?.toLowerCase(), count) : null,
    });
  }
  return checks;
}

function lengthCheck(user, reply, format) {
  const clauses = LENGTH_REQUEST.exec(user);
  const action = ACTION_LENGTH_REQUEST.exec(user);
  const explicit = clauses && (clauses[1] || clauses[2] || clauses[5]);
  // A bare word target in a writing request often means approximate length.
  const boundedAction = action && (action[1] || action[4] || !action[3].toLowerCase().startsWith('word'));
  if (!explicit && !boundedAction) return null;
  const [prefixBound, countText, units, suffixBound] = explicit ? clauses.slice(2) : action.slice(1);
  const unit = units.toLowerCase().replace(/s$/u, '');
  if (unit === 'word' && format === 'oneWord' && ['1', 'one'].includes(countText.toLowerCase())) return null;
  const suffix = suffixBound?.toLowerCase();
  const bound = prefixBound?.toLowerCase() ?? (
    suffix === 'or more' || suffix === 'minimum' ? 'at least' : suffix && suffix !== 'only' ? 'at most' : 'exactly'
  );
  const actual = reply === null ? null
    : unit === 'sentence' ? splitSentencesClean(reply).length
      : unit === 'word' ? (reply.match(WORD)?.length ?? 0)
        : reply.split(/\r?\n/u).filter((line) => line.trim()).length;
  return { name: `${unit}_count`, ok: actual === null ? null : countMeets(actual, bound, countText) };
}

function jsonCheck(user, reply) {
  const requested = JSON_REQUEST.exec(user);
  if (!requested) return null;
  if (reply === null) return { name: 'json_output', ok: null };
  let ok = false;
  try {
    const value = JSON.parse(reply);
    const kind = requested[1]?.toLowerCase();
    ok = kind === 'array' ? Array.isArray(value)
      : kind === 'object' ? value !== null && typeof value === 'object' && !Array.isArray(value)
        : true;
  } catch {
    // Invalid JSON is observable directly from the delivered text.
  }
  return { name: 'json_output', ok };
}

function parseInteger(text) {
  return BigInt(text.replaceAll('−', '-').replaceAll(',', ''));
}

function integerOperation(input) {
  const match = INTEGER_OPERATION.exec(input);
  if (!match) return null;
  const left = parseInteger(match[1]);
  const right = parseInteger(match[3]);
  const operator = ARITHMETIC_OPERATORS.get(match[2].toLowerCase());
  let result = null;
  if (operator === '+') result = left + right;
  if (operator === '-') result = left - right;
  if (operator === '*') result = left * right;
  if (operator === '/' && right !== 0n && left % right === 0n) result = left / right;
  if (operator === '% of' && (left * right) % 100n === 0n) result = (left * right) / 100n;
  return { left, right, operator, result };
}

function closedRequest(user) {
  return user.split(/(?<=[.!?])\s+(?=(?:answer|reply|respond)\s+(?:with|in)\b|(?:just|only) the number\b)/iu)[0];
}

function bareIntegerAnswer(reply) {
  return reply?.match(INTEGER_ANSWER) ?? reply?.match(/^The (?:answer|result) is\s+(.+)$/iu)?.[1].match(INTEGER_ANSWER);
}

function arithmeticCheck(user, reply) {
  const operation = integerOperation(closedRequest(user));
  if (!operation) return null;
  const bare = bareIntegerAnswer(reply);
  const equation = reply?.match(/^(.+?)\s*(?:=|\bequals\b)\s*(.+)$/iu);
  const worked = equation && integerOperation(equation[1]);
  const sameOperation = worked && worked.left === operation.left && worked.right === operation.right
    && worked.operator === operation.operator;
  const answer = bare || (sameOperation && equation[2].match(INTEGER_ANSWER));
  return { name: 'exact_integer_arithmetic', ok: answer && operation.result !== null ? parseInteger(answer[1]) === operation.result : null };
}

function letterCountCheck(user, reply) {
  const requested = LETTER_COUNT_REQUEST.exec(closedRequest(user));
  if (!requested) return null;
  const letter = requested[1] ?? requested[2];
  const characters = [...requested[3]];
  const exact = characters.filter((character) => character === letter).length;
  const folded = characters.filter((character) => character.toLowerCase() === letter.toLowerCase()).length;
  const answer = bareIntegerAnswer(reply) ?? reply?.match(/^It appears\s+(\d{1,3})\s+times?[.!]?$/iu);
  return { name: 'exact_letter_count', ok: answer && exact === folded ? parseInteger(answer[1]) === BigInt(exact) : null };
}

function shortPolarity(reply) {
  return /^(yes|no)[.!?]?$/iu.exec(reply?.trim() || '')?.[1].toLowerCase();
}

function signalsFor(user, reply, outcome, history) {
  if (reply === null) return ['missing_reply'];
  if (!reply) return ['empty_reply'];
  const signals = [];
  if (history.some((turn) => (turn.reply ?? turn.assistant)?.trim() === reply)) signals.push('repeated_reply');
  const previous = history.at(-1);
  const earlierPolarity = shortPolarity(previous?.reply ?? previous?.assistant);
  const currentPolarity = shortPolarity(reply);
  if (earlierPolarity && currentPolarity && earlierPolarity !== currentPolarity && previous?.user?.trim() === user) {
    signals.push('opposite_direct_answers');
  }
  if (ABSTENTION.test(reply) || abstentionOutcomes.has(outcome)) {
    signals.push('abstention');
  }
  return signals;
}

/**
 * Observable checks on the actual reply. Absent checks are inapplicable. A null verdict denotes
 * a recognized requirement without enough evidence to grade it. Signals carry no verdict.
 */
export function evaluateExternalTurn({ user, reply, circuit = null, outcome, history = [] }) {
  const prompt = String(user ?? '').trim();
  const originalReply = typeof reply === 'string' ? reply : null;
  const delivered = originalReply?.trim() ?? null;
  const replyWire = circuit?.byType('chat.reply').find(wire => attrFirst(wire, 'text')?.trim() === delivered);
  const signals = signalsFor(prompt, delivered, outcome ?? attrFirst(replyWire, 'result'), history);
  const summary = sourceSummaryChecks(prompt, delivered);
  // A recognized source block is supplied data. Generic length and format
  // matchers must not read instructions from inside it.
  if (summary) return { checks: summary.checks, signals };
  const editing = editPreservationChecks(prompt, delivered, outcome ?? attrFirst(replyWire, 'result'));
  if (editing) return { checks: editing, signals };
  const checks = [];
  const format = checkReplyFormat(prompt, delivered)
    ?? (ONE_WORD_REQUEST.test(prompt) ? checkReplyFormat('Answer with one word.', delivered) : null)
    ?? (ONE_NUMBER_REQUEST.test(prompt) ? checkReplyFormat('Just the number.', delivered) : null);
  if (format) checks.push({ name: format.format, ok: delivered === null ? null : format.ok });
  if (YES_NO_REQUEST.test(prompt)) checks.push({ name: 'yes_no_output', ok: delivered === null ? null : Boolean(shortPolarity(delivered)) });
  checks.push(...listChecks(prompt, originalReply));
  for (const check of [lengthCheck(prompt, delivered, format?.format), jsonCheck(prompt, delivered),
    arithmeticCheck(prompt, delivered), letterCountCheck(prompt, delivered)]) {
    if (check) checks.push(check);
  }
  checks.push(...sequenceChecks(prompt, delivered, outcome), ...practiceChecks(prompt, delivered, outcome));
  return { checks, signals };
}
