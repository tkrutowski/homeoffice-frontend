import { PaymentStatus, type Installment, type Payment } from '@/features/finance/payments/types';

/** Stan raty w miesiącu: po terminie (niezapłacona), do zapłaty, opłacona. */
export type MonthInstallmentState = 'overdue' | 'pending' | 'paid';

export interface MonthInstallment {
  key: string;
  payment: Payment;
  installment: Installment;
  deadline: Date;
  /** Data zapłaty - tylko dla opłaconych. */
  paymentDate: Date | null;
  /** Kwota zapłacona (opłacone) albo do zapłaty (pozostałe). */
  amount: number;
  state: MonthInstallmentState;
  /** Dni do terminu (ujemne = po terminie); dla opłaconych 0. */
  daysToDeadline: number;
}

export interface MonthInstallmentGroup {
  state: MonthInstallmentState;
  label: string;
  items: MonthInstallment[];
}

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const isValidDate = (date: Date | null): date is Date => date instanceof Date && !Number.isNaN(date.getTime());
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Raty kredytów i opłat z terminem w danym miesiącu (dane z `GET /v1/finance/payment` - płatności jednej osoby).
 * Jak w widoku Płatności: o opłaceniu raty decyduje data płatności. Zamknięta płatność (np. opłata wykupiona przed
 * czasem, `paymentStatus` PAID) zostawia raty bez daty płatności ze statusem TO_PAY - to nie są zaległości, więc
 * liczą się tylko jej opłacone raty.
 */
export function collectMonthInstallments(
  payments: Payment[],
  year: number,
  month: number,
  today: Date = new Date()
): MonthInstallment[] {
  const todayStart = startOfDay(today);
  const result: MonthInstallment[] = [];

  for (const payment of payments) {
    const closed = payment.paymentStatus === PaymentStatus.PAID;
    payment.installments.forEach((installment, index) => {
      const deadline = installment.paymentDeadline;
      if (!isValidDate(deadline)) return;
      if (deadline.getFullYear() !== year || deadline.getMonth() !== month) return;
      const paid = isValidDate(installment.paymentDate);
      if (closed && !paid) return;

      const daysToDeadline = Math.round((startOfDay(deadline).getTime() - todayStart.getTime()) / DAY_MS);
      result.push({
        key: `${payment.paymentType}-${payment.id}-${index}`,
        payment,
        installment,
        deadline,
        paymentDate: paid ? installment.paymentDate : null,
        amount: Number(paid ? installment.installmentAmountPaid : installment.installmentAmountToPay) || 0,
        state: paid ? 'paid' : daysToDeadline < 0 ? 'overdue' : 'pending',
        daysToDeadline: paid ? 0 : daysToDeadline,
      });
    });
  }
  return result;
}

/** Rosnąco wg dnia płatności, przy tym samym dniu wg nazwy. */
export function compareByPaymentDay(a: MonthInstallment, b: MonthInstallment): number {
  return (
    a.payment.paymentDay - b.payment.paymentDay ||
    a.deadline.getTime() - b.deadline.getTime() ||
    a.payment.name.localeCompare(b.payment.name, 'pl')
  );
}

const GROUPS: { state: MonthInstallmentState; label: string }[] = [
  { state: 'overdue', label: 'Po terminie' },
  { state: 'pending', label: 'Do zapłaty' },
  { state: 'paid', label: 'Opłacone' },
];

/** Grupy „Po terminie” / „Do zapłaty” / „Opłacone” (puste pominięte), w grupie rosnąco wg dnia płatności. */
export function groupMonthInstallments(items: MonthInstallment[]): MonthInstallmentGroup[] {
  return GROUPS.map(group => ({
    ...group,
    items: items.filter(item => item.state === group.state).sort(compareByPaymentDay),
  })).filter(group => group.items.length > 0);
}

export interface MonthInstallmentsSummary {
  total: number;
  paidCount: number;
  paidAmount: number;
  toPayCount: number;
  toPayAmount: number;
  overdueCount: number;
  overdueAmount: number;
  /** Najbliższa niezapłacona rata w terminie. */
  next: MonthInstallment | null;
}

export function summarizeMonthInstallments(items: MonthInstallment[]): MonthInstallmentsSummary {
  const sum = (list: MonthInstallment[]) => list.reduce((s, item) => s + item.amount, 0);
  const paid = items.filter(item => item.state === 'paid');
  const unpaid = items.filter(item => item.state !== 'paid');
  const overdue = items.filter(item => item.state === 'overdue');
  const pending = items
    .filter(item => item.state === 'pending')
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime());
  return {
    total: items.length,
    paidCount: paid.length,
    paidAmount: sum(paid),
    toPayCount: unpaid.length,
    toPayAmount: sum(unpaid),
    overdueCount: overdue.length,
    overdueAmount: sum(overdue),
    next: pending[0] ?? null,
  };
}
