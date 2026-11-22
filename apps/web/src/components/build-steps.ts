/** Build checklist steps (shared by server screens and the client progress component). */
/** Where each build stage is in the four-step checklist. */
export function stepIndex(stage: string | undefined): number {
  switch (stage) {
    case 'building':
    case 'designing':
      return 1;
    case 'testing':
    case 'fixing':
      return 2;
    case 'polishing':
      return 3;
    case 'packing':
      return 4;
    case 'passed':
      return 5;
    default:
      return 0;
  }
}

export function defaultSteps(words: { hero?: string; extras?: string } = {}): string[] {
  return [
    'Planning the game',
    words.hero ? `Drawing the ${words.hero}` : 'Drawing your world',
    words.extras ? `Adding ${words.extras} and testing` : 'Testing that it works',
    'Making it look good',
    'Getting it ready to play',
  ];
}
