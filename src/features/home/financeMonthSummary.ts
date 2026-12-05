import type { Payment } from '@/features/finance/payments/types';
import { collectMonthInstallments, summarizeMonthInstallments } from '@/features/finance/payments/monthPayments';

export interface UpcomingPayment {
  key: string;
  name: string;
  deadline: Date;
  amount: number;
  overdue: boolean;
}

export interface FinanceMonthSummary {
  /** Raty i opłaty z terminem w bieżącym miesiącu. */
  total: number;
  paid: number;
  /** Suma nieopłaconych pozycji bieżącego miesiąca. */
  toPay: number;
  /** Nieopłacone po terminie w bieżącym miesiącu (wcześniejsze miesiące są w widoku Płatności). */
  overdueCount: number;
  /** Najpierw zaległe, potem najbliższe nieopłacone (rosnąco po terminie). */
  upcoming: UpcomingPayment[];
}

/**
 * Podsumowanie płatności (kredyty + opłaty) jednego użytkownika na kartę Finansów na stronie głównej.
 * Dane z `GET /v1/finance/payment?status=ALL&date=<rok>` - wpis mapy dla zalogowanego użytkownika.
 * Tylko bieżący miesiąc: karta mówi, co trzeba zapłacić teraz; zaległości z wcześniejszych miesięcy (np. dobrowolne
 * wpłaty IKE / IKZE bez odnotowanej daty) pokazuje pełny widok Płatności. Reguły raty - `collectMonthInstallments`.
 */
export function summarizeMonthPayments(payments: Payment[], today: Date = new Date()): FinanceMonthSummary {
  const items = collectMonthInstallments(payments, today.getFullYear(), today.getMonth(), today);
  const summary = summarizeMonthInstallments(items);

  const upcoming = items
    .filter(item => item.state !== 'paid')
    .sort(
      (a, b) =>
        Number(b.state === 'overdue') - Number(a.state === 'overdue') || a.deadline.getTime() - b.deadline.getTime()
    )
    .slice(0, 3)
    .map(item => ({
      key: item.key,
      name: item.payment.name,
      deadline: item.deadline,
      amount: item.amount,
      overdue: item.state === 'overdue',
    }));

  return {
    total: summary.total,
    paid: summary.paidCount,
    toPay: summary.toPayAmount,
    overdueCount: summary.overdueCount,
    upcoming,
  };
}
