import { computed } from 'vue';
import { useRoute, type RouteLocationRaw } from 'vue-router';
import { useAuthorizationStore } from '@/stores/authorization';

/**
 * Sekcje Finansów - wspólne dla paska w przeglądarce (`TheMenuFinance`), dolnej nawigacji (`FinanceBottomNav`)
 * i arkusza „Więcej” (`FinanceMoreSheet`).
 */
export type FinanceSection =
  | 'dashboard'
  | 'payments'
  | 'purchases'
  | 'transactions'
  | 'loans'
  | 'fees'
  | 'cards'
  | 'banks'
  | 'firms'
  | 'proposals';

type AuthStore = ReturnType<typeof useAuthorizationStore>;

export interface FinanceSectionLink {
  section: FinanceSection;
  label: string;
  icon: string;
  to: RouteLocationRaw;
  /** Uprawnienie do sekcji - bez niego link jest ukryty. */
  can: (auth: AuthStore) => boolean;
}

/** Kolejność jak w dolnej nawigacji na telefonie: cztery główne, potem to, co tam jest w „Więcej”. */
export const FINANCE_SECTION_LINKS: FinanceSectionLink[] = [
  {
    section: 'dashboard',
    label: 'Tablica',
    icon: 'pi-th-large',
    to: { name: 'FinanceHome' },
    can: a => a.hasAccessFinance,
  },
  {
    section: 'payments',
    label: 'Płatności',
    icon: 'pi-calendar',
    to: { name: 'Payments' },
    can: a => a.hasAccessFinancePayment,
  },
  {
    section: 'purchases',
    label: 'Zakupy',
    icon: 'pi-shopping-cart',
    to: { name: 'PurchasesCurrent' },
    can: a => a.hasAccessFinancePurchase,
  },
  {
    section: 'transactions',
    label: 'Transakcje',
    icon: 'pi-arrow-right-arrow-left',
    to: { name: 'Transactions' },
    can: a => a.hasAccessFinancePurchase,
  },
  {
    section: 'loans',
    label: 'Kredyty',
    icon: 'pi-building-columns',
    to: { name: 'Loans' },
    can: a => a.hasAccessFinanceLoan,
  },
  { section: 'fees', label: 'Opłaty', icon: 'pi-receipt', to: { name: 'Fees' }, can: a => a.hasAccessFinanceFee },
  // Karty, banki i firmy należą do roli ROLE_FINANCE („Ogólne”: karty, banki, firmy - patrz `privileges.ts`).
  { section: 'cards', label: 'Karty', icon: 'pi-credit-card', to: { name: 'Cards' }, can: a => a.hasAccessFinance },
  { section: 'banks', label: 'Banki', icon: 'pi-building', to: { name: 'Banks' }, can: a => a.hasAccessFinance },
  { section: 'firms', label: 'Firmy', icon: 'pi-briefcase', to: { name: 'Firms' }, can: a => a.hasAccessFinance },
];

/** Cztery sekcje w dolnej nawigacji na telefonie; reszta w arkuszu „Więcej”. */
export const FINANCE_MAIN_SECTIONS: FinanceSection[] = ['dashboard', 'payments', 'purchases', 'transactions'];

/** Linki sekcji, do których zalogowany ma uprawnienia. */
export function useFinanceSectionLinks() {
  const authorizationStore = useAuthorizationStore();
  return computed(() => FINANCE_SECTION_LINKS.filter(link => link.can(authorizationStore)));
}

export function useFinanceSection() {
  const route = useRoute();
  return computed<FinanceSection | null>(() => {
    const path = route.path;
    if (path === '/home') return 'dashboard';
    if (path.startsWith('/finance/payment')) return 'payments';
    // Transakcje leżą pod `/finance/purchase/transactions` - muszą być sprawdzone przed zakupami.
    if (path.startsWith('/finance/purchase/transactions')) return 'transactions';
    if (path.startsWith('/finance/purchase') || path.startsWith('/finances/purchase')) return 'purchases';
    // `/finance/loan-proposal` też zaczyna się od `/finance/loan` - musi być sprawdzone wcześniej.
    if (path.startsWith('/finance/loan-proposal')) return 'proposals';
    if (path.startsWith('/finance/loan')) return 'loans';
    if (path.startsWith('/finance/fee') || path.startsWith('/finances/fee')) return 'fees';
    if (path.startsWith('/finance/card')) return 'cards';
    if (path.startsWith('/finance/bank') || path.startsWith('/finances/bank')) return 'banks';
    if (path.startsWith('/finance/firm') || path.startsWith('/finances/firm')) return 'firms';
    return null;
  });
}
