<script setup lang="ts">
  import { computed, onMounted, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import AddBankDialog from '@/features/finance/banks/AddBankDialog.vue';
  import NamedEntityAutoComplete from '@/features/finance/_shared/NamedEntityAutoComplete.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { ptDatePickerField, ptFieldInputText, ptTextareaField } from '@/config/formFieldPt';
  import type { UserName } from '@/types/User';
  import { useUsersStore } from '@/stores/users';
  import { useAuthorizationStore } from '@/stores/authorization';
  import type { Bank } from '@/features/finance/banks/types';
  import type { InterestRateType, Loan, LoanInstallment, ParsedLoanSchedule } from '@/features/finance/loans/types';
  import LoanScheduleImport from '@/features/finance/loans/LoanScheduleImport.vue';
  import { scheduleWarnings } from '@/features/finance/loans/scheduleChecks';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import { useBanksListQuery } from '@/features/finance/banks/queries/useBanksQueries';
  import { useCreateBankMutation } from '@/features/finance/banks/queries/useBanksMutations';
  import { useLoanFromPurchasesDraftQuery, useLoanQuery } from '@/features/finance/loans/queries/useLoansQueries';
  import {
    useConvertPurchasesToLoanMutation,
    useCreateLoanMutation,
    useUpdateLoanMutation,
  } from '@/features/finance/loans/queries/useLoansMutations';
  import { loanCostBreakdown } from '@/features/finance/loans/loanCost';
  import { useLoanProposalQuery } from '@/features/finance/loanProposals/queries/useLoanProposalsQueries';
  import {
    useAcceptLoanProposalMutation,
    useIgnoreLoanProposalMutation,
  } from '@/features/finance/loanProposals/queries/useLoanProposalsMutations';
  import {
    EMPTY_LOAN_EXTRAS,
    cloneLoan,
    mapLoanProposalToLoanDraft,
    mapPurchasesDraftToLoanDraft,
  } from '@/features/finance/_shared/cloneEntities';

  /**
   * Formularz kredytu w czterech trybach: nowy (`Loan`, isEdit=false), edycja (isEdit=true), zamiana zakupów na kredyt
   * (`LoanFromPurchases`, `:purchaseIds`) i przegląd propozycji z e-maila (`LoanProposalReview`). Sekcje „Kredyt”
   * (nazwa, bank z „＋ Dodaj bank”, nr umowy, osoba) i „Kwoty i raty”; z prawej (telefon: pod polami) panel
   * „Wyliczenia” liczony na bieżąco - suma rat, odsetki, prowizja, całkowity koszt, terminy rat. Wzór wspólny
   * z harmonogramem (`loanCostBreakdown` - prowizja w ratach albo zapłacona osobno). W edycji liczba rat, kwota
   * raty i pierwsza rata są zablokowane (harmonogram już istnieje). Telefon: meta `mobileFormPage`.
   * Nowy kredyt: sekcja „Harmonogram” - „Równe raty” albo „Z harmonogramu banku” (`LoanScheduleImport`: odczyt przez
   * AI, podgląd z kontrolami, edycja wiersza, brakująca rata); wtedy liczba rat, pierwsza rata i kwota raty wynikają
   * z harmonogramu, a raty idą do backendu w `installmentList`. „Oprocentowanie i koszty” - we wszystkich trybach.
   */
  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const userStore = useUsersStore();
  const authorizationStore = useAuthorizationStore();
  const banksQuery = useBanksListQuery();
  const banks = computed(() => banksQuery.data.value ?? []);
  const createBankMutation = useCreateBankMutation();
  const createLoanMutation = useCreateLoanMutation();
  const updateLoanMutation = useUpdateLoanMutation();

  const loan = ref<Loan>({
    id: 0,
    bank: null,
    idUser: 0,
    name: '',
    amount: 0,
    date: null,
    loanNumber: '',
    accountNumber: '',
    firstPaymentDate: null,
    numberOfInstallments: 1,
    installmentAmount: 0,
    loanStatus: PaymentStatus.TO_PAY,
    loanCost: 0,
    commissionFinanced: false,
    otherInfo: '',
    ...EMPTY_LOAN_EXTRAS,
    installmentList: [],
  });
  const selectedBank = ref<Bank | null>(null);
  watch(selectedBank, bank => (loan.value.bank = bank));

  // ===== Tryb =====
  const isEdit = computed(() => route.params.isEdit === 'true');
  const loanId = computed(() => Number(route.params.loanId as string));
  const purchaseIds = computed<number[]>(() => {
    const raw = route.params.purchaseIds;
    const value = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : null;
    return value
      ? value
          .split(',')
          .map(Number)
          .filter(id => !isNaN(id) && id > 0)
      : [];
  });
  const isConvertMode = computed(() => purchaseIds.value.length > 0);
  const proposalId = computed<number | null>(() =>
    route.params.proposalId ? Number(route.params.proposalId as string) : null
  );
  const isProposal = computed(() => proposalId.value !== null);
  const title = computed(() =>
    isConvertMode.value
      ? 'Zamiana zakupów na kredyt'
      : isProposal.value
        ? 'Przegląd propozycji kredytu'
        : isEdit.value
          ? 'Edycja kredytu'
          : 'Nowy kredyt'
  );

  // ===== Osoba =====
  const canSelectAnyUser = computed(() => authorizationStore.hasAccessFinanceLoanReadAll);
  const myId = computed(() => userStore.loggedUserName?.id ?? 0);
  const personOptions = computed(() => {
    if (!canSelectAnyUser.value) return [];
    const others = userStore.userNames
      .filter((u: UserName) => u.id !== myId.value)
      .map((u: UserName) => ({ id: u.id, label: u.firstName || u.lastName }));
    return [{ id: myId.value, label: 'Ja' }, ...others];
  });
  function ensureOwner() {
    if (!canSelectAnyUser.value || loan.value.idUser === 0) loan.value.idUser = myId.value;
  }

  // ===== Dane =====
  function fillFrom(data: Loan) {
    loan.value = data;
    selectedBank.value = data.bank;
    ensureOwner();
  }

  const loanQuery = useLoanQuery(loanId, isEdit);
  // `immediate`: kredyt bywa już w cache (wejście ze strony harmonogramu) - bez tego formularz zostałby pusty.
  watch(
    () => loanQuery.data.value,
    data => data && fillFrom(cloneLoan(data)),
    { immediate: true }
  );

  const purchasesDraftQuery = useLoanFromPurchasesDraftQuery(purchaseIds, isConvertMode);
  const convertMutation = useConvertPurchasesToLoanMutation();
  watch(
    () => purchasesDraftQuery.data.value,
    data => data && fillFrom(mapPurchasesDraftToLoanDraft(data)),
    { immediate: true }
  );
  /** Backend: ostrzeżenie z tym fragmentem oznacza, że zamiana zostanie odrzucona (400) - blokujemy zapis wcześniej. */
  const hasBlockingWarning = computed(() =>
    (purchasesDraftQuery.data.value?.warnings ?? []).some(w => w.includes('zostanie odrzucona'))
  );
  const purchasesSum = computed(() =>
    (purchasesDraftQuery.data.value?.purchases ?? []).reduce((sum, p) => sum + Number(p.amount), 0)
  );
  /** Różnica kwoty kredytu względem sumy zakupów (tolerancja backendu: 0,01 zł). */
  const amountDiff = computed(() => Number((loan.value.amount - purchasesSum.value).toFixed(2)));

  const proposalQuery = useLoanProposalQuery(proposalId, isProposal);
  const acceptProposalMutation = useAcceptLoanProposalMutation();
  const ignoreProposalMutation = useIgnoreLoanProposalMutation();
  const showIgnoreDialog = ref(false);
  /** Backend zwraca dla propozycji tylko `bankId` - dopasowujemy do listy banków, gdy obie części są wczytane. */
  function resolveProposalBank() {
    const bankId = proposalQuery.data.value?.bankId;
    if (bankId && banks.value.length && !selectedBank.value)
      selectedBank.value = banks.value.find(bank => bank.id === bankId) ?? null;
  }
  watch(
    () => proposalQuery.data.value,
    data => {
      if (!data) return;
      fillFrom(mapLoanProposalToLoanDraft(data));
      resolveProposalBank();
    },
    { immediate: true }
  );
  watch(banks, resolveProposalBank);

  const loadingDictionaries = ref(true);
  onMounted(async () => {
    await Promise.all([
      userStore.userNames.length === 0 ? userStore.getUserNamesFromDb() : Promise.resolve(),
      userStore.loggedUserName ? Promise.resolve() : userStore.getLoggedUserNameFromDb(),
    ]);
    ensureOwner();
    loadingDictionaries.value = false;
  });

  // ===== Bank =====
  const showNewBankModal = ref(false);
  const newBankName = ref('');
  function openAddBank(text: string) {
    newBankName.value = text;
    showNewBankModal.value = true;
  }
  async function newBank(bank: Bank) {
    showNewBankModal.value = false;
    try {
      const created = await createBankMutation.mutateAsync(bank);
      selectedBank.value = created;
      toast.add({ severity: 'success', summary: 'Dodano bank', detail: bank.name, life: 3000 });
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Błąd podczas dodawania banku',
        detail: reason?.response?.data?.message ?? reason?.message,
        life: 5000,
      });
    }
  }

  // ===== Harmonogram z banku =====
  type ScheduleMode = 'CALCULATED' | 'BANK';
  const SCHEDULE_MODES: { value: ScheduleMode; label: string }[] = [
    { value: 'CALCULATED', label: 'Równe raty' },
    { value: 'BANK', label: 'Z harmonogramu banku' },
  ];
  const scheduleMode = ref<ScheduleMode>('CALCULATED');
  const isBankSchedule = computed(() => scheduleMode.value === 'BANK');
  /** Raty z podglądu importu (tylko nowy kredyt; w edycji harmonogram zmienia „Zaktualizuj harmonogram”). */
  const bankInstallments = ref<LoanInstallment[]>([]);
  /** Liczba rat, pierwsza rata i kwota raty (= pierwsza rata harmonogramu) wynikają z importu. */
  function syncFromBank(rows: LoanInstallment[]) {
    loan.value.installmentList = rows;
    if (rows.length === 0) return;
    loan.value.numberOfInstallments = rows.length;
    loan.value.firstPaymentDate = rows[0].paymentDeadline;
    loan.value.installmentAmount = rows[0].installmentAmountToPay;
  }
  function setScheduleMode(mode: ScheduleMode) {
    scheduleMode.value = mode;
    loan.value.scheduleSource = mode;
    if (mode === 'BANK') syncFromBank(bankInstallments.value);
    else loan.value.installmentList = [];
  }
  watch(bankInstallments, rows => isBankSchedule.value && syncFromBank(rows));
  /** Kapitał do spłaty wg umowy - kwota + prowizja w ratach (do kontroli sumy rat kapitałowych). */
  const expectedPrincipal = computed(() => {
    const amount = Number(loan.value.amount) || 0;
    if (amount <= 0) return null;
    return amount + (loan.value.commissionFinanced ? Number(loan.value.loanCost) || 0 : 0);
  });
  const scheduleWarningCount = computed(() =>
    isBankSchedule.value ? scheduleWarnings(bankInstallments.value, expectedPrincipal.value).length : 0
  );
  /** Po odczycie uzupełniamy puste pola umowy. Kwoty kredytu nie (Inbank podaje ją razem z prowizją). */
  function onScheduleRead(parsed: ParsedLoanSchedule) {
    const target = loan.value;
    if (target.interestRate === null && parsed.interestRate !== null) target.interestRate = parsed.interestRate;
    if (target.interestRateType === null && parsed.interestRateType) target.interestRateType = parsed.interestRateType;
    if (target.rrso === null && parsed.rrso !== null) target.rrso = parsed.rrso;
    if (!target.disbursementDate && parsed.disbursementDate) target.disbursementDate = parsed.disbursementDate;
  }

  // ===== Oprocentowanie =====
  /** Oprocentowanie nominalne najwyżej 100 % (RRSO bywa wyższe - np. chwilówki - więc go nie ograniczamy). */
  const MAX_INTEREST_RATE = 100;
  const rateTooHigh = computed(() => (Number(loan.value.interestRate) || 0) > MAX_INTEREST_RATE);
  const RATE_TYPES: { value: InterestRateType; label: string }[] = [
    { value: 'FIXED', label: 'Stałe' },
    { value: 'VARIABLE', label: 'Zmienne' },
  ];
  /** Ponowne kliknięcie zaznaczonego rodzaju czyści wybór (pole opcjonalne). */
  function toggleRateType(value: InterestRateType) {
    loan.value.interestRateType = loan.value.interestRateType === value ? null : value;
  }

  // ===== Wyliczenia =====
  const INSTALLMENT_PRESETS = [12, 24, 36, 48, 60];
  const COMMISSION_MODES = [
    { value: true, label: 'W ratach (doliczona do kredytu)' },
    { value: false, label: 'Zapłacona osobno' },
  ] as const;
  const cost = computed(() => loanCostBreakdown(loan.value));
  const sumOfInstallments = computed(() => cost.value.sumOfInstallments);
  const commissionInInstallments = computed(() => loan.value.commissionFinanced && cost.value.commission > 0);
  const lastInstallmentDate = computed(() => {
    const first = loan.value.firstPaymentDate;
    const n = Number(loan.value.numberOfInstallments) || 0;
    if (!first || n < 1) return null;
    return new Date(first.getFullYear(), first.getMonth() + n - 1, first.getDate());
  });
  const monthDate = (d: Date | null) =>
    d ? d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const hasCalculation = computed(() => loan.value.numberOfInstallments > 0 && loan.value.installmentAmount > 0);
  const bankLastInstallment = computed(() => bankInstallments.value[bankInstallments.value.length - 1] ?? null);
  /** Raty harmonogramu z banku inne niż pierwsza (np. ostatnia wyrównująca). */
  const bankDifferentAmounts = computed(
    () => new Set(bankInstallments.value.map(i => i.installmentAmountToPay)).size > 1
  );

  // ===== Walidacja i zapis =====
  const submitted = ref(false);
  const errors = computed(() => ({
    name: loan.value.name.trim().length === 0,
    user: !loan.value.idUser,
    bank: !loan.value.bank,
    number: loan.value.loanNumber.trim().length === 0,
    amount: !(loan.value.amount > 0),
    installmentAmount: !(loan.value.installmentAmount > 0),
    account: loan.value.accountNumber.trim().length === 0,
    date: !loan.value.date,
    firstDate: !loan.value.firstPaymentDate,
    schedule: isBankSchedule.value && bankInstallments.value.length === 0,
    interestRate: rateTooHigh.value,
  }));
  const showError = (key: keyof typeof errors.value) => submitted.value && errors.value[key];
  const saving = ref(false);
  const busy = computed(
    () =>
      saving.value ||
      loadingDictionaries.value ||
      (isEdit.value && loanQuery.isPending.value) ||
      (isProposal.value && proposalQuery.isPending.value) ||
      (isConvertMode.value && (purchasesDraftQuery.isPending.value || hasBlockingWarning.value))
  );

  function goBack() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: isProposal.value ? 'LoanProposals' : 'Loans' });
  }

  async function save() {
    submitted.value = true;
    if (Object.values(errors.value).some(Boolean)) {
      toast.add({
        severity: 'error',
        summary: errors.value.schedule
          ? 'Odczytaj harmonogram z banku'
          : errors.value.interestRate
            ? `Oprocentowanie nie może być większe niż ${MAX_INTEREST_RATE} %`
            : 'Uzupełnij brakujące pola',
        life: 3000,
      });
      return;
    }
    saving.value = true;
    const name = loan.value.name;
    try {
      if (isConvertMode.value) {
        await convertMutation.mutateAsync({ purchaseIds: purchaseIds.value, loan: loan.value });
        toast.add({ severity: 'success', summary: 'Zamieniono zakupy na kredyt', detail: name, life: 3000 });
        void router.push({ name: 'Loans' });
      } else if (isProposal.value && proposalId.value !== null) {
        await acceptProposalMutation.mutateAsync({ proposalId: proposalId.value, loan: loan.value });
        toast.add({ severity: 'success', summary: 'Zapisano kredyt z propozycji', detail: name, life: 3000 });
        void router.push({ name: 'LoanProposals' });
      } else if (isEdit.value) {
        await updateLoanMutation.mutateAsync(loan.value);
        toast.add({ severity: 'success', summary: 'Zapisano zmiany', detail: name, life: 3000 });
        goBack();
      } else {
        await createLoanMutation.mutateAsync(loan.value);
        toast.add({ severity: 'success', summary: 'Zapisano kredyt', detail: name, life: 3000 });
        void router.push({ name: 'Loans' });
      }
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Błąd podczas zapisywania kredytu',
        detail: reason?.response?.data?.message ?? reason?.message,
        life: 5000,
      });
    } finally {
      saving.value = false;
    }
  }

  async function ignoreProposal() {
    showIgnoreDialog.value = false;
    if (proposalId.value === null) return;
    try {
      await ignoreProposalMutation.mutateAsync(proposalId.value);
      toast.add({ severity: 'success', summary: 'Odrzucono propozycję', life: 3000 });
      void router.push({ name: 'LoanProposals' });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: (error as Error)?.message ?? 'Błąd',
        detail: 'Błąd podczas odrzucania propozycji',
        life: 5000,
      });
    }
  }

  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-100';
  const errorTextClass = 'text-sm text-red-600 dark:text-red-400';
  const sectionClass =
    'flex flex-col gap-4 rounded-2xl border border-surface-200 bg-surface-0 p-4 md:p-5 dark:border-surface-700 dark:bg-surface-900';
  const chipClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
  const currencyProps = { mode: 'currency', currency: 'PLN', locale: 'pl-PL' } as const;
