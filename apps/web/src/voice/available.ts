/**
 * Whether voice input can be offered here: all a page needs before the first tap of a
 * microphone button. The rest of the page's voice code (`./listen`) loads on that tap, and the
 * speech model's library (~530 KB) only in the speech worker once the kid talks.
 */
import { VOICE_MODEL, VOICE_MODELS_PATH } from './config';

export function canRecord(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof OfflineAudioContext !== 'undefined'
  );
}

/** Whether this app has the voice files (a dev setup without `pnpm voice:model` hides voice). */
export async function voiceInstalled(): Promise<boolean> {
  try {
    const res = await fetch(`${VOICE_MODELS_PATH}${VOICE_MODEL}/config.json`, { method: 'HEAD' });
    return res.ok;
  } catch {
    return false;
  }
}
