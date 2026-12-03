import type { Book } from '@/features/library/catalog/types';
import type { Series } from '@/features/library/series/types';
import { ReadingStatus } from '@/features/library/shelf/types';

/** Stan tomu na liście cyklu: z `Book.shelfStatus` albo kandydat spoza biblioteki (id 0, ze sprawdzenia nowych). */
export type VolumeState = 'read' | 'reading' | 'onShelf' | 'catalog' | 'new';

export function volumeState(book: Book): VolumeState {
  if (!book.id) return 'new';
  if (book.shelfStatus === ReadingStatus.READ) return 'read';
  if (book.shelfStatus === ReadingStatus.READ_NOW) return 'reading';
  if (book.shelfStatus === ReadingStatus.NOT_READ) return 'onShelf';
  return 'catalog';
}

export const VOLUME_STATE_LABELS: Record<VolumeState, string> = {
  read: 'Przeczytana',
  reading: 'Czytam',
  onShelf: 'Na półce',
  catalog: 'W katalogu',
  new: 'Nowy – spoza biblioteki',
};

/** Kolory etykiet i segmentów paska postępu (light + dark). */
export const VOLUME_STATE_BADGE: Record<VolumeState, string> = {
  read: 'bg-green-100 text-green-800 dark:bg-green-900/60 dark:text-green-200',
  reading: 'bg-primary text-primary-contrast',
  onShelf: 'bg-surface-200 text-surface-800 dark:bg-surface-700 dark:text-surface-100',
  catalog: 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300',
  new: 'bg-green-50 text-green-700 ring-1 ring-green-600/30 dark:bg-green-950 dark:text-green-300',
};
export const VOLUME_STATE_SEGMENT: Record<VolumeState, string> = {
  read: 'bg-green-500',
  reading: 'bg-primary',
  onShelf: 'bg-surface-400 dark:bg-surface-500',
  catalog: 'bg-surface-200 dark:bg-surface-700',
  new: 'border border-dashed border-surface-400 dark:border-surface-500',
};

const compareNo = (a: string, b: string) => (a ?? '').localeCompare(b ?? '', 'pl', { numeric: true });

/** Numer tomu to tekst („1.5”, „10”) - sortujemy naturalnie, bez parsowania. */
export function sortVolumes(books: Book[]): Book[] {
  return [...books].sort(
    (a, b) => compareNo(a.bookInSeriesNo, b.bookInSeriesNo) || a.title.localeCompare(b.title, 'pl')
  );
}

const normalizeTitle = (title: string) =>
  (title ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Ten sam tom: ten sam tytuł albo (gdy oba mają numer) ten sam numer tomu. */
export function isSameVolume(a: Book, b: Book): boolean {
  if (normalizeTitle(a.title) === normalizeTitle(b.title)) return true;
  const noA = (a.bookInSeriesNo ?? '').trim();
  const noB = (b.bookInSeriesNo ?? '').trim();
  return !!noA && noA === noB;
}

export interface SeriesSourceLink {
  url: string;
  host: string;
  /** Źródło, z którego backend umie pobrać tomy (`GET /book/series/new`). */
  checkable: boolean;
}

const CHECKABLE_HOSTS = ['lubimyczytac.pl', 'legimi.pl', 'upolujebooka.pl'];

/** `Series.url` to lista adresów rozdzielonych `;;` (bywają duplikaty i pusty ogon). */
export function seriesLinks(series: Pick<Series, 'url'> | null | undefined): SeriesSourceLink[] {
  const seen = new Set<string>();
  return (series?.url ?? '')
    .split(';;')
    .map(url => url.trim())
    .filter(url => url && !seen.has(url) && seen.add(url))
    .map(url => {
      let host = url;
      try {
        host = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        /* zostaje surowy adres */
      }
      return { url, host, checkable: CHECKABLE_HOSTS.some(known => host.endsWith(known)) };
    });
}

/** „W trakcie”: coś czytam albo przeczytałem część (ale nie całość). */
export function isSeriesInProgress(series: Series): boolean {
  const read = series.readCount ?? 0;
  const total = series.bookCount ?? 0;
  return (series.readNowCount ?? 0) > 0 || (read > 0 && read < total);
}