</script>

<template>
  <AddBankDialog
    v-model:visible="showNewBankModal"
    :default-name="newBankName"
    @save="newBank"
    @cancel="showNewBankModal = false"
  />
  <ConfirmationDialog
    v-model:visible="showIgnoreDialog"
    title="Odrzucić propozycję kredytu?"
    msg="Nie będzie już widoczna na liście do przejrzenia."
    label="Odrzuć"
    @save="ignoreProposal"
    @cancel="showIgnoreDialog = false"
  />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
      <header
        class="flex h-14 items-center gap-1 border-b border-surface-200 bg-surface-0 px-1 md:hidden dark:border-surface-700 dark:bg-surface-900"
      >
        <Button icon="pi pi-arrow-left" text rounded severity="secondary" aria-label="Wstecz" @click="goBack" />
        <span class="min-w-0 flex-1 truncate text-base font-semibold text-surface-900 dark:text-surface-0">
          {{ title }}
        </span>
      </header>
    </template>

    <form
      class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-5 px-4 py-5 md:px-6 md:py-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
      novalidate
      @submit.prevent="save"
    >
      <div class="flex min-w-0 flex-col gap-4">
        <div class="hidden flex-col gap-3 md:flex">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 self-start text-sm font-medium text-surface-600 hover:text-primary dark:text-surface-400"
            @click="goBack"
          >
            <i class="pi pi-arrow-left text-xs" aria-hidden="true" />
            Wstecz
          </button>
          <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">{{ title }}</h1>
        </div>

        <!-- Zakupy do zamiany -->
        <section v-if="isConvertMode" :class="sectionClass" aria-label="Zakupy do zamiany na kredyt">
          <h2 class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">Zakupy do zamiany na kredyt</h2>
          <Skeleton v-if="purchasesDraftQuery.isPending.value" height="4rem" />
          <template v-else-if="purchasesDraftQuery.data.value">
            <ul class="m-0 flex list-none flex-col gap-1 p-0 text-sm">
              <li
                v-for="p in purchasesDraftQuery.data.value.purchases"
                :key="p.id"
                class="flex justify-between gap-3 text-surface-700 dark:text-surface-300"
              >
                <span class="min-w-0 truncate">{{ p.name }}</span>
                <span class="shrink-0 tabular-nums">{{ UtilsService.formatCurrency(p.amount) }}</span>
              </li>
            </ul>
            <div
              class="flex justify-between border-t border-surface-200 pt-2 text-sm font-semibold text-surface-900 dark:border-surface-700 dark:text-surface-0"
            >
              <span>Razem</span>
              <span class="tabular-nums">{{ UtilsService.formatCurrency(purchasesSum) }}</span>
            </div>
            <ul
              v-if="purchasesDraftQuery.data.value.warnings.length > 0"
              class="m-0 flex list-none flex-col gap-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <li v-for="(warning, idx) in purchasesDraftQuery.data.value.warnings" :key="idx" class="flex gap-2">
                <i class="pi pi-exclamation-triangle mt-0.5" aria-hidden="true" />
                <span>{{ warning }}</span>
              </li>
            </ul>
          </template>
        </section>

        <!-- Źródło propozycji -->
        <section
          v-if="isProposal && proposalQuery.data.value"
          aria-label="Źródło propozycji"
          class="flex gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/40"
        >
          <i class="pi pi-envelope mt-1 text-blue-700 dark:text-blue-300" aria-hidden="true" />
          <div class="flex min-w-0 flex-col gap-0.5">
            <span class="text-[15px] font-semibold text-surface-900 dark:text-surface-0">
              {{ proposalQuery.data.value.sourceSubject }}
            </span>
            <span class="text-sm text-surface-700 dark:text-surface-300">
              od {{ proposalQuery.data.value.originalSenderEmail ?? proposalQuery.data.value.sourceEmailFrom }} ·
              {{ UtilsService.formatDateToString(proposalQuery.data.value.receivedAt) }}
            </span>
            <span class="text-sm font-medium text-blue-700 dark:text-blue-300">
              Pola uzupełnione z wiadomości - sprawdź przed zapisem.
            </span>
          </div>
        </section>

        <!-- Kredyt -->
        <section :class="sectionClass" aria-labelledby="loan-section-main">
          <h2 id="loan-section-main" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">Kredyt</h2>
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="loan-name">Nazwa</label>
            <InputText
              id="loan-name"
              v-model="loan.name"
              :invalid="showError('name')"
              :pt="ptFieldInputText"
              class="h-11"
            />
            <small v-if="showError('name')" :class="errorTextClass">Podaj nazwę kredytu.</small>
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-bank">Bank</label>
              <NamedEntityAutoComplete
                v-model="selectedBank"
                input-id="loan-bank"
                :options="banks"
                add-label="bank"
                placeholder="Wybierz albo wpisz bank"
                :invalid="showError('bank')"
                :loading="banksQuery.isFetching.value"
                @add="openAddBank"
              />
              <small v-if="showError('bank')" :class="errorTextClass">Wybierz bank.</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-number">Nr umowy</label>
              <InputText
                id="loan-number"
                v-model="loan.loanNumber"
                :invalid="showError('number')"
                :pt="ptFieldInputText"
                class="h-11"
              />
              <small v-if="showError('number')" :class="errorTextClass">Podaj numer umowy.</small>
            </div>
          </div>
          <div v-if="personOptions.length > 1" class="flex flex-col gap-1.5">
            <span :class="labelClass">Osoba</span>
            <div role="radiogroup" aria-label="Osoba" class="flex flex-wrap gap-1.5">
              <button
                v-for="option in personOptions"
                :key="option.id"
                type="button"
                role="radio"
                :aria-checked="loan.idUser === option.id"
                class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm"
                :class="chipClass(loan.idUser === option.id)"
                @click="loan.idUser = option.id"
              >
                {{ option.label }}
              </button>
            </div>
          </div>
        </section>

        <!-- Kwoty i raty -->
        <section :class="sectionClass" aria-labelledby="loan-section-amounts">
          <h2 id="loan-section-amounts" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">
            Kwoty i raty
          </h2>
          <p v-if="isEdit" class="m-0 text-xs text-surface-600 dark:text-surface-400">
            Liczba rat, kwota raty i pierwsza rata są ustalone - harmonogram już istnieje.
          </p>
          <p v-else-if="isBankSchedule" class="m-0 text-xs text-surface-600 dark:text-surface-400">
            Liczba rat, kwota raty i pierwsza rata wynikają z harmonogramu banku (sekcja „Harmonogram”).
          </p>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-amount">Kwota kredytu</label>
              <InputNumber
                v-model="loan.amount"
                input-id="loan-amount"
                v-bind="currencyProps"
                :min="0"
                :invalid="showError('amount')"
                :pt="{ pcInputText: { root: { class: 'h-12 text-lg! font-bold w-full' } } }"
                class="w-full"
                @focus="UtilsService.selectText"
              />
              <small v-if="showError('amount')" :class="errorTextClass">Podaj kwotę kredytu.</small>
              <small v-else-if="isConvertMode && amountDiff !== 0" class="text-sm text-amber-700 dark:text-amber-300">
                Różnica względem sumy zakupów: {{ UtilsService.formatCurrency(amountDiff) }}
              </small>
              <small v-else class="text-xs text-surface-600 dark:text-surface-400">
                całkowita kwota kredytu z umowy (wypłacona)
              </small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-cost">Prowizja i opłaty</label>
              <InputNumber
                v-model="loan.loanCost"
                input-id="loan-cost"
                v-bind="currencyProps"
                :min="0"
                :pt="{ pcInputText: { root: { class: 'h-12 w-full' } } }"
                class="w-full"
                @focus="UtilsService.selectText"
              />
            </div>
            <div v-if="(Number(loan.loanCost) || 0) > 0" class="flex flex-col gap-1.5 sm:col-span-2">
              <span id="loan-commission-mode" :class="labelClass">Prowizja jest</span>
              <div role="radiogroup" aria-labelledby="loan-commission-mode" class="flex flex-wrap gap-1.5">
                <button
                  v-for="option in COMMISSION_MODES"
                  :key="String(option.value)"
                  type="button"
                  role="radio"
                  :aria-checked="loan.commissionFinanced === option.value"
                  class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm"
                  :class="chipClass(loan.commissionFinanced === option.value)"
                  @click="loan.commissionFinanced = option.value"
                >
                  {{ option.label }}
                </button>
              </div>
              <small class="text-xs text-surface-600 dark:text-surface-400">
                W ratach - gdy umowa mówi np. „kredyt … przeznaczony na opłacenie prowizji”.
              </small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-installments">Liczba rat</label>
              <InputNumber
                v-model="loan.numberOfInstallments"
                input-id="loan-installments"
                :min="1"
                :max="84"
                show-buttons
                :disabled="isEdit || isBankSchedule"
                :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
                class="w-full"
              />
              <div v-if="!isEdit && !isBankSchedule" class="flex flex-wrap gap-1.5">
                <button
                  v-for="n in INSTALLMENT_PRESETS"
                  :key="n"
                  type="button"
                  class="rounded-full border px-2.5 py-0.5 text-xs"
                  :class="chipClass(loan.numberOfInstallments === n)"
                  @click="loan.numberOfInstallments = n"
                >
                  {{ n }}
                </button>
              </div>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-installment-amount">Kwota raty</label>
              <InputNumber
                v-model="loan.installmentAmount"
                input-id="loan-installment-amount"
                v-bind="currencyProps"
                :min="0"
                :disabled="isEdit || isBankSchedule"
                :invalid="showError('installmentAmount')"
                :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
                class="w-full"
                @focus="UtilsService.selectText"
              />
              <small v-if="showError('installmentAmount')" :class="errorTextClass">Podaj kwotę raty.</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-date">Data umowy</label>
              <DatePicker
                v-model="loan.date"
                input-id="loan-date"
                date-format="dd.mm.yy"
                show-icon
                :invalid="showError('date')"
                :pt="ptDatePickerField"
              />
              <small v-if="showError('date')" :class="errorTextClass">Podaj datę umowy.</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-first-date">Pierwsza rata</label>
              <DatePicker
                v-model="loan.firstPaymentDate"
                input-id="loan-first-date"
                date-format="dd.mm.yy"
                show-icon
                :disabled="isEdit || isBankSchedule"
                :invalid="showError('firstDate')"
                :pt="ptDatePickerField"
              />
              <small v-if="showError('firstDate')" :class="errorTextClass">Podaj datę pierwszej raty.</small>
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="loan-account">Nr konta do spłaty</label>
            <InputMask
              id="loan-account"
              v-model="loan.accountNumber"
              mask="99 9999 9999 9999 9999 9999 9999"
              :invalid="showError('account')"
              :pt="ptFieldInputText"
              class="h-11 tabular-nums"
            />
            <small v-if="showError('account')" :class="errorTextClass">Podaj numer konta.</small>
          </div>
          <details :open="!!loan.otherInfo" class="group">
            <summary
              class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-surface-800 dark:text-surface-100"
            >
              Dodatkowe informacje
              <i class="pi pi-chevron-down text-xs transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <Textarea
              v-model="loan.otherInfo"
              rows="3"
              auto-resize
              :pt="ptTextareaField"
              class="mt-2"
              aria-label="Dodatkowe informacje"
            />
          </details>
        </section>

        <!-- Harmonogram (nowy kredyt) -->
        <section v-if="!isEdit" :class="sectionClass" aria-labelledby="loan-section-schedule">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 id="loan-section-schedule" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">
              Harmonogram
            </h2>
            <div role="radiogroup" aria-labelledby="loan-section-schedule" class="flex flex-wrap gap-1.5">
              <button
                v-for="mode in SCHEDULE_MODES"
                :key="mode.value"
                type="button"
                role="radio"
                :aria-checked="scheduleMode === mode.value"
                class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm"
                :class="chipClass(scheduleMode === mode.value)"
                @click="setScheduleMode(mode.value)"
              >
                {{ mode.label }}
              </button>
            </div>
          </div>
          <p v-if="!isBankSchedule" class="m-0 text-sm text-surface-600 dark:text-surface-400">
            Raty po {{ UtilsService.formatCurrency(loan.installmentAmount) }} co miesiąc - wyliczone przy zapisie. Masz
            harmonogram z banku (raty różnej wysokości, rozbicie na kapitał i odsetki)? Wybierz „Z harmonogramu banku”.
          </p>
          <template v-else>
            <LoanScheduleImport
              v-model="bankInstallments"
              :expected-principal="expectedPrincipal"
              :disabled="saving"
              @read="onScheduleRead"
            />
            <small v-if="showError('schedule')" :class="errorTextClass">
              Odczytaj harmonogram albo wybierz „Równe raty”.
            </small>
          </template>
        </section>

        <!-- Oprocentowanie i koszty -->
        <section :class="sectionClass" aria-labelledby="loan-section-rate">
          <h2 id="loan-section-rate" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">
            Oprocentowanie i koszty
          </h2>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-rate">Oprocentowanie nominalne</label>
              <InputNumber
                v-model="loan.interestRate"
                input-id="loan-rate"
                suffix=" %"
                :min-fraction-digits="0"
                :max-fraction-digits="3"
                :min="0"
                locale="pl-PL"
                placeholder="opcjonalnie"
                :invalid="rateTooHigh"
                :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
                class="w-full"
              />
              <small v-if="rateTooHigh" :class="errorTextClass">
                Oprocentowanie nie może być większe niż {{ MAX_INTEREST_RATE }} %.
              </small>
              <div role="radiogroup" aria-label="Rodzaj oprocentowania" class="flex flex-wrap gap-1.5">
                <button
                  v-for="type in RATE_TYPES"
                  :key="type.value"
                  type="button"
                  role="radio"
                  :aria-checked="loan.interestRateType === type.value"
                  class="rounded-full border px-3 py-0.5 text-xs"
                  :class="chipClass(loan.interestRateType === type.value)"
                  @click="toggleRateType(type.value)"
                >
                  {{ type.label }}
                </button>
              </div>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-rrso">RRSO</label>
              <InputNumber
                v-model="loan.rrso"
                input-id="loan-rrso"
                suffix=" %"
                :min-fraction-digits="0"
                :max-fraction-digits="3"
                :min="0"
                locale="pl-PL"
                placeholder="opcjonalnie"
                :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
                class="w-full"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-disbursement">Data wypłaty</label>
              <DatePicker
                v-model="loan.disbursementDate"
                input-id="loan-disbursement"
                date-format="dd.mm.yy"
                show-icon
                show-button-bar
                :pt="ptDatePickerField"
              />
              <small class="text-xs text-surface-600 dark:text-surface-400">gdy inna niż data umowy</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="loan-insurance">Koszt ubezpieczenia</label>
              <InputNumber
                v-model="loan.insuranceCost"
                input-id="loan-insurance"
                v-bind="currencyProps"
                :min="0"
                placeholder="opcjonalnie"
                :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
                class="w-full"
                @focus="UtilsService.selectText"
              />
              <small class="text-xs text-surface-600 dark:text-surface-400">płacony osobno, liczony do kosztu</small>
            </div>
          </div>
        </section>
      </div>

      <!-- Wyliczenia -->
      <aside
        aria-labelledby="loan-calc-title"
        class="flex flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 lg:sticky lg:top-4 lg:mt-[4.75rem] dark:border-surface-700 dark:bg-surface-900"
      >
        <h2 id="loan-calc-title" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">Wyliczenia</h2>
        <p v-if="!hasCalculation" class="m-0 text-sm text-surface-600 dark:text-surface-400">
          Podaj liczbę rat i kwotę raty.
        </p>
        <template v-else>
          <dl class="m-0 flex flex-col gap-2 text-sm">
            <div class="flex justify-between gap-3">
              <dt class="text-surface-600 dark:text-surface-400">Suma rat</dt>
              <dd class="m-0 font-semibold tabular-nums text-surface-900 dark:text-surface-0">
                {{ UtilsService.formatCurrency(sumOfInstallments) }}
              </dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-surface-600 dark:text-surface-400">
                Odsetki<span v-if="cost.interestFromSchedule" class="text-xs"> · z harmonogramu</span>
              </dt>
              <dd class="m-0 font-semibold tabular-nums text-red-600 dark:text-red-400">
                {{ UtilsService.formatCurrency(cost.interest) }}
              </dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-surface-600 dark:text-surface-400">
                Prowizja i opłaty
                <span v-if="cost.commission > 0" class="text-xs">
                  · {{ commissionInInstallments ? 'w ratach' : 'osobno' }}
                </span>
              </dt>
              <dd class="m-0 font-semibold tabular-nums text-red-600 dark:text-red-400">
                {{ UtilsService.formatCurrency(cost.commission) }}
              </dd>
            </div>
            <div v-if="cost.insurance > 0" class="flex justify-between gap-3">
              <dt class="text-surface-600 dark:text-surface-400">Ubezpieczenie</dt>
              <dd class="m-0 font-semibold tabular-nums text-red-600 dark:text-red-400">
                {{ UtilsService.formatCurrency(cost.insurance) }}
              </dd>
            </div>
            <div class="flex justify-between gap-3 border-t border-surface-200 pt-2 dark:border-surface-700">
              <dt class="font-semibold text-surface-800 dark:text-surface-100">Całkowity koszt</dt>
              <dd class="m-0 text-base font-bold tabular-nums text-red-600 dark:text-red-400">
                {{ UtilsService.formatCurrency(cost.totalCost) }}
              </dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-surface-600 dark:text-surface-400">Do zapłaty razem</dt>
              <dd class="m-0 font-semibold tabular-nums text-surface-900 dark:text-surface-0">
                {{ UtilsService.formatCurrency(cost.totalToPay) }}
              </dd>
            </div>
          </dl>
          <div
            v-if="isBankSchedule && bankLastInstallment"
            class="flex flex-col gap-0.5 border-t border-surface-200 pt-3 dark:border-surface-700"
          >
            <span class="text-xs text-surface-600 dark:text-surface-400">Harmonogram z banku</span>
            <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">
              {{ monthDate(loan.firstPaymentDate) }} → {{ monthDate(bankLastInstallment.paymentDeadline) }}
            </span>
            <span class="text-xs text-surface-600 dark:text-surface-400">
              {{ bankInstallments.length }} rat<template v-if="bankDifferentAmounts">
                różnej wysokości, ostatnia {{ UtilsService.formatCurrency(bankLastInstallment.installmentAmountToPay) }}
              </template>
              <template v-else> po {{ UtilsService.formatCurrency(loan.installmentAmount) }}</template>
            </span>
            <span
              v-if="scheduleWarningCount > 0"
              class="mt-1 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            >
              Ostrzeżenia w harmonogramie: {{ scheduleWarningCount }} - zobacz sekcję „Harmonogram”.
            </span>
          </div>
          <div v-else class="flex flex-col gap-0.5 border-t border-surface-200 pt-3 dark:border-surface-700">
            <span class="text-xs text-surface-600 dark:text-surface-400">Harmonogram (podgląd)</span>
            <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">
              {{ monthDate(loan.firstPaymentDate) }} → {{ monthDate(lastInstallmentDate) }}
            </span>
            <span class="text-xs text-surface-600 dark:text-surface-400">
              {{ loan.numberOfInstallments }} rat po {{ UtilsService.formatCurrency(loan.installmentAmount)
              }}<template v-if="loan.firstPaymentDate">, {{ loan.firstPaymentDate.getDate() }}. dnia miesiąca</template>
            </span>
          </div>
          <p
            v-if="!isEdit && !isBankSchedule"
            class="m-0 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:bg-blue-950/40 dark:text-blue-200"
          >
            Raty zostaną wygenerowane przy zapisie - potem w harmonogramie można je płacić i edytować.
          </p>
        </template>
      </aside>
    </form>

    <template #bottom>
      <div class="border-t border-surface-200 bg-surface-0 px-4 py-3 dark:border-surface-700 dark:bg-surface-900">
        <div class="mx-auto flex max-w-6xl items-center gap-2">
          <Button
            v-if="isProposal"
            label="Odrzuć propozycję"
            severity="danger"
            outlined
            :disabled="busy"
            @click="showIgnoreDialog = true"
          />
          <span v-if="scheduleWarningCount > 0" class="hidden text-sm text-amber-800 md:inline dark:text-amber-300">
            Ostrzeżenia w harmonogramie: {{ scheduleWarningCount }}
          </span>
          <span class="flex-1" />
          <Button label="Anuluj" text severity="secondary" class="hidden md:inline-flex" @click="goBack" />
          <Button
            :label="isConvertMode ? 'Zamień na kredyt' : isEdit ? 'Zapisz zmiany' : 'Zapisz kredyt'"
            :loading="saving"
            :disabled="busy && !saving"
            class="h-11 flex-1 md:h-auto md:flex-none"
            @click="save"
          />
        </div>
      </div>
    </template>
  </MainPageShell>
</template>
