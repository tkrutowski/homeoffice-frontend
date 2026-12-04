import httpCommon from '@/config/http-common';
import type { AdminPrivilege, AdminRole, AdminUser, AdminUserDraft } from '@/features/admin/users/types';

/** Administracja użytkownikami - wszystkie endpointy wymagają ROLE_ADMIN. */

export async function fetchAdminUsers(): Promise<AdminUser[]> {
  const response = await httpCommon.get<AdminUser[]>('/v1/user');
  return response.data ?? [];
}

/** Konto bez hasła (backend nadaje losowe); `sendInvitation` - od razu mail z linkiem do ustawienia hasła. */
export async function createAdminUser(draft: AdminUserDraft, sendInvitation: boolean): Promise<AdminUser> {
  const response = await httpCommon.post<AdminUser>(
    '/v1/user',
    { ...draft, enabled: true, notLocked: true },
    { params: { sendInvitation } }
  );
  return response.data;
}

export async function updateAdminUser(draft: AdminUserDraft): Promise<void> {
  await httpCommon.put('/v1/user/update', draft);
}

export async function setUserEnabled(id: number, enabled: boolean): Promise<void> {
  await httpCommon.put(`/v1/user/update/active/${id}`, null, { params: { enabled } });
}

/** Uwaga: parametr `lock` w backendzie ustawia `notLocked`, więc blokada = `lock=false`. */
export async function setUserLocked(id: number, locked: boolean): Promise<void> {
  await httpCommon.put(`/v1/user/update/lock/${id}`, null, { params: { lock: !locked } });
}

export async function deleteAdminUser(id: number): Promise<void> {
  await httpCommon.delete(`/v1/user/delete/${id}`);
}

/** Zaproszenie (konto bez logowania, 72 h) albo link do nowego hasła (24 h) - backend wybiera sam. */
export async function sendPasswordSetupLink(id: number): Promise<void> {
  await httpCommon.post(`/v1/user/${id}/password-setup-link`);
}

export async function fetchRoles(): Promise<AdminRole[]> {
  const response = await httpCommon.get<AdminRole[]>('/v1/user/role');
  return response.data ?? [];
}

export async function fetchUserPrivileges(userId: number): Promise<AdminPrivilege[]> {
  const response = await httpCommon.get<AdminPrivilege[]>(`/v1/user/role/${userId}`);
  return response.data ?? [];
}

/** Nowa rola ma w backendzie wszystkie poziomy `NULL`. */
export async function addUserRole(userId: number, roleId: number): Promise<void> {
  await httpCommon.post('/v1/user/role', null, { params: { userID: userId, roleID: roleId } });
}

export async function removeUserRole(userId: number, roleId: number): Promise<void> {
  await httpCommon.delete('/v1/user/role', { params: { userID: userId, roleID: roleId } });
}

export async function updatePrivilege(privilege: AdminPrivilege): Promise<void> {
  await httpCommon.put('/v1/user/role', privilege);
}

/** „Uprawnienia jak u …”: te same role i poziomy co u wzorca (kolejne wywołania - backend nie ma jednego). */
export async function copyPrivileges(fromUserId: number, toUserId: number): Promise<void> {
  const source = await fetchUserPrivileges(fromUserId);
  for (const privilege of source) {
    await addUserRole(toUserId, privilege.role.id);
  }
  const created = await fetchUserPrivileges(toUserId);
  for (const target of created) {
    const template = source.find(privilege => privilege.role.id === target.role.id);
    if (template) {
      await updatePrivilege({ ...target, read: template.read, write: template.write, delete: template.delete });
    }
  }
}
