import type { AdminPrivilege, AdminRole, AdminUser } from '@/features/admin/users/types';
import type { LogRow } from '@/features/admin/logs/types';

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const baseUser: AdminUser = {
  id: 0,
  firstName: '',
  lastName: '',
  username: '',
  email: '',
  enabled: true,
  notLocked: true,
  joinDate: '2024-03-12T10:00:00',
  lastLoginDate: null,
  avatarUrl: null,
  googleLinked: false,
  passkeyCount: 0,
  invitationSentAt: null,
  invitationExpiresAt: null,
};

export const mockAdminUsers: AdminUser[] = [
  {
    ...baseUser,
    id: 1,
    firstName: 'Tomek',
    lastName: 'Kowalski',
    username: 'tomek',
    email: 'tomek@example.com',
    lastLoginDate: daysAgo(0),
    googleLinked: true,
    passkeyCount: 2,
  },
  {
    ...baseUser,
    id: 2,
    firstName: 'Anna',
    lastName: 'Kowalska',
    username: 'anna',
    email: 'anna@example.com',
    lastLoginDate: daysAgo(1),
    googleLinked: true,
    passkeyCount: 1,
  },
  {
    ...baseUser,
    id: 3,
    firstName: 'Jan',
    lastName: 'Nowak',
    username: 'jan.nowak',
    email: 'jan@example.com',
    invitationSentAt: daysAgo(1),
    invitationExpiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
  },
  {
    ...baseUser,
    id: 4,
    firstName: 'Marek',
    lastName: 'Wiśniewski',
    username: 'marek',
    email: 'marek@example.com',
    enabled: false,
    lastLoginDate: daysAgo(170),
  },
];

export const mockRoles: AdminRole[] = [
  'ROLE_ADMIN',
  'ROLE_GOAHEAD',
  'ROLE_LIBRARY',
  'ROLE_FINANCE',
  'ROLE_FINANCE_FEE',
  'ROLE_FINANCE_LOAN',
  'ROLE_FINANCE_PAYMENT',
  'ROLE_FINANCE_PURCHASE',
  'ROLE_DEVICE',
  'ROLE_COMPUTER',
].map((name, index) => ({ id: index + 1, name }));

const role = (name: string) => mockRoles.find(item => item.name === name)!;

/** Uprawnienia Anny (id 2): część ról z różnymi poziomami, Komputery i GoAhead wyłączone. */
export const mockPrivileges: AdminPrivilege[] = [
  { id: 11, idUser: 2, role: role('ROLE_FINANCE'), read: 'READ', write: 'WRITE', delete: 'DELETE' },
  { id: 12, idUser: 2, role: role('ROLE_FINANCE_LOAN'), read: 'READ', write: 'WRITE', delete: 'DELETE' },
  { id: 13, idUser: 2, role: role('ROLE_FINANCE_PAYMENT'), read: 'READ_ALL', write: 'WRITE', delete: 'DELETE' },
  { id: 14, idUser: 2, role: role('ROLE_FINANCE_PURCHASE'), read: 'READ', write: 'WRITE', delete: 'NULL' },
  { id: 15, idUser: 2, role: role('ROLE_LIBRARY'), read: 'READ', write: 'WRITE', delete: 'DELETE' },
  { id: 16, idUser: 2, role: role('ROLE_DEVICE'), read: 'READ_ALL', write: 'WRITE_ALL', delete: 'DELETE' },
];

const at = (seconds: number) => new Date(Date.UTC(2026, 11, 4, 20, 14, 0) + seconds * 1000);

export const mockLogRows: LogRow[] = [
  {
    id: 1,
    timestamp: at(3),
    level: 'ERROR',
    thread: 'http-nio-8080-exec-7',
    logger: 'net.focik.homeoffice.finance.domain.payment.PaymentService',
    message:
      'Nie udało się wysłać przypomnienia o płatności\njava.net.SocketTimeoutException: Connect timed out\n    at java.base/java.net.Socket.connect(Socket.java:751)\n    … 9 more',
    instance: 'ec2',
  },
  {
    id: 2,
    timestamp: at(-5),
    level: 'INFO',
    thread: 'scheduling-1',
    logger: 'net.focik.homeoffice.finance.domain.loanproposal.LoanProposalScheduler',
    message: 'Sprawdzono skrzynkę: 2 nowe propozycje z e-maila',
    instance: 'ec2',
  },
  {
    id: 3,
    timestamp: at(-21),
    level: 'WARN',
    thread: 'scheduling-2',
    logger: 'net.focik.homeoffice.library.domain.BookScraperService',
    message: 'lubimyczytac.pl odpowiada wolno (4 210 ms) – ponawiam za 2 s',
    instance: 'ec2',
  },
  {
    id: 4,
    timestamp: at(-110),
    level: 'DEBUG',
    thread: 'http-nio-8080-exec-2',
    logger: 'org.springframework.web.servlet.DispatcherServlet',
    message: 'Completed 200 OK',
    instance: 'ec2',
  },
];
