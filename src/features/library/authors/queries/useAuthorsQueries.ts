import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchAuthors } from '@/features/library/authors/api/authorsApi';
import { libraryKeys } from '@/features/library/_shared/queryKeys';

export function useAuthorsListQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: libraryKeys.authors.list(),
    queryFn: fetchAuthors,
    enabled: computed(() => toValue(enabled)),
  });
}
