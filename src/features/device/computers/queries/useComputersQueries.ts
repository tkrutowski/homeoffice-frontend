import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchComputer, fetchComputers } from '@/features/device/computers/api/computersApi';
import { deviceKeys } from '@/features/device/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useComputersListQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: deviceKeys.computers.list(),
    queryFn: fetchComputers,
    enabled: computed(() => toValue(enabled)),
  });
}

export function useComputerQuery(computerId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => deviceKeys.computers.detail(toValue(computerId)),
    () => [toValue(computerId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchComputer(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(computerId) > 0),
  });
}
