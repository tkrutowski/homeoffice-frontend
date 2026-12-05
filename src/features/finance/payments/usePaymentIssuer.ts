import { useBanksListQuery } from '@/features/finance/banks/queries/useBanksQueries';
import { useFirmsStore } from '@/stores/firms';
import type { Payment } from '@/features/finance/payments/types';
import type { RouteLocationRaw } from 'vue-router';

/**
 * Nazwa wystawcy płatności: `idIssuer` = id banku (LOAN) albo firmy (FEE) - szukamy po typie, bo id mogą się
 * powtarzać. Firmy z Pinia (`getTypesForFinance` ładuje je przy wejściu do modułu), banki z zapytania.
 */
export function usePaymentIssuer() {
  const banksQuery = useBanksListQuery();
  const firmsStore = useFirmsStore();

  function issuerName(payment: Payment): string {
    const { idIssuer, paymentType } = payment;
    if (idIssuer == null) return '';
    if (paymentType === 'LOAN') return banksQuery.data.value?.find(bank => bank.id === idIssuer)?.name ?? '';
    return firmsStore.getFirm(idIssuer)?.name ?? '';
  }

  return { issuerName };
}

/** Strona płatności (harmonogram rat kredytu / opłaty). */
export const paymentDetailsRoute = (payment: Payment): RouteLocationRaw => ({
  name: payment.paymentType === 'LOAN' ? 'PaymentLoan' : 'PaymentFee',
  params: { id: payment.id },
});
