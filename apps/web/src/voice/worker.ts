/**
 * The speech recognizer, in a web worker so the page stays smooth while Whisper runs. It loads
 * the model and engine only from this app (`/voice/`): remote models and CDN engines are off.
 * Audio arrives as 16 kHz mono samples and never leaves the device.
 */
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import { VOICE_BASE, VOICE_ENGINE_FILES, VOICE_MODEL, VOICE_MODELS_PATH } from './config';

export type VoiceRequest =
  { type: 'load' } | { type: 'transcribe'; id: number; audio: Float32Array };
export type VoiceReply =
  | { type: 'progress'; file: string; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'text'; id: number; text: string }
  | { type: 'error'; id?: number; message: string };

const origin = self.location.origin;
env.allowRemoteModels = false;
env.allowLocalModels = true;
// A path, not a full URL: transformers.js only checks which local files exist for paths.
env.localModelPath = VOICE_MODELS_PATH;
const wasm = env.backends.onnx.wasm;
if (wasm) {
  wasm.wasmPaths = {
    mjs: `${origin}${VOICE_BASE}/ort/${VOICE_ENGINE_FILES.mjs}`,
    wasm: `${origin}${VOICE_BASE}/ort/${VOICE_ENGINE_FILES.wasm}`,
  };
}

const post = (reply: VoiceReply) => (self as unknown as Worker).postMessage(reply);

let recognizer: Promise<AutomaticSpeechRecognitionPipeline> | undefined;
function load(): Promise<AutomaticSpeechRecognitionPipeline> {
  recognizer ??= pipeline('automatic-speech-recognition', VOICE_MODEL, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status === 'progress' && p.file && p.total)
        post({ type: 'progress', file: p.file, loaded: p.loaded ?? 0, total: p.total });
    },
  });
  return recognizer;
}

self.addEventListener('message', (event: MessageEvent<VoiceRequest>) => {
  const request = event.data;
  if (request.type === 'load') {
    load().then(
      () => post({ type: 'ready' }),
      (error: unknown) => {
        recognizer = undefined;
        post({ type: 'error', message: String(error) });
      },
    );
    return;
  }
  load()
    .then((asr) => asr(request.audio))
    .then(
      (out: { text: string } | { text: string }[]) => {
        const text = Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text;
        post({ type: 'text', id: request.id, text });
      },
      (error: unknown) => post({ type: 'error', id: request.id, message: String(error) }),
    );
});
