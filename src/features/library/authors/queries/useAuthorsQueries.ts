import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchAuthors, fetchAuthorsPage, fetchAuthorStatistics } from '@/features/library/authors/api/authorsApi';
import { libraryKeys, type AuthorPageParams } from '@/features/library/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useAuthorsListQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: libraryKeys.authors.list(),
    queryFn: fetchAuthors,
    enabled: computed(() => toValue(enabled)),
  });
}

export function useAuthorsPageQuery(params: MaybeRefOrGetter<AuthorPageParams>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.authors.page(toValue(params)),
    () => [toValue(params)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchAuthorsPage(...argsFor(queryKey)),
    refetchOnWindowFocus: false,
  });
}

export function useAuthorStatisticsQuery() {
  return useQuery({
    queryKey: libraryKeys.authors.statistics(),
    queryFn: fetchAuthorStatistics,
  });
}
