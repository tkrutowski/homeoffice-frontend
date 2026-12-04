import type { Book, SeriesVolume } from '@/features/library/catalog/types';
import type { Series } from '@/features/library/series/types';
import { ReadingStatus } from '@/features/library/shelf/types';

/** Stan tomu na liście cyklu: z `Book.shelfStatus` albo nowy tom ze źródła (`SeriesNewVolume`). */
export type VolumeState = 'read' | 'reading' | 'onShelf' | 'catalog' | 'new';

export function volumeState(book: Book): VolumeState {
  if (book.shelfStatus === ReadingStatus.READ) return 'read';
  if (book.shelfStatus === ReadingStatus.READ_NOW) return 'reading';
  if (book.shelfStatus === ReadingStatus.NOT_READ) return 'onShelf';
  return 'catalog';
}

/** Stan tomu z odpowiedzi asystenta (`SeriesVolume.status` + `bookId`) w tej samej skali co lista cyklu. */
export function answerVolumeState(volume: SeriesVolume): VolumeState {
  if (volume.status === 'READ') return 'read';
  if (volume.status === 'READING') return 'reading';
  if (volume.status === 'ON_SHELF') return 'onShelf';
  return volume.bookId !== null ? 'catalog' : 'new';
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

/** Numer tomu to tekst („1.5”, „10”) - porównanie naturalne, bez parsowania. */
export const compareVolumeNo = (a: string, b: string) => (a ?? '').localeCompare(b ?? '', 'pl', { numeric: true });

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

export interface SeriesSourceInfo {
  /** Host bez `www.`, np. lubimyczytac.pl; pusty, gdy to nie jest adres strony. */
  host: string;
  /** Poprawny adres http(s). */
  valid: boolean;
  /** Serwis, z którego backend czyta tomy (lubimyczytac / legimi / upolujebooka). */
  supported: boolean;
  /** Pytania asystenta AI o cykl działają tylko z lubimyczytac.pl (`/cykl/`, `/seria/`). */
  assistant: boolean;
  /** Adres wygląda na stronę książki, a nie cyklu - sprawdzanie tomów nic nie znajdzie. */
  bookPage: boolean;
}

/**
 * Rozpoznanie adresu źródła w oknie cyklu. Strony cykli: lubimyczytac `/cykl/…` i `/seria/…`,
 * upolujebooka `/cykl,…`, legimi - strona serii (książki to `/ebook-…` / `/audiobook-…`).
 * Ostrzegamy tylko przy znanych wzorcach stron książek, żeby nie odrzucać poprawnych adresów.
 */
export function describeSeriesSource(url: string): SeriesSourceInfo {
  const trimmed = url.trim();
  let parsed: URL | null = null;
  try {
    parsed = /^https?:\/\//i.test(trimmed) ? new URL(trimmed) : null;
  } catch {
    parsed = null;
  }
  if (!parsed) return { host: '', valid: false, supported: false, assistant: false, bookPage: false };
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const path = parsed.pathname.toLowerCase();
  const supported = CHECKABLE_HOSTS.some(known => host.endsWith(known));
  let bookPage = false;
  if (host.endsWith('lubimyczytac.pl')) bookPage = path.startsWith('/ksiazka/') || path.startsWith('/audiobook/');
  else if (host.endsWith('legimi.pl')) bookPage = /^\/(ebook|audiobook)/.test(path);
  else if (host.endsWith('upolujebooka.pl')) bookPage = /^\/(ebook|audiobook|ksiazka)[,/]/.test(path);
  const assistant = host.endsWith('lubimyczytac.pl') && /^\/(cykl|seria)\//.test(path);
  return { host, valid: true, supported, assistant, bookPage };
}

/** Adresy z formularza → `Series.url` (`;;`, bez pustych i powtórzeń). */
export function joinSeriesUrls(urls: string[]): string {
  return [...new Set(urls.map(url => url.trim()).filter(Boolean))].join(';;');
}
