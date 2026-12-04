import { ref } from 'vue';

const STORAGE_KEY = 'libraryAskRecent';
const MAX_RECENT = 5;

function load(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

// Poziom modułu: jedna lista na kartę przeglądarki (okno „Zapytaj bibliotekę” jest jedno).
const recent = ref<string[]>(load());

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recent.value));
}

/**
 * Ostatnie pytania „Zapytaj bibliotekę” - tylko w tej przeglądarce (`localStorage`), najwyżej 5,
 * najnowsze pierwsze, bez powtórzeń (bez względu na wielkość liter).
 */
export function useRecentAsks() {
  function remember(question: string) {
    const text = question.trim();
    if (!text) return;
    const key = text.toLowerCase();
    recent.value = [text, ...recent.value.filter(item => item.toLowerCase() !== key)].slice(0, MAX_RECENT);
    save();
  }

  function clear() {
    recent.value = [];
    save();
  }

  return { recent, remember, clear };
}
