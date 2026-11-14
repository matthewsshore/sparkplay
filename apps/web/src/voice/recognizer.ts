/**
 * The page's side of the speech worker: one worker per tab, started on the first tap of a
 * microphone button (the model is only downloaded when a kid actually wants to talk).
 */
import { VOICE_MODEL, VOICE_MODELS_PATH } from './config';
import { downloadPercent } from './transcript';
import type { VoiceReply, VoiceRequest } from './worker';

type Progress = (percent: number) => void;

let worker: Worker | undefined;
let ready: Promise<void> | undefined;
let nextId = 1;
const waiting = new Map<number, { resolve: (text: string) => void; reject: (e: Error) => void }>();
const listeners = new Set<Progress>();
const files = new Map<string, { loaded: number; total: number }>();

function start(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', (event: MessageEvent<VoiceReply>) => {
    const reply = event.data;
    if (reply.type === 'progress') {
      files.set(reply.file, { loaded: reply.loaded, total: reply.total });
      const percent = downloadPercent(files);
      for (const listener of listeners) listener(percent);
    } else if (reply.type === 'text') {
      waiting.get(reply.id)?.resolve(reply.text);
      waiting.delete(reply.id);
    } else if (reply.type === 'error' && reply.id !== undefined) {
      waiting.get(reply.id)?.reject(new Error(reply.message));
      waiting.delete(reply.id);
    }
  });
  return worker;
}

/** Starts loading the model (once); resolves when it's ready to listen. */
export function prepare(onProgress?: Progress): Promise<void> {
  if (onProgress) listeners.add(onProgress);
  ready ??= new Promise<void>((resolve, reject) => {
    const w = start();
    const onReply = (event: MessageEvent<VoiceReply>) => {
      if (event.data.type === 'ready') resolve();
      else if (event.data.type === 'error' && event.data.id === undefined) {
        ready = undefined;
        reject(new Error(event.data.message));
      } else return;
      w.removeEventListener('message', onReply);
    };
    w.addEventListener('message', onReply);
    w.postMessage({ type: 'load' } satisfies VoiceRequest);
  });
  return ready.finally(() => {
    if (onProgress) listeners.delete(onProgress);
  });
}

/** Turns 16 kHz mono samples into text, on this device. */
export async function transcribe(audio: Float32Array, onProgress?: Progress): Promise<string> {
  await prepare(onProgress);
  const id = nextId++;
  return new Promise<string>((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    start().postMessage({ type: 'transcribe', id, audio } satisfies VoiceRequest, [audio.buffer]);
  });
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
