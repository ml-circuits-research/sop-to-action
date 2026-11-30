export const SIMULATED_DIALOGUES = [
  {
    id: 'D1',
    title: 'Biologie, Contraexemple, Cauzalitate („De ce?”), Comparație & Punte spre Memorie',
    goal: 'Demonstrează memoria preferințelor, deducția cu excepție de clasă (penguin cannot fly), abducția multi-clauză, comparația și replanificarea cu punte asociativă spre astronomie.',
    turns: [
      {
        user: 'Hi, my name is Ana and I love penguins and astronomy!',
        highlight: true,
        checks: { mustMatch: [/Ana/i, /penguin/i, /astronomy/i] },
      },
      {
        user: 'Wait, can penguins fly, or why do they have wings?',
        highlight: true,
        checks: { mustMatch: [/cannot fly/i, /bird/i, /flipper|swim/i], minRewrites: 1 },
      },
      {
        user: 'What do dolphins and penguins have in common?',
        highlight: false,
        checks: { mustMatch: [/swim|fish|sea|fly/i] },
      },
      {
        user: 'I love thinking about ice.',
        highlight: true,
        checks: { mustMatch: [/comet|ice|astronomy|penguin/i], minRewrites: 1 },
      },
    ],
  },
  {
    id: 'D2',
    title: 'Spațiu, Anomalii Numerice, Abducție & Raționament Ipotetic „What-if”',
    goal: 'Demonstrează abducția pe date fizice din k.space, descoperirea anomaliei zilei pe Venus (5,830h > 225 zile), comparația de scară Jupiter vs. Earth și simularea what-if prin fork de circuit.',
    turns: [
      {
        user: 'Why is Mars red?',
        highlight: false,
        checks: { mustMatch: [/iron|rust/i] },
      },
      {
        user: 'Tell me about Venus.',
        highlight: true,
        checks: { mustMatch: [/5,830|243|acid|225/i] },
      },
      {
        user: 'How does Jupiter compare to Earth?',
        highlight: false,
        checks: { mustMatch: [/Jupiter/i, /Earth/i] },
      },
      {
        user: 'What if Earth had rings like Saturn?',
        highlight: true,
        checks: { mustMatch: [/Earth/i, /Saturn/i, /ring/i] },
      },
    ],
  },
  {
    id: 'D3',
    title: 'Conversație Casual 100% Deschisă (Fără Întrebări Explicite — Anti-Plictiseală)',
    goal: 'Utilizatorul emite doar remarci libere, fără întrebări înguste; wildcard-urile activează explore.serendipity + solve.open_chat pentru răspunsuri calde și interesante.',
    turns: [
      {
        user: "I've been drinking way too much coffee today.",
        highlight: true,
        checks: { mustMatch: [/coffee|liquid|drink|bitter|warm/i] },
      },
      {
        user: 'Honestly I just need a break somewhere in Europe with neighbours to explore.',
        highlight: false,
        checks: { mustMatch: [/Europe|border|Romania|Hungary|France|Italy|Greece|Norway|Portugal|Iceland/i] },
      },
      {
        user: 'Playing a few minor chords on my guitar always helps me unwind.',
        highlight: true,
        checks: { mustMatch: [/A minor|C major|music|guitar|minor/i] },
      },
    ],
  },
  {
    id: 'D4',
    title: 'Geografie, Vecinătăți Multi-Hop & Constrângeri',
    goal: 'Rezolvă vecinătăți geografice, filtrează multi-hop vecinii fără ieșire la mare (landlocked=true) și compară două țări din continente diferite.',
    turns: [
      {
        user: 'Which countries border Romania?',
        highlight: false,
        checks: { mustMatch: [/Bulgaria|Hungary|Moldova|Serbia|Ukraine/i] },
      },
      {
        user: 'Which of those neighbours are landlocked?',
        highlight: true,
        checks: { mustMatch: [/Hungary/i, /Moldova/i, /Serbia/i] },
      },
      {
        user: 'How does Romania compare to Japan?',
        highlight: false,
        checks: { mustMatch: [/Romania/i, /Japan/i] },
      },
    ],
  },
  {
    id: 'D5',
    title: 'Sinteză Simbolică (Rezumare) & Compunere Logică pe Memorie',
    goal: 'Parcurge animale nocturne și concepte de lumină, apoi cere rezumarea conversației (transform.summarize) și o compunere logică structurată (transform.compose).',
    turns: [
      {
        user: 'Hi, I enjoy studying stars and music.',
        highlight: false,
        checks: { mustMatch: [/star|music/i] },
      },
      {
        user: 'What is a firefly?',
        highlight: false,
        checks: { mustMatch: [/glow|light|insect/i] },
      },
      {
        user: 'What do owls eat?',
        highlight: false,
        checks: { mustMatch: [/mice|carnivore/i] },
      },
      {
        user: 'Can you summarize what we have talked about so far?',
        highlight: true,
        checks: { mustMatch: [/firefly|owl|star|music/i] },
      },
      {
        user: 'Compose a short reflection connecting those ideas.',
        highlight: true,
        checks: { mustMatch: [/firefly|owl|dark|signal|light|music|star/i] },
      },
    ],
  },
  {
    id: 'D6',
    title: 'Abstinență Onestă (Zero Halucinație) + Replanning pe Date Lipsă',
    goal: 'Refuză onest entități inventate (zorgblat) fără a inventa fapte, și pivotează prin replanning când lipsește un atribut specific pe o entitate cunoscută.',
    turns: [
      {
        user: 'What do zorgblats eat on Mars?',
        highlight: true,
        checks: { mustMatch: [/zorgblat/i, /don't have any verified knowledge/i], minRewrites: 1 },
      },
      {
        user: 'What is the melting point of a guitar?',
        highlight: true,
        checks: { mustMatch: [/guitar/i, /don't record|missing|used for|music/i], minRewrites: 1 },
      },
    ],
  },
];

export const DIVERSITY_PROMPTS = [
  "I've been thinking about octopuses today.",
  'Playing minor chords on a guitar feels very calming.',
  'Tell me something interesting about Mars.',
];
