import { computed } from 'vue';
import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
import { useLoansPageQuery } from '@/features/finance/loans/queries/useLoansQueries';
import { PaymentStatus } from '@/features/finance/payments/types';
import type { Card } from '@/features/finance/cards/types';
import type { Loan } from '@/features/finance/loans/types';

export interface BankUsage {
  /** Tylko aktywne karty. */
  cards: Card[];
  /** Tylko niespłacone kredyty. */
  loans: Loan[];
  /** Nieaktywne karty + spłacone kredyty - nie są pokazywane, ale blokują usunięcie banku. */
  hiddenCount: number;
}

/**
 * W czym bank jest używany: aktywne karty (`cards.list('ALL')` - ten sam klucz co Zakupy / Karty) i niespłacone
 * kredyty (jedna strona 500 pozycji, wszystkie statusy - filtr w przeglądarce). Nieaktywne karty i spłacone kredyty
 * liczą się tylko do `hiddenCount` / `isUsed` (backend nie pozwoli usunąć banku, który ma jakąkolwiek kartę albo
 * kredyt - 423). Opłaty są przypisane do firm, nie do banków.
 */
export function useBankUsage() {
  const cardsQuery = useCardsListQuery('ALL');
  const loansQuery = useLoansPageQuery({ page: 0, size: 500, sort: 'id', direction: 'DESC' });

  const usage = computed(() => {
    const map = new Map<number, BankUsage>();
    const entry = (idBank: number) => {
      let e = map.get(idBank);
      if (!e) {
        e = { cards: [], loans: [], hiddenCount: 0 };
        map.set(idBank, e);
      }
      return e;
    };
    for (const card of cardsQuery.data.value ?? []) {
      const e = entry(card.idBank);
      if (card.activeStatus === 'ACTIVE') e.cards.push(card);
      else e.hiddenCount++;
    }
    for (const loan of loansQuery.data.value?.content ?? []) {
      if (!loan.bank) continue;
      const e = entry(loan.bank.id);
      if (loan.loanStatus === PaymentStatus.PAID) e.hiddenCount++;
      else e.loans.push(loan);
    }
    map.forEach(e => {
      e.cards.sort((a, b) => a.name.localeCompare(b.name, 'pl'));
      e.loans.sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    });
    return map;
  });

  const loading = computed(() => cardsQuery.isPending.value || loansQuery.isPending.value);
  const usageOf = (idBank: number): BankUsage => usage.value.get(idBank) ?? { cards: [], loans: [], hiddenCount: 0 };
  /** Ma aktywne karty albo niespłacone kredyty (to pokazujemy). */
  const isActive = (idBank: number) => {
    const u = usageOf(idBank);
    return u.cards.length > 0 || u.loans.length > 0;
  };
  /** Ma jakąkolwiek kartę albo kredyt - usunięcie zablokowane. */
  const isUsed = (idBank: number) => isActive(idBank) || usageOf(idBank).hiddenCount > 0;

  return { usageOf, isActive, isUsed, loading };
}
