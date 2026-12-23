/**
 * The voice code a microphone button loads on its first tap (`import('@/voice/listen')`):
 * recording, the speech worker's page side and tidying what was heard.
 */
export { prepare, transcribe } from './recognizer';
export { MicError, startRecording, type Recording } from './recorder';
export { cleanTranscript, isSilent, joinText } from './transcript';
