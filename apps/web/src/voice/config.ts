/**
 * Voice input: kids talk to Pixel and the words appear in the text box. Speech recognition runs
 * on the kid's own device (Whisper, through transformers.js in a web worker), so no audio ever
 * leaves it. The model and the WebAssembly engine are served by Sparkplay itself from
 * `/voice/` (`pnpm voice:model` puts them in `public/voice/`), never from a third-party CDN.
 */

/** The speech model: English Whisper "base", 8-bit (about 77 MB, downloaded once and cached). */
export const VOICE_MODEL = 'onnx-community/whisper-base.en';
/** Where the app serves the voice files. */
export const VOICE_BASE = '/voice';
export const VOICE_MODELS_PATH = `${VOICE_BASE}/models/`;

/** The model's files, relative to its folder (what `pnpm voice:model` downloads). */
export const VOICE_MODEL_FILES = [
  'config.json',
  'generation_config.json',
  'preprocessor_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/encoder_model_quantized.onnx',
  'onnx/decoder_model_merged_quantized.onnx',
] as const;

/** The ONNX Runtime WebAssembly engine files (copied from `onnxruntime-web`). */
export const VOICE_ENGINE_FILES = {
  mjs: 'ort-wasm-simd-threaded.asyncify.mjs',
  wasm: 'ort-wasm-simd-threaded.asyncify.wasm',
} as const;

/** The longest recording, in seconds (Whisper hears 30 s at a time; kids' turns are short). */
export const MAX_RECORDING_SECONDS = 20;
/** Whisper listens at 16 kHz mono. */
export const VOICE_SAMPLE_RATE = 16_000;
