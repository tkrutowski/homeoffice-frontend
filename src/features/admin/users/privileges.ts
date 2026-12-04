import type { PrivilegeType } from '@/features/admin/users/types';

/** Poziom w jednej kolumnie: 0 = brak, 1 = własne (`READ`), 2 = wszystkie (`READ_ALL`). */
export type PrivilegeLevel = 0 | 1 | 2;
export type PrivilegeColumn = 'read' | 'write' | 'delete';

export const PRIVILEGE_COLUMNS: { key: PrivilegeColumn; label: string }[] = [
  { key: 'read', label: 'Odczyt' },
  { key: 'write', label: 'Zapis' },
  { key: 'delete', label: 'Usuwanie' },
];

export const PRIVILEGE_LEVEL_OPTIONS: { value: PrivilegeLevel; label: string }[] = [
  { value: 0, label: 'Brak' },
  { value: 1, label: 'Własne' },
  { value: 2, label: 'Wszystkie' },
];

const COLUMN_BASE: Record<PrivilegeColumn, string> = { read: 'READ', write: 'WRITE', delete: 'DELETE' };

export function toLevel(value: PrivilegeType | null | undefined): PrivilegeLevel {
  if (!value || value === 'NULL') return 0;
  return value.endsWith('_ALL') ? 2 : 1;
}

export function fromLevel(column: PrivilegeColumn, level: PrivilegeLevel): PrivilegeType {
  if (level === 0) return 'NULL';
  return (level === 2 ? `${COLUMN_BASE[column]}_ALL` : COLUMN_BASE[column]) as PrivilegeType;
}

export interface RoleInfo {
  group: string;
  label: string;
  description: string;
  /** false = sama rola bez poziomów (Administrator). */
  hasLevels: boolean;
}

/** Polskie nazwy ról z bazy (`GET /v1/user/role`) i ich grupy na stronie użytkownika. */
const ROLE_CATALOG: Record<string, RoleInfo> = {
  ROLE_ADMIN: {
    group: 'Administracja',
    label: 'Administrator',
    description: 'pełny dostęp do wszystkiego, w tym do użytkowników i logów',
    hasLevels: false,
  },
  ROLE_FINANCE: { group: 'Finanse', label: 'Ogólne', description: 'karty, banki, firmy', hasLevels: true },
  ROLE_FINANCE_LOAN: { group: 'Finanse', label: 'Kredyty', description: 'kredyty i raty', hasLevels: true },
  ROLE_FINANCE_FEE: { group: 'Finanse', label: 'Opłaty', description: 'opłaty cykliczne', hasLevels: true },
  ROLE_FINANCE_PAYMENT: { group: 'Finanse', label: 'Płatności', description: 'płatności bieżące', hasLevels: true },
  ROLE_FINANCE_PURCHASE: { group: 'Finanse', label: 'Zakupy', description: 'zakupy na kartach', hasLevels: true },
  ROLE_LIBRARY: { group: 'Biblioteka', label: 'Biblioteka', description: 'katalog, półka, cykle', hasLevels: true },
  ROLE_DEVICE: { group: 'Urządzenia', label: 'Urządzenia', description: 'sprzęt w domu', hasLevels: true },
  ROLE_COMPUTER: { group: 'Urządzenia', label: 'Komputery', description: 'zestawy komputerowe', hasLevels: true },
  ROLE_GOAHEAD: { group: 'GoAhead', label: 'Faktury', description: 'GoAhead – faktury i koszty', hasLevels: true },
};

export const ROLE_GROUP_ORDER = ['Administracja', 'Finanse', 'Biblioteka', 'Urządzenia', 'GoAhead', 'Inne'];

/** Rola spoza katalogu (nowa w bazie) trafia do „Inne” z nazwą techniczną. */
export function roleInfo(name: string): RoleInfo {
  return ROLE_CATALOG[name] ?? { group: 'Inne', label: name, description: '', hasLevels: true };
}
