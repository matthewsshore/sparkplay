/** What the microphone button says, in words a 5-year-old's grown-up can read to them. */

export type VoiceNotice = 'denied' | 'no-mic' | 'unsupported' | 'silent' | 'failed';

export const NOTICES: Record<VoiceNotice, string> = {
  denied: 'I can’t hear you yet. Ask a grown-up to allow the microphone, or type instead.',
  'no-mic': 'I couldn’t find a microphone. You can type instead.',
  unsupported: 'Talking doesn’t work in this browser. You can type instead.',
  silent: 'I didn’t hear any words. Try again a little louder!',
  failed: 'Oops, I couldn’t understand that. Try again, or type instead.',
};

export type VoicePhase =
  | { phase: 'idle' }
  | { phase: 'listening'; seconds: number }
  | { phase: 'thinking'; download: number | null };

/** The button's accessible name and the status line under the text box. */
export function voiceLabels(state: VoicePhase): { button: string; status: string | null } {
  switch (state.phase) {
    case 'idle':
      return { button: 'Talk to Pixel', status: null };
    case 'listening':
      return { button: 'Stop talking', status: 'Listening… tap the button when you’re done.' };
    case 'thinking':
      return {
        button: 'Writing down your words',
        status:
          state.download !== null && state.download < 100
            ? `Getting Pixel’s ears ready… ${state.download}%`
            : 'Writing down your words…',
      };
  }
}
