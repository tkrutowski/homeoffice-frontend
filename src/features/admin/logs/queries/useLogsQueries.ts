import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchLogsByDate } from '@/features/admin/logs/api/logsApi';
import { adminKeys } from '@/features/admin/_shared/queryKeys';
import type { LogsRangeParams } from '@/features/admin/logs/types';
import { bindQueryArgs } from '@/config/bindQueryArgs';

/** `params === null` → zapytanie nieaktywne. Zawsze świeże dane (`staleTime: 0`) - to logi, nie słownik. */
export function useLogsRangeQuery(params: MaybeRefOrGetter<LogsRangeParams | null>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => {
      const value = toValue(params);
      return adminKeys.logsRange(value ?? { from: '', to: '', levels: [], limit: 0, instance: null });
    },
    () => [toValue(params)!] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchLogsByDate(...argsFor(queryKey)),
    enabled: computed(() => toValue(params) !== null),
    staleTime: 0,
  });
}
