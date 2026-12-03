import { onBeforeUnmount, readonly, ref, type Ref } from 'vue';

/**
 * Reaktywne `window.matchMedia(query).matches`, np. `useMediaQuery('(min-width: 768px)')` (= Tailwind `md`).
 * Do przełączania logiki (inne zapytanie, inny komponent); sam wygląd rób klasami `md:`.
 */
export function useMediaQuery(query: string): Readonly<Ref<boolean>> {
  const mediaQuery = window.matchMedia(query);
  const matches = ref(mediaQuery.matches);
  const onChange = (event: MediaQueryListEvent) => (matches.value = event.matches);
  mediaQuery.addEventListener('change', onChange);
  onBeforeUnmount(() => mediaQuery.removeEventListener('change', onChange));
  return readonly(matches);
}
