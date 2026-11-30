// On-device dictation only. The Web Speech API may send audio to a remote service in some browsers, so it is
// used exclusively when the browser exposes `processLocally` and accepts it. Otherwise dictation is
// unavailable and the physician types. No audio or transcript is stored or sent by this module.
type RecognitionEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};
type RecognitionConstructor = { new (): Recognition; prototype: Recognition };

// Dictation is enabled only for languages whose FAST clinical lexicon is reviewed. For other interface languages
// it reports `language` instead of transcribing text that the engine cannot interpret safely.
const LANGUAGE_TAGS: Record<string, string> = { es: 'es-ES', pt: 'pt-PT', en: 'en-GB', zh: 'zh-CN' };

function recognitionConstructor(): RecognitionConstructor | null {
  const scope = globalThis as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export function localSpeechAvailable(): boolean {
  const Ctor = recognitionConstructor();
  return Ctor !== null && 'processLocally' in Ctor.prototype;
}

export type DictationOutcome = { transcript: string } | { error: 'unavailable' | 'language' | 'denied' | 'failed' | 'empty' };

/** Listens once and resolves with the transcript. The caller must show it for confirmation before using it. */
export function dictateOnce(language: string): { result: Promise<DictationOutcome>; stop: () => void } {
  const Ctor = recognitionConstructor();
  if (!Ctor || !localSpeechAvailable()) return { result: Promise.resolve({ error: 'unavailable' }), stop: () => undefined };
  const recognition = new Ctor();
  const tag = LANGUAGE_TAGS[language.split('-')[0] ?? ''];
  if (!tag) return { result: Promise.resolve({ error: 'language' }), stop: () => undefined };
  recognition.lang = tag;
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  recognition.processLocally = true;
  let transcript = '';
  const result = new Promise<DictationOutcome>(resolve => {
    recognition.onresult = event => { transcript = Array.from(event.results, row => row[0]?.transcript ?? '').join(' ').trim(); };
    recognition.onerror = event => {
      resolve({ error: event.error === 'language-not-supported' ? 'language' : event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'denied' : 'failed' });
    };
    recognition.onend = () => resolve(transcript ? { transcript } : { error: 'empty' });
  });
  try { recognition.start(); } catch { return { result: Promise.resolve({ error: 'failed' }), stop: () => undefined }; }
  return { result, stop: () => recognition.stop() };
}
