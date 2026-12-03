import { verifiedCountApplication } from './action-application-cases.mjs';
import { expressionHandoff } from './computation-cases.mjs';
// Structural transfers for installed computation rules. Each expected circuit
import { verifiedPrefixInput } from './answer-obligation-cases.mjs';
// specifies the independent result of binding the roles in the fixture input.
const lines = (...parts) => parts.filter(Boolean).join('\n');
const turn = (text) => `@turn.input turn.input text=${JSON.stringify(text)}`;
const syntaxToPlan = 'syntax_to_plan';
const refinement = 'plan_refinement';

function fixture(stage, family, name, input, expected = '', absent) {
  return { id: `${stage}/${family}/${name}`, stage, family, input, expected, ...(absent && { absent }) };
}

const expressionSyntax = lines(
  '@q syntax.clause form=fragment complement=$expression',
  '@expression syntax.nominal head="expression"',
);
const multiplyAST = lines(
  '@goal plan.arithmetic_goal root=$root presentation=plain',
  '@left plan.arithmetic_node op=literal literal="8"',
  '@right plan.arithmetic_node op=literal literal="7"',
  '@root plan.arithmetic_node op=multiply left=$left right=$right',
);
const quotedVerb = (verb, noun = 'source', attrs = '') => lines(
  `@q syntax.clause form=imperative verb=${JSON.stringify(verb)} complement=$body${attrs}`,
  `@body syntax.nominal head=${JSON.stringify(noun)}`,
);

const changeGoal = (operation) =>
  `@goal plan.sequence_goal source=$q operation=${operation} anchor="change" extended_anchor="change of"`;
const percentFragment = lines(
  '@q syntax.clause form=fragment complement=$request',
  '@request syntax.nominal dependent="Percentage" head="change"',
);
const rateImperative = lines(
  '@q syntax.clause form=imperative verb="Find" complement=$request',
  '@request syntax.nominal dependent="the" head="rate"',
  '@of syntax.relation marker="of" from=$request to=$change',
  '@change syntax.nominal head="change"',
);
const relativeProjection = lines(
  '@q syntax.clause form=imperative verb="Compute" complement=$ordinal',
  '@ordinal syntax.nominal dependent="the" dependent="8th" head="value"',
  '@of syntax.relation marker="of" from=$ordinal to=$sequence',
  '@sequence syntax.nominal head="sequence"',
);
const indexedProjection = lines(
  '@q syntax.clause form=interrogative verb="is" subject=$sequence complement=$question complement=$ordinal',
  '@question syntax.nominal head="What"',
  '@sequence syntax.nominal head="sequence"',
  '@ordinal syntax.nominal dependent="the" dependent="6th" head="value"',
  '@start syntax.clause form=declarative verb="starts" subject=$sequence',
  '@at syntax.relation marker="at" from=$start to=$index',
  '@index syntax.nominal head="index"',
  '@initial syntax.relation from=$index to=$signed',
  '@signed syntax.nominal head="-3"',
);
const projectFields = 'source=$q operation=project anchor="sequence"';
const indexedGoal = `@goal plan.sequence_goal ${projectFields} position=6 start=-3 explicit_start=true`;
const relativeGoal = `@goal plan.sequence_goal ${projectFields} position=8 start=1 explicit_start=false`;

const textGoal = (mode, text, argument) =>
  `@goal plan.text_goal source=$turn.input syntax=$q mode=${mode} text=${JSON.stringify(text)}`
  + (argument === undefined ? '' : ` argument=${JSON.stringify(argument)}`);
