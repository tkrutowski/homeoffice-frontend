import { useInfiniteQuery, useQuery, type UseQueryOptions } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import {
  fetchAudiobookAvailability,
  fetchBook,
  fetchBooksByAuthor,
  fetchBooksInSeries,
  fetchBooksPage,
  fetchCategories,
  fetchNewBooksInSeries,
} from '@/features/library/catalog/api/booksApi';
import { libraryKeys, type BookPageParams } from '@/features/library/_shared/queryKeys';
import type { AudiobookAvailabilityResponse } from '@/features/library/shelf/types';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useBooksPageQuery(params: MaybeRefOrGetter<BookPageParams>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.books.page(toValue(params)),
    () => [toValue(params)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchBooksPage(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
    refetchOnWindowFocus: false,
  });
}

/** Lista doczytywana stronami („Pokaż więcej” na telefonie); te same filtry co `useBooksPageQuery`. */
export function useBooksInfiniteQuery(
  params: MaybeRefOrGetter<Omit<BookPageParams, 'page'>>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.books.infinite(toValue(params)),
    () => [toValue(params)] as const
  );
  return useInfiniteQuery({
    queryKey,
    queryFn: ({ queryKey, pageParam }) => {
      const [baseParams] = argsFor(queryKey);
      return fetchBooksPage({ ...baseParams, page: pageParam });
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.content.length, 0);
      return lastPage.content.length > 0 && loaded < lastPage.totalElements ? lastPage.number + 1 : undefined;
    },
    enabled: computed(() => toValue(enabled)),
    refetchOnWindowFocus: false,
  });
}

export function useBookQuery(bookId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.books.detail(toValue(bookId)),
    () => [toValue(bookId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchBook(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(bookId) > 0),
  });
}

export function useCategoriesQuery() {
  return useQuery({
    queryKey: libraryKeys.categories.list(),
    queryFn: fetchCategories,
  });
}

export function useBooksByAuthorQuery(authorId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.books.byAuthor(toValue(authorId)),
    () => [toValue(authorId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchBooksByAuthor(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(authorId) > 0),
  });
}

export function useBooksInSeriesQuery(seriesId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.books.bySeries(toValue(seriesId)),
    () => [toValue(seriesId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchBooksInSeries(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(seriesId) > 0),
  });
}

export function useNewBooksInSeriesQuery(
  seriesId: MaybeRefOrGetter<number>,
  url: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.books.newBySeries(toValue(seriesId), toValue(url)),
    () => [toValue(seriesId), toValue(url)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchNewBooksInSeries(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(seriesId) > 0 && toValue(url).length > 0),
  });
}

export function useAudiobookAvailabilityQuery(
  bookId: MaybeRefOrGetter<number>,
  enabled: MaybeRefOrGetter<boolean> = true,
  options?: Partial<UseQueryOptions<AudiobookAvailabilityResponse | null>>
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.books.audiobookAvailability(toValue(bookId)),
    () => [toValue(bookId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchAudiobookAvailability(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(bookId) > 0),
    ...options,
  });
}
