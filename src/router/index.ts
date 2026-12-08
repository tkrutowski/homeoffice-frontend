import { createRouter, createWebHistory, type RouteLocationNormalized, type RouteRecordRaw } from 'vue-router';

declare module 'vue-router' {
  interface RouteMeta {
    /** Na telefonie (< md) moduł ma własny górny pasek i dolną nawigację - globalny `TheHeader` jest ukryty. */
    mobileModuleBar?: boolean;
    /**
     * Podstrona na telefonie (formularz, strona cyklu): bez górnego paska modułu i dolnej nawigacji - widok ma
     * własny nagłówek „←” (działa razem z `mobileModuleBar`).
     */
    mobileFormPage?: boolean;
    /**
     * Strona HomeOffice (strona główna, konto, administracja): na telefonie `AppMobileTopBar` zamiast `TheHeader`,
     * bez dolnej nawigacji. Z `mobileTitle` pasek pokazuje „←” i tytuł zamiast logo.
     */
    mobileAppBar?: boolean;
    mobileTitle?: string;
    /** Strona w układzie `AuthLayout` (logowanie, reset hasła, 503): bez `TheHeader`. */
    authPage?: boolean;
  }
}
import HomeView from '@/features/home/HomeView.vue';
import LoginView from '@/features/auth/LoginView.vue';
import { readRedirect } from '@/features/auth/authRedirect';
import ForgotPasswordView from '@/features/auth/ForgotPasswordView.vue';
import ResetPasswordView from '@/features/auth/ResetPasswordView.vue';
import Error503View from '@/views/Error503View.vue';
import Error403View from '@/views/Error403View.vue';
import RefreshComponent from '@/components/RefreshComponent.vue';
import { useAuthorizationStore } from '@/stores/authorization';

//FINANCE
import FinanceHomeView from '@/features/finance/home/FinanceHomeView.vue';
import LoanView from '@/features/finance/loans/LoanView.vue';
import LoansView from '@/features/finance/loans/LoansView.vue';
import LoanProposalsView from '@/features/finance/loanProposals/LoanProposalsView.vue';
import FeesView from '@/features/finance/fees/FeesView.vue';
import FeeView from '@/features/finance/fees/FeeView.vue';
import PaymentsView from '@/features/finance/payments/PaymentsView.vue';
import PaymentScheduleView from '@/features/finance/payments/PaymentScheduleView.vue';
import PurchasesCurrentView from '@/features/finance/purchases/PurchasesCurrentView.vue';
import TransactionsView from '@/features/finance/transactions/TransactionsView.vue';
import TransactionsDashboardView from '@/features/finance/transactions/TransactionsDashboardView.vue';
import CsvImportView from '@/features/finance/transactions/import/CsvImportView.vue';
import PurchasesView from '@/features/finance/purchases/PurchasesView.vue';
import PurchaseView from '@/features/finance/purchases/PurchaseView.vue';
import CardsView from '@/features/finance/cards/CardsView.vue';
import CardView from '@/features/finance/cards/CardView.vue';
import BanksView from '@/features/finance/banks/BanksView.vue';
import BankView from '@/features/finance/banks/BankView.vue';

//LIBRARY
import LibraryHomeView from '@/features/library/home/LibraryHomeView.vue';
import BooksView from '@/features/library/catalog/BooksView.vue';
import BookView from '@/features/library/catalog/BookView.vue';
import BookstoresView from '@/features/library/bookstores/BookstoresView.vue';
import BookstoreDetailView from '@/features/library/bookstores/BookstoreDetailView.vue';
import AuthorsView from '@/features/library/authors/AuthorsView.vue';
import ShelfView from '@/features/library/shelf/ShelfView.vue';
import SeriesView from '@/features/library/series/SeriesView.vue';
import StatisticsView from '@/features/library/shelf/StatisticsView.vue';

//ADMIN
import UsersView from '@/features/admin/users/UsersView.vue';

//DEVICE
import DevicesHomeView from '@/features/device/home/DeviceHomeView.vue';
import DevicesView from '@/features/device/devices/DevicesView.vue';
import DeviceView from '@/features/device/devices/DeviceView.vue';
import ComputersView from '@/features/device/computers/ComputersView.vue';

