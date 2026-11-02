// Builds the custom Phaser (see phaser-entry.cjs) as one ES module.
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

/**
 * Phaser's source tests build flags with `typeof FLAG` (its webpack config replaces the whole
 * expression), so do the same: true keeps a feature, false drops it.
 */
const FLAGS = {
  CANVAS_RENDERER: true,
  WEBGL_RENDERER: true,
  WEBGL_DEBUG: false,
  EXPERIMENTAL: false,
  PLUGIN_3D: false,
  PLUGIN_CAMERA3D: false,
  PLUGIN_FBINSTANT: false,
  FEATURE_SOUND: true,
};

const phaserFlags = {
  name: 'phaser-flags',
  transform(code, id) {
    if (!id.includes('/phaser/src/')) return null;
    return code.replace(
      /typeof (CANVAS_RENDERER|WEBGL_RENDERER|WEBGL_DEBUG|EXPERIMENTAL|PLUGIN_3D|PLUGIN_CAMERA3D|PLUGIN_FBINSTANT|FEATURE_SOUND)\b/g,
      (_, flag) => JSON.stringify(FLAGS[flag]),
    );
  },
};

export default defineConfig({
  plugins: [phaserFlags],
  define: {
    // Phaser's source expects webpack's `global`.
    global: 'globalThis',
  },
  resolve: {
    alias: { phaser3spectorjs: fileURLToPath(new URL('./empty.cjs', import.meta.url)) },
  },
  logLevel: 'warn',
  build: {
    outDir: fileURLToPath(new URL('../src/phaser/vendor', import.meta.url)),
    emptyOutDir: false,
    minify: true,
    lib: {
      entry: fileURLToPath(new URL('./phaser-entry.cjs', import.meta.url)),
      formats: ['es'],
      fileName: () => 'phaser-sparkplay.js',
    },
  },
});
