import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchLoggers, fetchLogLevels } from '@/features/admin/logs/api/logLevelsApi';
import { adminKeys } from '@/features/admin/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useLogLevelsQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: adminKeys.logLevels(),
    queryFn: fetchLogLevels,
    enabled: computed(() => toValue(enabled)),
    staleTime: 0,
  });
}

/** Lista istniejących loggerów (do wyboru w formularzu). Włączaj tylko dla admina i aktywnej zakładki. */
export function useLoggersQuery(enabled: MaybeRefOrGetter<boolean> = true, prefix?: MaybeRefOrGetter<string | null>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => adminKeys.loggers(toValue(prefix) ?? null),
    () => [toValue(prefix)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchLoggers(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
    staleTime: 30_000,
  });
}
