import { PaymentStatus, type Payment } from '@/features/finance/payments/types';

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

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const isValidDate = (date: Date | null) => date instanceof Date && !Number.isNaN(date.getTime());

/**
 * Podsumowanie płatności (kredyty + opłaty) jednego użytkownika na kartę Finansów na stronie głównej.
 * Dane z `GET /v1/finance/payment?status=ALL&date=<rok>` - wpis mapy dla zalogowanego użytkownika.
 * Tylko bieżący miesiąc: karta mówi, co trzeba zapłacić teraz; zaległości z wcześniejszych miesięcy (np. dobrowolne
 * wpłaty IKE / IKZE bez odnotowanej daty) pokazuje pełny widok Płatności.
 */
export function summarizeMonthPayments(payments: Payment[], today: Date = new Date()): FinanceMonthSummary {
  const todayStart = startOfDay(today);
  const month = today.getMonth();
  const year = today.getFullYear();

  let total = 0;
  let paid = 0;
  let toPay = 0;
  const unpaid: UpcomingPayment[] = [];

  for (const payment of payments) {
    // Zamknięta płatność (np. opłata wykupiona przed czasem) zostawia raty bez daty płatności ze statusem TO_PAY -
    // to nie są zaległości: liczą się tylko jej opłacone raty.
    const closed = payment.paymentStatus === PaymentStatus.PAID;
    payment.installments.forEach((installment, index) => {
      const deadline = installment.paymentDeadline;
      if (!deadline) return;
      // Jak w `UserPayments`: o opłaceniu raty decyduje data płatności.
      const isPaid = isValidDate(installment.paymentDate);
      if (closed && !isPaid) return;
      if (deadline.getFullYear() !== year || deadline.getMonth() !== month) return;

      total++;
      if (isPaid) {
        paid++;
        return;
      }
      toPay += Number(installment.installmentAmountToPay) || 0;
      unpaid.push({
        key: `${payment.paymentType}-${payment.id}-${index}`,
        name: payment.name,
        deadline,
        amount: Number(installment.installmentAmountToPay) || 0,
        overdue: startOfDay(deadline) < todayStart,
      });
    });
  }

  unpaid.sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.deadline.getTime() - b.deadline.getTime());

  return {
    total,
    paid,
    toPay,
    overdueCount: unpaid.filter(item => item.overdue).length,
    upcoming: unpaid.slice(0, 3),
  };
}
