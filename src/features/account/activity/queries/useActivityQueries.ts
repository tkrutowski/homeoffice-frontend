import { useQuery } from '@tanstack/vue-query';
import { toValue, type MaybeRefOrGetter } from 'vue';
import { fetchMyActivity } from '@/features/account/activity/api/activityApi';
import { accountKeys } from '@/features/account/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useMyActivityQuery(limit: MaybeRefOrGetter<number> = 10) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => accountKeys.activity(toValue(limit)),
    () => [toValue(limit)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchMyActivity(...argsFor(queryKey)),
  });
}
