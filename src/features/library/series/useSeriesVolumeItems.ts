import { computed, type MaybeRefOrGetter, toValue } from 'vue';
import type { Book } from '@/features/library/catalog/types';
import type { SeriesNewVolume } from '@/features/library/series/types';
import { useBooksInSeriesQuery } from '@/features/library/catalog/queries/useBooksQueries';
import { useSeriesNewVolumesQuery } from '@/features/library/series/queries/useSeriesQueries';
import { UtilsService } from '@/service/UtilsService';
import { compareVolumeNo, volumeState, type VolumeState } from '@/features/library/series/seriesVolumes';

export type SeriesVolumeListItem =
  | { key: string; state: VolumeState; no: string; title: string; cover: string | null; book: Book; volume?: never }
  | {
      key: string;
      state: 'new';
      no: string;
      title: string;
      cover: string | null;
      volume: SeriesNewVolume;
      book?: never;
    };

/**
 * Tomy cyklu bez AI: książki z katalogu (`GET /book/series/{id}`, stan z `shelfStatus`) + zapamiętane nowe tomy
 * (`GET /series/{id}/new-volumes`), posortowane po numerze tomu. Wspólne dla `SeriesVolumes` i paska postępu
 * w `SeriesAssistantDialog` (ten sam klucz zapytań - bez dodatkowych żądań).
 */
export function useSeriesVolumeItems(seriesId: MaybeRefOrGetter<number>) {
  const id = computed(() => toValue(seriesId));
  const { data: booksData, isLoading } = useBooksInSeriesQuery(id);
  const { data: newVolumesData } = useSeriesNewVolumesQuery(id);

  const items = computed<SeriesVolumeListItem[]>(() => {
    const books: SeriesVolumeListItem[] = (booksData.value ?? []).map(book => ({
      key: `b${book.id}`,
      state: volumeState(book),
      no: book.bookInSeriesNo ?? '',
      title: book.title,
      cover: book.cover || null,
      book,
    }));
    const fresh: SeriesVolumeListItem[] = (newVolumesData.value ?? []).map(volume => ({
      key: `n${volume.id}`,
      state: 'new' as const,
      no: volume.bookInSeriesNo ?? '',
      title: volume.title,
      cover: volume.cover,
      volume,
    }));
    return [...books, ...fresh].sort((a, b) => compareVolumeNo(a.no, b.no) || a.title.localeCompare(b.title, 'pl'));
  });

  /** Np. „przeczytane 4 z 8 · czytasz tom 5 · 1 nowy spoza biblioteki”. */
  const progressLabel = computed(() => {
    const readCount = items.value.filter(item => item.state === 'read').length;
    const inCatalogCount = items.value.filter(item => item.state !== 'new').length;
    const newCount = items.value.length - inCatalogCount;
    const parts = [`przeczytane ${readCount} z ${inCatalogCount}`];
    const reading = items.value.filter(item => item.state === 'reading');
    if (reading.length) parts.push(`czytasz ${reading.map(item => `tom ${item.no || '?'}`).join(', ')}`);
    if (newCount) {
      parts.push(`${newCount} ${UtilsService.pluralPl(newCount, 'nowy', 'nowe', 'nowych')} spoza biblioteki`);
    }
    return parts.join(' · ');
  });

  return { items, progressLabel, isLoading };
}
