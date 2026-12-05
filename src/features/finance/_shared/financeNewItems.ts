import type { RouteLocationRaw } from 'vue-router';
import type { useAuthorizationStore } from '@/stores/authorization';

type AuthStore = ReturnType<typeof useAuthorizationStore>;

export interface FinanceNewItem {
  label: string;
  icon: string;
  to: RouteLocationRaw;
  can: (auth: AuthStore) => boolean;
}

/** Pozycje „Dodaj” - menu przy pasku sekcji (od md) i arkusz „Więcej” (telefon). Najczęstsza na początku. */
export const FINANCE_NEW_ITEMS: FinanceNewItem[] = [
  {
    label: 'Zakup',
    icon: 'pi-shopping-cart',
    to: { name: 'Purchase', params: { isEdit: 'false', purchaseId: 0 } },
    can: a => a.hasAccessFinancePurchase,
  },
  {
    label: 'Opłata',
    icon: 'pi-receipt',
    to: { name: 'Fee', params: { isEdit: 'false', feeId: 0 } },
    can: a => a.hasAccessFinanceFee,
  },
  {
    label: 'Kredyt',
    icon: 'pi-building-columns',
    to: { name: 'Loan', params: { isEdit: 'false', loanId: 0 } },
    can: a => a.hasAccessFinanceLoan,
  },
  {
    label: 'Karta',
    icon: 'pi-credit-card',
    to: { name: 'Card', params: { isEdit: 'false', cardId: 0 } },
    can: a => a.hasAccessFinance,
  },
  {
    label: 'Bank',
    icon: 'pi-building',
    to: { name: 'Bank', params: { isEdit: 'false', bankId: 0 } },
    can: a => a.hasAccessFinance,
  },
  {
    label: 'Firma',
    icon: 'pi-briefcase',
    to: { name: 'Firm', params: { isEdit: 'false', firmId: 0 } },
    can: a => a.hasAccessFinance,
  },
];