const reverseFragmentHead = lines(
  '@q syntax.clause form=fragment complement=$body modifier="Étoile"',
  '@body syntax.nominal head="Reverse"',
);
const reverseFragmentDependent = lines(
  '@q syntax.clause form=fragment complement=$body',
  '@body syntax.nominal dependent="Reverse" dependent="Δ" head="όνειρο"',
);
const spellFragment = lines(
  '@q syntax.clause form=fragment complement=$body modifier="backwards"',
  '@body syntax.nominal dependent="Spell" head="marsupial"',
);
const substringCount = lines(
  quotedVerb('Count', 'aba'),
  '@in syntax.relation marker="in" from=$q to=$sample',
  '@sample syntax.nominal head="aba aba"',
);
const insert = lines(
  quotedVerb('Say', 'gecko'),
  '@after syntax.relation marker="after" from=$body to=$target',
  '@target syntax.nominal dependent="each" head="word"',
  '@in syntax.relation marker="in" from=$target to=$sample',
  '@sample syntax.nominal dependent="Salt" head="peppers"',
);

export const transferCases = [
  fixture(syntaxToPlan, 'arithmetic-structure', 'bare-fragment-expression',
    expressionHandoff(lines(expressionSyntax, turn('8 × 7')), '8 × 7'), multiplyAST),
  fixture(syntaxToPlan, 'arithmetic-admission', 'fragment-has-competing-goal',
    lines(expressionSyntax, '@other syntax.clause form=imperative verb="Explain"', turn('8 × 7')), ''),
  fixture(syntaxToPlan, 'arithmetic-structure', 'imperative-subtraction-order',
    expressionHandoff(lines(quotedVerb('Evaluate'), turn('Evaluate 34 - (9 + 2).')), '34 - (9 + 2)'), lines(
      '@goal plan.arithmetic_goal root=$root presentation=plain',
      '@left plan.arithmetic_node op=literal literal="34"',
      '@subtrahend.left plan.arithmetic_node op=literal literal="9"',
      '@subtrahend.right plan.arithmetic_node op=literal literal="2"',
      '@subtrahend plan.arithmetic_node op=add left=$subtrahend.left right=$subtrahend.right',
      '@root plan.arithmetic_node op=subtract left=$left right=$subtrahend',
    )),
  fixture(syntaxToPlan, 'arithmetic-admission', 'pure-numeral-stays-referential',
    lines('@q syntax.clause form=interrogative verb="is" subject=$question complement=$number',
      '@question syntax.nominal head="What"', '@number syntax.nominal head="1998"', turn('What is 1998?')),
    '@goal plan.goal source=$q relation=description label="1998"'),

  fixture(syntaxToPlan, 'sequence-shape', 'percentage-heading',
    lines(percentFragment, turn('Percentage change [5, 0, 20]')), changeGoal('percentages')),
  fixture(syntaxToPlan, 'sequence-shape', 'percentage-heading-follows-attached-unit',
    lines(percentFragment, '@units syntax.nominal head="week"',
      '@per syntax.relation marker="per" from=$request to=$units', turn('Percentage change per week [5, 0, 20]')), ''),
  fixture(syntaxToPlan, 'sequence-shape', 'adjacent-rate-imperative',
    lines(rateImperative, turn('Find the rate of change [-3, 4, 4]')), changeGoal('differences')),
  fixture(syntaxToPlan, 'sequence-shape', 'two-rate-operands-not-a-single-series',
    lines(rateImperative.replace('complement=$request', 'complement=$request complement=$competing'),
      '@competing syntax.nominal head="alternative"', turn('Find the rate of change [-3, 4, 4] and the alternative [5, 2].')), ''),
  fixture(syntaxToPlan, 'sequence-shape', 'standalone-ordinal-default-origin',
    lines(relativeProjection, turn('Compute the 8th value of the sequence [2, 5, 8].')), relativeGoal),
  fixture(syntaxToPlan, 'sequence-shape', 'ordinal-relation-reversed',
    lines(relativeProjection.replace('from=$ordinal to=$sequence', 'from=$sequence to=$ordinal'),
      turn('Compute the 8th value of the sequence [2, 5, 8].')), ''),
  fixture(syntaxToPlan, 'sequence-shape', 'negative-origin-distinct-from-position',
    lines(indexedProjection, turn('The sequence [9, 4, 1, 0] starts at index -3. What is the 6th value?')), indexedGoal),
  fixture(syntaxToPlan, 'sequence-shape', 'origin-marker-unbound',
    lines(indexedProjection.replace('marker="at"', 'marker="before"'),
      turn('The sequence [9, 4, 1, 0] starts before index -3. What is the 6th value?')), ''),
  fixture(refinement, 'sequence-preserves-anchor', 'explicit-origin-and-position',
    lines(indexedProjection, indexedGoal),
    `@plan plan.sequence goal=$goal ${projectFields} position=6 start=-3 explicit_start=true`,
    { plan: ['extended_anchor'] }),
  fixture(refinement, 'sequence-preserves-anchor', 'competing-origin-no-winner',
    lines(indexedProjection, indexedGoal, indexedGoal.replace('@goal', '@competing').replace('start=-3', 'start=2')), ''),

  fixture(syntaxToPlan, 'text-source-boundaries', 'say-evaluates-no-quoted-command',
    lines(quotedVerb('Say', 'What'), turn('Say “What is 14 + 19?”')), textGoal('repeat', 'What is 14 + 19?')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'repeat-inline-payload-remains-literal',
    lines(quotedVerb('Repeat', 'Walnut'), turn('Repeat after me: Walnut, auburn!')), textGoal('repeat', 'Walnut, auburn')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'reverse-explicitly-quoted',
    lines(quotedVerb('Reverse', 'opal'), turn('Reverse the text “windswept opal”.')), textGoal('reverse', 'windswept opal')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'reverse-reader-fragment-head',
    lines(reverseFragmentHead, turn('Reverse "Étoile".')), textGoal('reverse', 'Étoile')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'reverse-reader-fragment-dependent',
    lines(reverseFragmentDependent, turn('Reverse "Δ όνειρο".')), textGoal('reverse', 'Δ όνειρο')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'reverse-inline-payload',
    lines(quotedVerb('Reverse', 'map'), turn('Reverse the text: Blue map.')), textGoal('reverse', 'Blue map')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'spell-a-quoted-payload',
    lines(quotedVerb('Spell', 'moss', ' modifier="backwards"'), turn('Spell "moss-stone" backwards.')), textGoal('reverse', 'moss-stone')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'spell-a-word-in-reverse',
    lines(quotedVerb('Spell', 'clover', ' modifier="backwards"'), turn('Spell clover backwards.')), textGoal('reverse', 'clover')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'spell-reader-fragment-with-format',
    verifiedPrefixInput({
      text: 'Spell marsupial backwards. Reply with one word.',
      turn: 'turn.input',
      syntax: [spellFragment, '@reply syntax.clause form=imperative verb="Reply"',
        '@with syntax.relation from=$reply to=$length marker="with"',
        '@length syntax.nominal head="word" dependent="one"'],
      owner: 'reply', nominal: 'length', relation: 'with', kind: 'word',
    }), textGoal('reverse', 'marsupial')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'mismatched-quote-pairs',
    lines(quotedVerb('Reverse', 'tulip'), turn('Reverse “tulip".')), ''),
  fixture(syntaxToPlan, 'text-source-boundaries', 'count-remembers-which-operand-is-the-source',
    verifiedCountApplication('aba', 'aba aba'), textGoal('count', 'aba aba', 'aba').replace('syntax=$q', 'syntax=$act')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'count-attachment-from-wrong-origin',
    lines(substringCount.replace('from=$q', 'from=$body'), turn('Count "aba" in "aba aba".')), ''),
  fixture(syntaxToPlan, 'text-source-boundaries', 'word-insertion-inline-source',
    lines(insert, turn('Say gecko after each word in: Salt peppers.')), textGoal('insert_after_word', 'Salt peppers', 'gecko')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'word-insertion-quoted-source-preserves-punctuation',
    lines(insert, turn('Say “gecko” after each word in "Salt, peppers!".')), textGoal('insert_after_word', 'Salt, peppers!', 'gecko')),
  fixture(syntaxToPlan, 'text-source-boundaries', 'word-insertion-attachment-to-the-wrong-operand',
    lines(insert.replace('from=$body to=$target', 'from=$body to=$sample'),
      turn('Say gecko after each word in: Salt peppers.')), ''),
];
