import { CardType, type Card } from '@/features/finance/cards/types';

/** Opis rozliczenia karty, np. „Kredytowa · rozliczenie 25. · spłata 15.” albo „Odroczona płatność · 30 dni”. */
export function cardTypeDescription(card: Pick<Card, 'cardType' | 'closingDay' | 'repaymentDay' | 'paymentTermDays'>) {
  if (card.cardType === CardType.DEFERRED_PAYMENT)
    return `Odroczona płatność${card.paymentTermDays ? ` · ${card.paymentTermDays} dni` : ''}`;
  return [
    'Kredytowa',
    card.closingDay ? `rozliczenie ${card.closingDay}.` : '',
    card.repaymentDay ? `spłata ${card.repaymentDay}.` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Ważność karty: wygasła / wygasa w ciągu 3 miesięcy / brak ostrzeżenia. */
export function cardExpiry(
  expirationDate: Date | null,
  today: Date = new Date()
): { label: string; expired: boolean } | null {
  if (!expirationDate) return null;
  const months =
    (expirationDate.getFullYear() - today.getFullYear()) * 12 + (expirationDate.getMonth() - today.getMonth());
  if (expirationDate.getTime() < today.getTime()) return { label: 'Wygasła', expired: true };
  if (months <= 3)
    return { label: months <= 0 ? 'Wygasa w tym miesiącu' : `Wygasa za ${months} mies.`, expired: false };
  return null;
}

export const expiryLabel = (d: Date | null) =>
  d ? `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(-2)}` : '';

/** Ostatnie 4 cyfry numeru karty (lista pokazuje tylko końcówkę). */
export const cardLast4 = (cardNumber: string) => cardNumber.replace(/\D/g, '').slice(-4);

/** Dzień miesiąca przycięty do długości miesiąca (np. 31 w lutym → 28/29). */
function dayInMonth(year: number, month: number, day: number) {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, last));
}

/**
 * Przykład terminu spłaty dla zakupu `purchaseDate` - orientacyjnie, jak backend: tylko dzień miesiąca (bez weekendów).
 * Kredytowa: cykl kończy się w dniu `closingDay` (zakup po tym dniu wpada do następnego cyklu), spłata w pierwszym
 * `repaymentDay` po końcu cyklu. Odroczona: data zakupu + `paymentTermDays` dni.
 */
export function cardCycleExample(
  card: Pick<Card, 'cardType' | 'closingDay' | 'repaymentDay' | 'paymentTermDays'>,
  purchaseDate: Date = new Date()
): { deadline: Date; cycleStart: Date | null; cycleEnd: Date | null } | null {
  const d = new Date(purchaseDate.getFullYear(), purchaseDate.getMonth(), purchaseDate.getDate());
  if (card.cardType === CardType.DEFERRED_PAYMENT) {
    if (!card.paymentTermDays) return null;
    return {
      deadline: new Date(d.getFullYear(), d.getMonth(), d.getDate() + card.paymentTermDays),
      cycleStart: null,
      cycleEnd: null,
    };
  }
  const c = card.closingDay;
  const r = card.repaymentDay;
  if (!c || !r) return null;
  let cycleEnd = dayInMonth(d.getFullYear(), d.getMonth(), c);
  if (d > cycleEnd) cycleEnd = dayInMonth(d.getFullYear(), d.getMonth() + 1, c);
  const prevEnd = dayInMonth(cycleEnd.getFullYear(), cycleEnd.getMonth() - 1, c);
  const cycleStart = new Date(prevEnd.getFullYear(), prevEnd.getMonth(), prevEnd.getDate() + 1);
  let deadline = dayInMonth(cycleEnd.getFullYear(), cycleEnd.getMonth(), r);
  if (deadline <= cycleEnd) deadline = dayInMonth(cycleEnd.getFullYear(), cycleEnd.getMonth() + 1, r);
  return { deadline, cycleStart, cycleEnd };
}
