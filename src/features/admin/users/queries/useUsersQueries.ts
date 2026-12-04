import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { adminKeys } from '@/features/admin/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';
import { fetchAdminUsers, fetchRoles, fetchUserPrivileges } from '@/features/admin/users/api/usersApi';

export function useAdminUsersQuery() {
  return useQuery({
    queryKey: adminKeys.users(),
    queryFn: fetchAdminUsers,
  });
}

export function useRolesQuery() {
  return useQuery({
    queryKey: adminKeys.roles(),
    queryFn: fetchRoles,
    staleTime: 10 * 60 * 1000,
  });
}

export function useUserPrivilegesQuery(userId: MaybeRefOrGetter<number | null>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => adminKeys.userPrivileges(toValue(userId) ?? 0),
    () => [toValue(userId) ?? 0] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchUserPrivileges(...argsFor(queryKey)),
    enabled: computed(() => (toValue(userId) ?? 0) > 0),
  });
}
