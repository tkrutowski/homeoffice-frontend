import { queryClient } from '@/config/queryClient';
import { adminKeys } from '@/features/admin/_shared/queryKeys';
import { accountKeys } from '@/features/account/_shared/queryKeys';
import { mockAdminUsers, mockPrivileges, mockRoles } from '@/features/admin/_shared/storybook/fixtures';
import { useAuthorizationStore } from '@/stores/authorization';

// authorities: ROLE_ADMIN, exp: 2099 - tylko do odczytu uprawnień w komponentach (nie trafia do żadnego API)
const mockAdminToken =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  'eyJhdXRob3JpdGllcyI6WyJST0xFX0xJQlJBUlkiLCJST0xFX0FETUlOIl0sImV4cCI6NDA3MDkwODgwMH0.' +
  'signature';

/** Administrator z listą użytkowników, rolami i uprawnieniami Anny (id 2) w cache Query. */
export function setupAdminStorybookStores() {
  const authStore = useAuthorizationStore();
  authStore.accessToken = mockAdminToken;
  authStore.isAuthenticated = true;
  authStore.username = 'tomek';

  queryClient.setQueryData(adminKeys.users(), mockAdminUsers);
  queryClient.setQueryData(adminKeys.roles(), mockRoles);
  queryClient.setQueryData(adminKeys.userPrivileges(2), mockPrivileges);
  queryClient.setQueryData(adminKeys.userPrivileges(3), []);
  queryClient.setQueryData(accountKeys.profile(), { ...mockAdminUsers[0] });
}