//SHARE
import FirmsView from '@/views/share/FirmsView.vue';
import FirmView from '@/views/share/FirmView.vue';

//ACCOUNT
import AccountSettingsView from '@/features/account/AccountSettingsView.vue';

/**
 * Dawne ścieżki Finansów (`/home`, `/finances/...`, `/finance/loan/all`, …) - zakładki, linki z e-maili.
 * Przekierowanie na trasę po nazwie z tymi samymi parametrami i query.
 */
const LEGACY_FINANCE_ROUTES: [string, string][] = [
  ['/home', 'FinanceHome'],
  ['/finance/loan/all', 'Loans'],
  ['/finance/loan/:isEdit/:loanId', 'Loan'],
  ['/finance/loan/from-purchases/:purchaseIds', 'LoanFromPurchases'],
  ['/finance/loan-proposal/all', 'LoanProposals'],
  ['/finance/loan-proposal/review/:proposalId', 'LoanProposalReview'],
  ['/finance/loan-proposal/review-purchase/:proposalId', 'PurchaseProposalReview'],
  ['/finance/fee/all', 'Fees'],
  ['/finances/fee/:isEdit/:feeId', 'Fee'],
  ['/finance/bank/all', 'Banks'],
  ['/finances/bank/:isEdit/:bankId', 'Bank'],
  ['/finance/payment', 'Payments'],
  ['/finance/payment/fee/:id', 'PaymentFee'],
  ['/finance/payment/loan/:id', 'PaymentLoan'],
  ['/finance/purchase/all', 'Purchases'],
  ['/finance/purchase/current', 'PurchasesCurrent'],
  ['/finance/purchase/transactions', 'Transactions'],
  ['/finance/purchase/transactions/dashboard', 'TransactionsDashboard'],
  ['/finances/purchase/:isEdit/:purchaseId', 'Purchase'],
  ['/finance/card/:isEdit/:cardId', 'Card'],
  ['/finance/firm/all', 'Firms'],
  ['/finances/firm/:isEdit/:firmId', 'Firm'],
];

/** Dawne ścieżki Urządzeń (zakładki, historia przeglądarki) - nie usuwaj. */
const LEGACY_DEVICE_ROUTES: [string, string][] = [
  ['/homedevice', 'DevicesHome'],
  ['/devices/all', 'Devices'],
  ['/devices/device/grid', 'Devices'],
  ['/devices/device/list', 'Devices'],
  ['/devices/device/:isEdit/:deviceId', 'Device'],
  ['/devices/computer/all', 'Computers'],
];

const legacyRedirects: RouteRecordRaw[] = [...LEGACY_FINANCE_ROUTES, ...LEGACY_DEVICE_ROUTES].map(([path, name]) => ({
  path,
  redirect: to => ({ name, params: to.params, query: to.query, hash: to.hash }),
}));

