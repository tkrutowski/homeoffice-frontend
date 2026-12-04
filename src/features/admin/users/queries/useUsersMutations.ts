import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { adminKeys } from '@/features/admin/_shared/queryKeys';
import {
  addUserRole,
  copyPrivileges,
  createAdminUser,
  deleteAdminUser,
  fetchUserPrivileges,
  removeUserRole,
  sendPasswordSetupLink,
  setUserEnabled,
  setUserLocked,
  updateAdminUser,
  updatePrivilege,
} from '@/features/admin/users/api/usersApi';
import type { AdminPrivilege, AdminUserDraft } from '@/features/admin/users/types';

export function useCreateAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { draft: AdminUserDraft; sendInvitation: boolean; copyFromUserId: number | null }) => {
      const created = await createAdminUser(input.draft, input.sendInvitation);
      if (input.copyFromUserId) await copyPrivileges(input.copyFromUserId, created.id);
      return created;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useUpdateAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAdminUser,
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useSetUserEnabledMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: boolean }) => setUserEnabled(id, enabled),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useSetUserLockedMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, locked }: { id: number; locked: boolean }) => setUserLocked(id, locked),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useDeleteAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAdminUser,
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

export function useSendPasswordSetupLinkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendPasswordSetupLink,
    // Nowe daty zaproszenia na liście.
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.users() }),
  });
}

/**
 * Włączenie roli: POST (backend daje poziomy `NULL`), a dla ról z poziomami od razu „Własne” w trzech kolumnach -
 * sama rola bez poziomów nic by nie dawała.
 */
export function useAddUserRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, roleId, withLevels }: { userId: number; roleId: number; withLevels: boolean }) => {
      await addUserRole(userId, roleId);
      if (!withLevels) return;
      const added = (await fetchUserPrivileges(userId)).find(privilege => privilege.role.id === roleId);
      if (added) await updatePrivilege({ ...added, read: 'READ', write: 'WRITE', delete: 'DELETE' });
    },
    onSettled: (_data, _error, { userId }) =>
      queryClient.invalidateQueries({ queryKey: adminKeys.userPrivileges(userId) }),
  });
}

export function useRemoveUserRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleId }: { userId: number; roleId: number }) => removeUserRole(userId, roleId),
    onSettled: (_data, _error, { userId }) =>
      queryClient.invalidateQueries({ queryKey: adminKeys.userPrivileges(userId) }),
  });
}

/** Zmiana poziomu: od razu w cache (przyciski nie migają), przy błędzie powrót do poprzedniego stanu. */
export function useUpdatePrivilegeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePrivilege,
    onMutate: async (privilege: AdminPrivilege) => {
      const key = adminKeys.userPrivileges(privilege.idUser);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<AdminPrivilege[]>(key);
      queryClient.setQueryData<AdminPrivilege[]>(key, list =>
        (list ?? []).map(item => (item.id === privilege.id ? privilege : item))
      );
      return { previous };
    },
    onError: (_error, privilege, context) => {
      if (context?.previous) queryClient.setQueryData(adminKeys.userPrivileges(privilege.idUser), context.previous);
    },
    onSettled: (_data, _error, privilege) =>
      queryClient.invalidateQueries({ queryKey: adminKeys.userPrivileges(privilege.idUser) }),
  });
}
