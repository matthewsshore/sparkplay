/**
 * Records the microphone and turns the result into what Whisper hears: 16 kHz mono samples.
 * Nothing is stored or sent: the samples go straight to the on-device recognizer.
 */
import { VOICE_SAMPLE_RATE } from './config';

export type MicProblem = 'unsupported' | 'denied' | 'no-mic';

export class MicError extends Error {
  constructor(readonly problem: MicProblem) {
    super(problem);
  }
}

export function canRecord(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof OfflineAudioContext !== 'undefined'
  );
}

export interface Recording {
  /** Stops and returns the samples. */
  stop(): Promise<Float32Array>;
  /** Stops and throws the audio away. */
  cancel(): void;
}

export async function startRecording(): Promise<Recording> {
  if (!canRecord()) throw new MicError('unsupported');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
  } catch (error) {
    const name = (error as { name?: string }).name;
    throw new MicError(
      name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'no-mic',
    );
  }
  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(stream);
  recorder.addEventListener('dataavailable', (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  });
  const stopped = new Promise<void>((resolve) =>
    recorder.addEventListener('stop', () => resolve()),
  );
  const release = () => {
    for (const track of stream.getTracks()) track.stop();
  };
  recorder.start();
  return {
    async stop() {
      if (recorder.state !== 'inactive') recorder.stop();
      await stopped;
      release();
      return toWhisperSamples(new Blob(chunks, { type: recorder.mimeType }));
    },
    cancel() {
      if (recorder.state !== 'inactive') recorder.stop();
      release();
    },
  };
}

/** Decodes a recording and resamples it to 16 kHz mono. */
async function toWhisperSamples(blob: Blob): Promise<Float32Array> {
  const data = await blob.arrayBuffer();
  const decoder = new AudioContext();
  try {
    const decoded = await decoder.decodeAudioData(data);
    const length = Math.max(1, Math.ceil(decoded.duration * VOICE_SAMPLE_RATE));
    const offline = new OfflineAudioContext(1, length, VOICE_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0).slice();
  } finally {
    void decoder.close();
  }
}
