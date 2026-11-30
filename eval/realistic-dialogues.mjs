/**
 * 10 Realistic Multi-Turn General-Culture Dialogues (38 turns total)
 * Used to score and compare `decision-table`, `beam-kernel`, `horn-regression`, and `guided-synthesis` on a 1–10 scale.
 */
export const REALISTIC_DIALOGUES = [
  {
    id: 'D01',
    title: 'Renaissance Polymaths & The Printing Revolution',
    turns: [
      { user: 'Who was Leonardo da Vinci?', expectAny: [/Renaissance/i, /Italian/i] },
      { user: 'What was his most notable work?', expectAny: [/Mona Lisa|Last Supper|notebooks/i] },
      { user: 'Who invented the printing press?', expectAny: [/Gutenberg/i] },
      { user: 'Compare Leonardo da Vinci and Michelangelo.', expectAny: [/Michelangelo/i, /Renaissance|sculptor|Floren/i] },
    ],
  },
  {
    id: 'D02',
    title: 'User Memory + Romanian Sculpture & Classical Music',
    turns: [
      { user: 'Hi, my name is Andrei and I love sculpture and classical music.', expectAny: [/Andrei/i, /sculpture/i] },
      { user: 'Tell me about Constantin Brancusi.', expectAny: [/Brâncuși|Brancusi|Romanian|sculpt/i] },
      { user: 'What is the Endless Column?', expectAny: [/Endless Column|Târgu Jiu|Brâncuși|ensemble/i] },
      { user: 'Who was George Enescu?', expectAny: [/Enescu|composer|violin|Romanian/i] },
    ],
  },
  {
    id: 'D03',
    title: 'Astrophysics: Black Holes, Gravity & Relativity',
    turns: [
      { user: 'What is a black hole?', expectAny: [/gravity|light|compact|astronomical/i] },
      { user: 'What is General relativity?', expectAny: [/Einstein|spacetime|gravity/i] },
      { user: 'Who developed General relativity?', expectAny: [/Albert Einstein/i] },
      { user: 'Compare Black hole and Neutron star.', expectAny: [/Neutron star/i, /density|supernova|core|collapsed/i] },
    ],
  },
  {
    id: 'D04',
    title: 'Biology & Medicine: DNA to Penicillin and Vaccines',
    turns: [
      { user: 'What is DNA?', expectAny: [/genetic|double helical|Deoxyribonucleic/i] },
      { user: 'Who was Rosalind Franklin?', expectAny: [/crystallograph|DNA|X-ray/i] },
      { user: 'Who discovered Penicillin?', expectAny: [/Alexander Fleming|Fleming/i] },
      { user: 'What is a Vaccine and why does it work?', expectAny: [/immunity|immune|disease|pathogen/i] },
    ],
  },
  {
    id: 'D05',
    title: 'Philosophy Lineage & Reflective Synthesis',
    turns: [
      { user: 'What is Stoicism?', expectAny: [/Hellenistic|virtue|philosophy|discipline/i] },
      { user: 'Compare Plato and Aristotle.', expectAny: [/Plato/i, /Aristotle/i] },
      { user: 'What is the Scientific method?', expectAny: [/observation|empirical|hypothesis|experiment/i] },
      { user: 'Can you summarize what we talked about and connect those ideas?', expectAny: [/Stoicism|Plato|Aristotle|Scientific method/i], isSynthesis: true },
    ],
  },
  {
    id: 'D06',
    title: 'Everyday Culture, Mood & Fermentation',
    turns: [
      { user: 'Hey, I love coffee and listening to Jazz on a rainy evening.', expectAny: [/coffee|Jazz/i], isCasual: true },
      { user: 'Tell me about Jazz.', expectAny: [/Jazz|improvisation|African-American|music/i] },
      { user: 'Compare Coffee and Tea.', expectAny: [/Coffee/i, /Tea/i] },
      { user: 'What is Fermentation?', expectAny: [/fermentation|microorganism|yeast|sugar|acid|chemical/i] },
    ],
  },
  {
    id: 'D07',
    title: 'Geography & Multi-Hop Constraint Queries',
    turns: [
      { user: 'What is Romania?', expectAny: [/Europe/i, /Bucharest/i] },
      { user: 'Which countries border Romania and which are landlocked?', expectAny: [/Hungary|Moldova|Serbia/i, /landlocked/i] },
      { user: 'Tell me about the Danube.', expectAny: [/river|Europe|Black Sea|Danube/i] },
      { user: 'What is USA?', expectAny: [/United States/i], forbid: [/Russia|is in Europe/i] },
    ],
  },
  {
    id: 'D08',
    title: 'Computing Lineage: Ada Lovelace to World Wide Web',
    turns: [
      { user: 'Who was Ada Lovelace?', expectAny: [/Babbage|Analytical Engine|mathematician|calculation/i] },
      { user: 'Who was Alan Turing?', expectAny: [/Turing machine|computer science|Enigma|logician/i] },
      { user: 'What is a Transistor?', expectAny: [/semiconductor|amplify|switch|electronic/i] },
      { user: 'Compare Internet and World Wide Web.', expectAny: [/Internet/i, /World Wide Web|Tim Berners-Lee|hypertext/i] },
    ],
  },
  {
    id: 'D09',
    title: 'Open-World Epistemic Honesty & Verification',
    turns: [
      { user: 'Who was Nikola Tesla?', expectAny: [/alternating current|inventor|engineer/i] },
      { user: 'What did Zorgblats invent in ancient Mars?', expectAny: [/don't have|UNKNOWN/i], isUnknownExpected: true },
      { user: 'What is the melting point of Stoicism?', expectAny: [/don't record|don't have|UNKNOWN/i], isUnknownExpected: true },
      { user: 'What is Electromagnetism?', expectAny: [/electric|magnetic|physics|force/i] },
    ],
  },
  {
    id: 'D10',
    title: 'Natural Pacing, History & Biology Switches',
    turns: [
      { user: 'Hi!', expectAny: [/\b(hi|hello|hey|ready|chat|curious|explore)\b/i], isCasual: true },
      { user: 'What makes an Octopus special?', expectAny: [/octopus|soft-bodied|cephalopod|arms|tentacles/i] },
      { user: 'What is Photosynthesis?', expectAny: [/light|chemical energy|plants|chlorophyll|oxygen/i] },
      { user: 'What caused the French Revolution?', expectAny: [/French Revolution|social|political|economic|Estates General/i] },
    ],
  },
];
