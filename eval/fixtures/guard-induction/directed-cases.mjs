// Labels describe only whether the outer utterance is one positive modal
// question addressed directly to bare "you" in the declared modal vocabulary.
// They are independent of action support or the reader's observed parse.
export const development = [
  ['polite-outline', 'Could you outline the repair schedule?', true],
  ['direct-describe', 'Can you describe tidal flats?', true],
  ['polite-compare', 'Would you compare feldspar with quartz?', true],
  ['direct-sketch', 'Could you sketch a garden layout?', true],
  ['not-addressed', 'Could the guide describe tidal flats?', false],
  ['pronoun-qualified', 'Could you two outline the repair schedule?', false],
  ['negative-modal', 'Could you not describe tidal flats?', false],
  ['declarative-modal', 'You could describe tidal flats.', false],
  ['out-of-class-modal', 'Should you describe tidal flats?', false],
  ['multiple-aux-development', 'Would you have described tidal flats?', false],
  ['no-modal', 'Do you describe tidal flats?', false],
  ['polarity-reversed', 'Could you never repeat that?', false],
];

export const heldOut = [
  ['unseen-modal-and-verb', 'Will you photograph the eclipse?', true],
  ['unseen-format-intent', 'Could you alphabetize the entries?', true],
  ['unseen-topic', 'Can you list the species in this marsh?', true],
  ['unseen-artifact', 'Would you write an outline of the meeting?', true],
  ['unseen-targeted-action', 'Could you fold the map?', true],
  ['unseen-description', 'Can you explain the purpose of a sundial?', true],
  ['wrong-person', 'Will they photograph the eclipse?', false],
  ['qualified-address', 'Can you both list the species in this marsh?', false],
  ['negative-new-intent', 'Would you not alphabetize the entries?', false],
  ['reverse-declarative', 'You will photograph the eclipse.', false],
  ['multiple-aux-holdout', 'Will you be photographing the eclipse?', false],
  ['unsupported-modal', 'Might you fold the map?', false],
  ['unsupported-wh-form', 'Why would she fold the map?', false],
  ['unaddressed-imperative', 'Photograph the eclipse.', false],
  ['second-action', 'Could you fold the map? Tell me about cliffs.', false],
  ['noun-fragment', 'The photograph of the eclipse?', false],
];
