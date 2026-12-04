/** Wpis listy administratora (`GET /v1/user`, `UserDto`). Daty jako tekst ISO z backendu. */
export interface AdminUser {
  id: number;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  enabled: boolean;
  notLocked: boolean;
  joinDate: string | null;
  lastLoginDate: string | null;
  avatarUrl: string | null;
  googleLinked: boolean | null;
  passkeyCount: number | null;
  /** Tylko dla kont bez logowania: najnowszy nieużyty link do ustawienia hasła (także wygasły). */
  invitationSentAt: string | null;
  invitationExpiresAt: string | null;
}

/** Dane z okna „Nowy użytkownik” / „Edytuj dane” (hasła nie ma - ustawia je użytkownik z linku). */
export interface AdminUserDraft {
  id?: number;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
}

/** Wynik okna `UserDialog`. */
export interface UserDialogResult {
  draft: AdminUserDraft;
  sendInvitation: boolean;
  /** „Uprawnienia jak u …” (tylko nowe konto). */
  copyFromUserId: number | null;
}

export interface AdminRole {
  id: number;
  name: string;
}

export type PrivilegeType = 'NULL' | 'READ' | 'READ_ALL' | 'WRITE' | 'WRITE_ALL' | 'DELETE' | 'DELETE_ALL';

/** Rola przypisana użytkownikowi (`GET /v1/user/role/{id}`) z poziomami odczytu / zapisu / usuwania. */
export interface AdminPrivilege {
  id: number;
  idUser: number;
  role: AdminRole;
  read: PrivilegeType;
  write: PrivilegeType;
  delete: PrivilegeType;
}

export type UserStatus = 'active' | 'invited' | 'locked' | 'disabled';
