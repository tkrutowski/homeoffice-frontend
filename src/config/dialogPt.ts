import { computed } from 'vue';
import { useMediaQuery } from '@/composables/useMediaQuery';

/**
 * Wspólny wygląd okien (wzór: okno transakcji): treść z odstępami, stopka oddzielona linią,
 * etykiety nad polami bez dwukropków, na telefonie okno od dołu.
 */
export const dialogPt = {
  content: { class: 'flex flex-col gap-4' },
  footer: { class: 'border-t border-surface-200 pt-3 dark:border-surface-700' },
};

/** Szerokość okna formularza (np. `max-w-lg`) dokładana do tej klasy. */
export const dialogClass = 'w-[calc(100vw-1rem)]';

export const dialogLabelClass = 'text-sm font-semibold text-surface-700 dark:text-surface-300';

export const dialogHintClass = 'text-xs text-surface-600 dark:text-surface-400';

export const dialogErrorClass = 'text-xs text-red-600 dark:text-red-400';

/** `position` dla `Dialog`: środek od md, dół na telefonie. */
export function useDialogPosition() {
  const isMd = useMediaQuery('(min-width: 768px)');
  return computed(() => (isMd.value ? 'center' : 'bottom'));
}
