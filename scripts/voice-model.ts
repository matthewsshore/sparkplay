/**
 * `pnpm voice:model [--if-missing]`
 *
 * Puts the files for on-device voice input into `apps/web/public/voice/` (not in git): the
 * Whisper model, downloaded once from Hugging Face, and the ONNX Runtime WebAssembly engine,
 * copied from `node_modules`. The web app serves them itself, so kids' browsers never contact
 * a third party. `--if-missing` skips the download when the model is already there and doesn't
 * fail when offline (the app then just hides the microphone).
 */
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  VOICE_ENGINE_FILES,
  VOICE_MODEL,
  VOICE_MODEL_FILES,
} from '../apps/web/src/voice/config.ts';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { 'if-missing': { type: 'boolean' } },
  strict: true,
});
const web = join(import.meta.dirname, '..', 'apps', 'web');
const out = join(web, 'public', 'voice');

// The engine: copied from the onnxruntime-web that transformers.js uses.
const requireFromWeb = createRequire(join(web, 'package.json'));
const transformers = requireFromWeb.resolve('@huggingface/transformers');
const ortEntry = createRequire(transformers).resolve('onnxruntime-web');
const ort = ortEntry.slice(
  0,
  ortEntry.lastIndexOf('/onnxruntime-web/') + '/onnxruntime-web'.length,
);
mkdirSync(join(out, 'ort'), { recursive: true });
for (const file of Object.values(VOICE_ENGINE_FILES))
  copyFileSync(join(ort, 'dist', file), join(out, 'ort', file));

// The model: downloaded once.
const modelDir = join(out, 'models', VOICE_MODEL);
const missing = VOICE_MODEL_FILES.filter((f) => !existsSync(join(modelDir, f)));
if (missing.length === 0) {
  console.log(`Voice files ready in ${out}`);
  process.exit(0);
}
try {
  for (const file of missing) {
    const url = `https://huggingface.co/${VOICE_MODEL}/resolve/main/${file}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const data = Buffer.from(await res.arrayBuffer());
    mkdirSync(dirname(join(modelDir, file)), { recursive: true });
    writeFileSync(join(modelDir, file), data);
    console.log(`  ${file} (${(data.length / 1e6).toFixed(1)} MB)`);
  }
  const mb = VOICE_MODEL_FILES.reduce((n, f) => n + statSync(join(modelDir, f)).size, 0) / 1e6;
  console.log(`Voice model ${VOICE_MODEL} ready (${mb.toFixed(0)} MB) in ${modelDir}`);
} catch (error) {
  console.error(`Couldn't download the voice model: ${(error as Error).message}`);
  if (!values['if-missing']) process.exit(1);
  console.error('Voice input stays hidden until `pnpm voice:model` succeeds.');
}
