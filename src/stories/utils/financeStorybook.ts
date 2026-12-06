import {
  mockBank,
  mockCard,
  mockFee,
  mockLoan,
  mockPayment,
  mockPurchase,
  mockCategories,
  mockFirms,
  mockTransactionLabels,
  mockTransactions,
  mockYearPayments,
} from '@/features/finance/_shared/storybook/fixtures';
import { queryClient } from '@/config/queryClient';
import {
  financeKeys,
  type LoanPageParams,
  type FeePageParams,
  type PurchasePageParams,
} from '@/features/finance/_shared/queryKeys';
import { PaymentStatus } from '@/features/finance/payments/types';
import { useAuthorizationStore } from '@/stores/authorization';
import { useFirmsStore } from '@/stores/firms';
import { useUsersStore } from '@/stores/users';

const defaultLoanPageParams: LoanPageParams = { page: 0, size: 20, sort: 'date', direction: 'DESC' };
const defaultFeePageParams: FeePageParams = { page: 0, size: 20, sort: 'date', direction: 'DESC' };
const defaultPurchasePageParams: PurchasePageParams = { page: 0, size: 20, sort: 'id', direction: 'DESC' };

const mockToken =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  'eyJhdXRob3JpdGllcyI6WyJST0xFX0ZJTkFOQ0UiLCJST0xFX0FETUlOIl0sImV4cCI6NDA3MDkwODgwMH0.' +
  'signature';

export function setupFinanceStorybookStores() {
  const authStore = useAuthorizationStore();
  authStore.accessToken = mockToken;
  authStore.isAuthenticated = true;
  authStore.username = 'storybook';

  queryClient.setQueryData(financeKeys.banks.list(), [mockBank]);
  queryClient.setQueryData(financeKeys.cards.list('ALL'), [mockCard]);
  queryClient.setQueryData(financeKeys.loans.page(defaultLoanPageParams), {
    content: [mockLoan],
    totalElements: 1,
    number: 0,
  });
  queryClient.setQueryData(financeKeys.fees.page(defaultFeePageParams), {
    content: [mockFee],
    totalElements: 1,
    number: 0,
    totalPages: 1,
  });

  queryClient.setQueryData(
    financeKeys.payments.byStatusYear(PaymentStatus.ALL, new Date().getFullYear()),
    new Map([['1', [mockPayment, ...mockYearPayments(new Date().getFullYear())]]])
  );

  queryClient.setQueryData(financeKeys.purchases.page(defaultPurchasePageParams), {
    content: [mockPurchase],
    totalElements: 1,
    number: 0,
    totalPages: 1,
  });
  queryClient.setQueryData(financeKeys.purchases.detail(mockPurchase.id), mockPurchase);
  queryClient.setQueryData(
    financeKeys.purchases.current(mockPurchase.idUser),
    new Map<string, Array<typeof mockPurchase>>([['2026-08-10', [mockPurchase]]])
  );
  queryClient.setQueryData(financeKeys.purchases.sumToPay(), mockPurchase.amount);

  queryClient.setQueryData(financeKeys.transactions.categories(), mockCategories);
  queryClient.setQueryData(financeKeys.transactions.labels(), mockTransactionLabels);
  queryClient.setQueryData(financeKeys.transactions.between('2026-07-01', '2026-07-31'), mockTransactions);

  const usersStore = useUsersStore();
  usersStore.userNames = [
    { id: 1, firstName: 'Tomek', lastName: 'Storybook' },
    { id: 2, firstName: 'Ania', lastName: 'Storybook' },
  ];
  usersStore.loggedUserName = { id: 1, firstName: 'Tomek', lastName: 'Storybook', username: 'storybook' };

  const firmsStore = useFirmsStore();
  firmsStore.firms = [...mockFirms];
  firmsStore.getFirm = (id: number) => firmsStore.firms.find(f => f.id === id) ?? null;
  firmsStore.getFirmsFromDb = async () => undefined;
}
