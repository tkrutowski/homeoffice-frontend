import type { AdminUser, UserStatus } from '@/features/admin/users/types';

/** Konta zakłada tylko administrator - kto się jeszcze nie logował, ten jest „zaproszony”. */
export function userStatus(user: AdminUser): UserStatus {
  if (!user.enabled) return 'disabled';
  if (!user.notLocked) return 'locked';
  if (!user.lastLoginDate) return 'invited';
  return 'active';
}

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Aktywne',
  invited: 'Zaproszony',
  locked: 'Zablokowane',
  disabled: 'Wyłączone',
};

export const USER_STATUS_CLASSES: Record<UserStatus, string> = {
  active: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
  invited: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  locked: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  disabled: 'bg-surface-200 text-surface-700 dark:bg-surface-800 dark:text-surface-300',
};

export function fullName(user: Pick<AdminUser, 'firstName' | 'lastName' | 'username'>): string {
  return `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || user.username;
}

export function initials(user: Pick<AdminUser, 'firstName' | 'lastName' | 'username'>): string {
  const value = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`;
  return (value || user.username.slice(0, 2)).toUpperCase();
}

/** Login podpowiadany z imienia i nazwiska: „Jan Nowak” → „jan.nowak” (bez polskich znaków). */
export function suggestUsername(firstName: string, lastName: string): string {
  return [firstName, lastName]
    .map(part =>
      part
        .trim()
        .toLowerCase()
        .replace(/ł/g, 'l')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '')
    )
    .filter(Boolean)
    .join('.');
}

/** Porównanie loginu / e-maila przy wykrywaniu duplikatów (backend też odrzuca duplikat). */
export const sameKey = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
