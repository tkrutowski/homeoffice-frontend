import type { SeriesVolumeStatus } from '@/features/library/catalog/types';

/**
 * Wygląd statusu tomu cyklu: tokeny Tailwind/Prime z wariantami light + dark.
 * Status odróżnia też ikona i tekst, nie tylko kolor.
 * Pełne nazwy klas (bez składania stringów) - inaczej Tailwind ich nie wykryje.
 */
export interface SeriesVolumeStatusStyle {
  label: string;
  icon: string;
  /** Plakietka statusu (tło + kontrastowy tekst). */
  badge: string;
}

export const SERIES_VOLUME_STATUS_STYLES: Record<SeriesVolumeStatus, SeriesVolumeStatusStyle> = {
  READ: {
    label: 'Przeczytana',
    icon: 'pi pi-check-circle',
    badge: 'bg-green-600 text-white dark:bg-green-400 dark:text-surface-950',
  },
  READING: {
    label: 'Czytam',
    icon: 'pi pi-book',
    badge: 'bg-sky-600 text-white dark:bg-sky-400 dark:text-surface-950',
  },
  ON_SHELF: {
    label: 'Na półce',
    icon: 'pi pi-bookmark',
    badge: 'bg-amber-500 text-surface-950 dark:bg-amber-400',
  },
  NOT_IN_LIBRARY: {
    label: 'Brak w bibliotece',
    icon: 'pi pi-minus-circle',
    badge: 'bg-surface-200 text-surface-700 dark:bg-surface-700 dark:text-surface-200',
  },
};