const routes = [
  {
    path: '/',
    name: 'Home',
    component: HomeView,
    meta: { mobileAppBar: true },
  },
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { authPage: true },
  },
  {
    path: '/forgot-password',
    name: 'ForgotPassword',
    component: ForgotPasswordView,
    meta: { authPage: true },
  },
  {
    path: '/reset-password',
    name: 'ResetPassword',
    component: ResetPasswordView,
    meta: { authPage: true },
  },
  {
    path: '/error503',
    name: 'Error503',
    component: Error503View,
    meta: { authPage: true },
  },
  {
    path: '/error403',
    name: 'Error403',
    component: Error403View,
    meta: { mobileAppBar: true, mobileTitle: 'Brak dostępu' },
  },
  {
    path: '/refresh',
    name: 'refresh',
    component: RefreshComponent,
    props: true,
  },
  //----------------------------------------------ACCOUNT--------------------------------------------
  {
    path: '/account/settings',
    name: 'AccountSettings',
    component: AccountSettingsView,
    meta: { mobileAppBar: true, mobileTitle: 'Ustawienia konta' },
  },
  //----------------------------------------------ADMIN--------------------------------------------
  // Uprawnienia są na stronie użytkownika - stary adres prowadzi do listy.
  {
    path: '/admin/privileges',
    name: 'Privileges',
    redirect: { name: 'Users' },
  },
  {
    path: '/admin/users',
    name: 'Users',
    component: UsersView,
    meta: { mobileAppBar: true, mobileTitle: 'Użytkownicy' },
  },
  {
    path: '/admin/users/:id',
    name: 'UserDetail',
    component: UsersView,
    props: true,
    meta: { mobileAppBar: true, mobileTitle: 'Użytkownik' },
  },
  {
    path: '/admin/logs',
    name: 'Logs',
    // ładowane leniwie: panel logów (Tabs, TreeSelect) nie powinien puchnąć w głównym bundlu (limit precache PWA = 2 MiB)
    component: () => import('@/features/admin/logs/LogsView.vue'),
    meta: { mobileAppBar: true, mobileTitle: 'Logi' },
  },
  //----------------------------------------------LIBRARY--------------------------------------------
  {
    path: '/homelib',
    name: 'LibraryHome',
    component: LibraryHomeView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/library/book/all',
    name: 'Books',
    component: BooksView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/library/bookstores/:id',
    name: 'BookstoreDetail',
    component: BookstoreDetailView,
    props: true,
    meta: { mobileModuleBar: true, mobileFormPage: true },
  },
  {
    path: '/library/bookstores',
    name: 'Bookstores',
    component: BookstoresView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/library/authors',
    name: 'Authors',
    component: AuthorsView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/library/authors/:id',
    name: 'AuthorDetail',
    component: AuthorsView,
    props: true,
    meta: { mobileModuleBar: true, mobileFormPage: true },
  },
  {
    path: '/library/book/:isEdit/:bookId',
    name: 'Book',
    component: BookView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  {
    path: '/library/book/shell/read_now',
    name: 'UserBooksReadNow',
    component: ShelfView,
    props: { tab: 'read_now' },
    meta: { mobileModuleBar: true },
  },
  {
    path: '/library/book/shell/to_read',
    name: 'UserBooksToRead',
    component: ShelfView,
    props: { tab: 'to_read' },
    meta: { mobileModuleBar: true },
  },
  {
    path: '/library/book/shell/read',
    name: 'UserBooksRead',
    component: ShelfView,
    props: { tab: 'read' },
    meta: { mobileModuleBar: true },
  },
  {
    // Dawne „Szukaj cyklu” - sprawdzanie nowych tomów jest teraz na stronie cyklu.
    path: '/library/book/series',
    name: 'SeriesSearch',
    redirect: { name: 'Series' },
  },
  {
    path: '/library/series',
    name: 'Series',
    component: SeriesView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/library/series/:id',
    name: 'SeriesDetail',
    component: SeriesView,
    props: true,
    meta: { mobileModuleBar: true, mobileFormPage: true },
  },
  {
    path: '/library/statistics',
    name: 'Statistics',
    component: StatisticsView,
    meta: { mobileModuleBar: true },
  },
  //----------------------------------------------FINANCE--------------------------------------------
  {
    path: '/finance',
    name: 'FinanceHome',
    component: FinanceHomeView,
    meta: { mobileModuleBar: true },
  },
  // LOAN
  {
    path: '/finance/loans',
    name: 'Loans',
    component: LoansView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/finance/loans/:isEdit/:loanId',
    name: 'Loan',
    component: LoanView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  {
    path: '/finance/loans/from-purchases/:purchaseIds',
    name: 'LoanFromPurchases',
    component: LoanView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  // LOAN PROPOSAL
  {
    path: '/finance/proposals',
    name: 'LoanProposals',
    component: LoanProposalsView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/finance/proposals/:proposalId/loan',
    name: 'LoanProposalReview',
    component: LoanView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  {
    path: '/finance/proposals/:proposalId/purchase',
    name: 'PurchaseProposalReview',
    component: PurchaseView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  // FEE
  {
    path: '/finance/fees',
    name: 'Fees',
    component: FeesView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/finance/fees/:isEdit/:feeId',
    name: 'Fee',
    component: FeeView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  // BANK
  {
    path: '/finance/banks',
    name: 'Banks',
    component: BanksView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/finance/banks/:isEdit/:bankId',
    name: 'Bank',
    component: BankView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  //--------------------------------------------------------PAYMENT
  {
    path: '/finance/payments',
    name: 'Payments',
    component: PaymentsView,
    meta: { mobileModuleBar: true },
    props: true,
  },
  {
    path: '/finance/payments/fee/:id',
    name: 'PaymentFee',
    component: PaymentScheduleView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: (route: RouteLocationNormalized) => ({ kind: 'fee', id: Number(route.params.id) }),
  },
  {
    path: '/finance/payments/loan/:id',
    name: 'PaymentLoan',
    component: PaymentScheduleView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: (route: RouteLocationNormalized) => ({ kind: 'loan', id: Number(route.params.id) }),
  },
  //---------------------------------------------------------------PURCHASE
  {
    path: '/finance/purchases/all',
    name: 'Purchases',
    component: PurchasesView,
    meta: { mobileModuleBar: true },
    props: true,
  },
  {
    path: '/finance/purchases',
    name: 'PurchasesCurrent',
    component: PurchasesCurrentView,
    meta: { mobileModuleBar: true },
    props: true,
  },
  {
    path: '/finance/transactions',
    name: 'Transactions',
    component: TransactionsView,
    meta: { mobileModuleBar: true },
    props: true,
  },
  {
    path: '/finance/transactions/import',
    name: 'TransactionsImport',
    component: CsvImportView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
  },
  {
    path: '/finance/transactions/analysis',
    name: 'TransactionsDashboard',
    component: TransactionsDashboardView,
    meta: { mobileModuleBar: true },
    props: true,
  },
  {
    path: '/finance/purchases/:isEdit/:purchaseId',
    name: 'Purchase',
    component: PurchaseView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  //-------------------------------------------------CARDS
  {
    path: '/finance/cards',
    name: 'Cards',
    component: CardsView,
    meta: { mobileModuleBar: true },
    props: true,
  },
  {
    path: '/finance/cards/:isEdit/:cardId',
    name: 'Card',
    component: CardView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  //----------------------------------------------DEVICE--------------------------------------------
  {
    path: '/devices',
    name: 'DevicesHome',
    component: DevicesHomeView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/devices/list',
    name: 'Devices',
    component: DevicesView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/devices/list/:isEdit/:deviceId',
    name: 'Device',
    component: DeviceView,
    meta: { mobileModuleBar: true, mobileFormPage: true },
    props: true,
  },
  {
    path: '/devices/computers',
    name: 'Computers',
    component: ComputersView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/devices/computers/:type(desktop|laptop)/:id(\\d+)',
    name: 'ComputerDetail',
    component: ComputersView,
    // Telefon: strona komputera ma własny nagłówek „←”.
    meta: { mobileModuleBar: true, mobileFormPage: true },
  },
  //-----------------------------------------------SHARE---------------------------------------------
  // FIRM
  {
    path: '/finance/firms',
    name: 'Firms',
    component: FirmsView,
    meta: { mobileModuleBar: true },
  },
  {
    path: '/finance/firms/:isEdit/:firmId',
    name: 'Firm',
    component: FirmView,
    meta: { mobileModuleBar: true },
    props: true,
  },
  ...legacyRedirects,
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});
router.beforeEach((to, from, next) => {
  const authStore = useAuthorizationStore();
  // Logujemy tylko path - query zawiera token resetu hasła.
  console.log('ROUTE to: ', to.path, ', from: ', from.path);
  // Zalogowany na stronie logowania - od razu tam, dokąd prowadzi `?redirect=` (albo na stronę główną).
  if (to.name === 'login' && authStore.isAuthenticatedOrToken) {
    next(readRedirect(to.query));
    return;
  }
  const refreshToken = localStorage.getItem('refreshToken') || null;
  const publicRoutes = ['login', 'Error503', 'ForgotPassword', 'ResetPassword'];
  if (!publicRoutes.includes(to.name as string) && !authStore.isAuthenticated && refreshToken === null) {
    // Po zalogowaniu `LoginView` wraca pod ten adres (strona główna nie potrzebuje parametru).
    next({ name: 'login', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} });
  } else {
    next();
  }
});
export default router;
