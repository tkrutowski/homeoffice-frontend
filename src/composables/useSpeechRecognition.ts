import { computed, onBeforeUnmount, ref } from 'vue';

/**
 * Minimalne deklaracje Web Speech API: `lib.dom` ma typy zdarzeń i wyników
 * (`SpeechRecognitionEvent`, `SpeechRecognitionErrorEvent`), ale nie samego `SpeechRecognition`.
 */
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type SpeechRecognitionWindow = {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

export type SpeechRecognitionStatus = 'idle' | 'listening' | 'error';

export interface UseSpeechRecognitionOptions {
  /** Domyślnie `pl-PL`. */
  lang?: string;
  /** Wywoływane przy każdym wyniku: pośrednim (`isFinal = false`) i końcowym. */
  onResult?: (transcript: string, isFinal: boolean) => void;
  /** Wywoływane po zakończeniu nasłuchu (po wyniku, błędzie albo zatrzymaniu). */
  onEnd?: () => void;
}

const DEFAULT_ERROR_MESSAGE = 'Nie udało się rozpoznać mowy. Spróbuj ponownie.';

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Brak dostępu do mikrofonu. Zezwól na jego użycie w ustawieniach przeglądarki.',
  'service-not-allowed': 'Brak dostępu do mikrofonu. Zezwól na jego użycie w ustawieniach przeglądarki.',
  'no-speech': 'Nie usłyszałem żadnej wypowiedzi. Spróbuj ponownie.',
  network: 'Rozpoznawanie mowy wymaga połączenia z internetem. Sprawdź sieć i spróbuj ponownie.',
  'audio-capture': 'Nie znaleziono mikrofonu. Sprawdź, czy jest podłączony.',
};

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const speechWindow = window as unknown as SpeechRecognitionWindow;
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

/** Czy przeglądarka ma Web Speech API (np. do pokazania skrótu mikrofonu bez tworzenia instancji). */
export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

/**
 * Dyktowanie przez Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), bez zewnętrznych bibliotek.
 * Gdy `isSupported === false` (np. Firefox), ukryj przycisk mikrofonu.
 * Uwaga: w Chrome rozpoznawanie mowy wysyła nagranie do serwerów Google.
 */
export function useSpeechRecognition(options: UseSpeechRecognitionOptions = {}) {
  const Recognition = getSpeechRecognitionConstructor();
  const isSupported = Recognition !== null;

  const status = ref<SpeechRecognitionStatus>('idle');
  const errorMessage = ref<string | null>(null);
  const isListening = computed(() => status.value === 'listening');

  let recognition: SpeechRecognitionLike | null = null;

  function start(): void {
    if (!Recognition || recognition) return;

    const instance = new Recognition();
    instance.lang = options.lang ?? 'pl-PL';
    instance.continuous = false;
    instance.interimResults = true;
    instance.maxAlternatives = 1;

    instance.onresult = event => {
      let transcript = '';
      let isFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        transcript += result[0]?.transcript ?? '';
        isFinal = result.isFinal;
      }
      options.onResult?.(transcript.trim(), isFinal);
      if (isFinal) instance.stop();
    };

    instance.onerror = event => {
      // 'aborted' to nasze własne przerwanie (stop / odmontowanie), nie błąd dla użytkownika.
      if (event.error === 'aborted') return;
      errorMessage.value = ERROR_MESSAGES[event.error] ?? DEFAULT_ERROR_MESSAGE;
      status.value = 'error';
    };

    instance.onend = () => {
      if (recognition !== instance) return;
      recognition = null;
      if (status.value === 'listening') status.value = 'idle';
      options.onEnd?.();
    };

    errorMessage.value = null;
    recognition = instance;
    try {
      instance.start();
      status.value = 'listening';
    } catch {
      recognition = null;
      errorMessage.value = DEFAULT_ERROR_MESSAGE;
      status.value = 'error';
    }
  }

  /** Kończy nasłuch i pozwala dokończyć rozpoznawanie tego, co już powiedziano. */
  function stop(): void {
    recognition?.stop();
  }

  function toggle(): void {
    if (recognition) {
      stop();
    } else {
      start();
    }
  }

  onBeforeUnmount(() => {
    if (!recognition) return;
    const instance = recognition;
    recognition = null;
    instance.onresult = null;
    instance.onerror = null;
    instance.onend = null;
    instance.abort();
  });

  return { isSupported, status, isListening, errorMessage, start, stop, toggle };
}
