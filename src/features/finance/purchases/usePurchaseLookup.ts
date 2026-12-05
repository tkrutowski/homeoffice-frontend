import { computed } from 'vue';
import { useFirmsStore } from '@/stores/firms';
import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
import { PaymentStatus } from '@/features/finance/payments/types';
import type { Purchase } from '@/features/finance/purchases/types';
import type { Card } from '@/features/finance/cards/types';

/** Nazwy firm (Pinia) i kart (zapytanie) dla list zakupów. */
export function usePurchaseLookup() {
  const firmsStore = useFirmsStore();
  const cardsQuery = useCardsListQuery('ALL');
  const cards = computed(() => cardsQuery.data.value ?? []);

  const firmName = (purchase: Purchase) => firmsStore.getFirm(purchase.idFirm)?.name ?? 'Brak firmy';
  const card = (idCard: number): Card | undefined => cards.value.find(c => c.id === idCard);
  const cardName = (idCard: number) => card(idCard)?.name ?? '';

  return { firmName, card, cardName };
}

/** Zakup, który można spłacić / zamienić na kredyt (nie spłacony i nie wchłonięty przez kredyt). */
export const isPurchaseOpen = (purchase: Purchase) =>
  purchase.paymentStatus === PaymentStatus.TO_PAY || purchase.paymentStatus === PaymentStatus.OVER_DUE;

export const sumPurchases = (purchases: Purchase[]) =>
  purchases.reduce((sum, purchase) => sum + (Number(purchase.amount) || 0), 0);

export const purchasesLabel = (n: number) =>
  n === 1 ? '1 zakup' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} zakupy` : `${n} zakupów`;

/** Tekst do `v-html` (okna potwierdzenia) - nazwy zakupów to dane użytkownika. */
export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
