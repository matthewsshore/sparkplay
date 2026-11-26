import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VoiceButton } from '@/components/voice-button';
import { VOICE_ENGINE_FILES, VOICE_MODEL_FILES } from './config';
import { NOTICES, voiceLabels } from './messages';
import { cleanTranscript, downloadPercent, isSilent, joinText, MAX_TEXT } from './transcript';

describe('voice transcripts', () => {
  it('tidies what Whisper heard', () => {
    expect(cleanTranscript('  I want a   dragon game. ')).toBe('I want a dragon game.');
    expect(cleanTranscript('a cat [BLANK_AUDIO] that jumps')).toBe('a cat that jumps');
  });

  it('treats things Whisper "hears" in silence as no words', () => {
    for (const noise of [
      '[BLANK_AUDIO]',
      '(wind blowing)',
      'Thank you.',
      'Thanks for watching!',
      ' you ',
      '',
    ])
      expect(cleanTranscript(noise), noise).toBe('');
    // Real sentences that contain those words stay.
    expect(cleanTranscript('Thank you, can the cat fly?')).toBe('Thank you, can the cat fly?');
  });

  it('spots silence', () => {
    expect(isSilent(new Float32Array(16_000))).toBe(true);
    expect(isSilent(new Float32Array([0, 0.01, -0.015]))).toBe(true);
    expect(isSilent(new Float32Array([0, 0.3, 0]))).toBe(false);
  });

  it('adds spoken words to what is typed, within the box limit', () => {
    expect(joinText('', 'a ninja cat')).toBe('a ninja cat');
    expect(joinText('I want ', 'a ninja cat')).toBe('I want a ninja cat');
    expect(joinText('x'.repeat(MAX_TEXT), 'more')).toHaveLength(MAX_TEXT);
    // Spoken words keep to the box's own limit ("Make my own": 300).
    expect(joinText('x'.repeat(290), 'a purple dragon made of clouds', 300)).toHaveLength(300);
  });

  it('adds up download progress across files', () => {
    expect(downloadPercent(new Map())).toBe(0);
    expect(
      downloadPercent(
        new Map([
          ['a', { loaded: 50, total: 100 }],
          ['b', { loaded: 0, total: 100 }],
        ]),
      ),
    ).toBe(25);
  });
});

describe('voice button', () => {
  it('is a labelled microphone button once voice is available', () => {
    const html = renderToStaticMarkup(<VoiceButton inputId="message" initiallyAvailable />);
    expect(html).toContain('aria-label="Talk to Pixel"');
    expect(html).toContain('type="button"');
    expect(html).toContain('size-12'); // a 48px touch target
  });

  it('renders nothing until the browser says it can record', () => {
    expect(renderToStaticMarkup(<VoiceButton inputId="message" />)).toBe('');
  });

  it('says what is happening in plain words', () => {
    expect(voiceLabels({ phase: 'idle' }).status).toBeNull();
    expect(voiceLabels({ phase: 'listening', seconds: 3 }).button).toBe('Stop talking');
    expect(voiceLabels({ phase: 'thinking', download: 40 }).status).toContain('40%');
    expect(voiceLabels({ phase: 'thinking', download: null }).status).toBe(
      'Writing down your words…',
    );
    for (const text of Object.values(NOTICES)) expect(text.length).toBeLessThan(90);
  });
});

describe('voice privacy', () => {
  const worker = readFileSync(join(import.meta.dirname, 'worker.ts'), 'utf8');

  it('never loads models from the internet', () => {
    expect(worker).toContain('env.allowRemoteModels = false');
  });

  it('serves its own engine instead of a CDN', () => {
    expect(worker).toContain('wasm.wasmPaths =');
    expect(worker).not.toMatch(/https?:\/\//);
    expect(VOICE_ENGINE_FILES.wasm).toMatch(/\.wasm$/);
    expect(VOICE_MODEL_FILES).toContain('preprocessor_config.json');
  });
});
