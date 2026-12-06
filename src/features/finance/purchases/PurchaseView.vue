<script setup lang="ts">
  import { computed, nextTick, onMounted, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import AddFirmDialog from '@/components/share/AddFirmDialog.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { ptAutoCompleteInField, ptDatePickerField, ptFieldInputText, ptTextareaField } from '@/config/formFieldPt';
  import type { Firm } from '@/types/Firm';
  import type { UserName } from '@/types/User';
  import { useUsersStore } from '@/stores/users';
  import { useFirmsStore } from '@/stores/firms';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { filterCardsByUser, filterCardsByUserAndStatus } from '@/features/finance/cards/api/cardsApi';
  import { CardType, type Card } from '@/features/finance/cards/types';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import type { Purchase } from '@/features/finance/purchases/types';
  import { installmentPurchaseTag } from '@/features/finance/purchases/installmentPurchase';
  import { usePurchaseQuery, usePurchasesPageQuery } from '@/features/finance/purchases/queries/usePurchasesQueries';
  import { fetchPurchasePaymentDeadline } from '@/features/finance/purchases/api/purchasesApi';
  import {
    useCreatePurchaseMutation,
    useUpdatePurchaseMutation,
  } from '@/features/finance/purchases/queries/usePurchasesMutations';
  import { useLoanProposalQuery } from '@/features/finance/loanProposals/queries/useLoanProposalsQueries';
  import {
    useAcceptLoanProposalAsPurchaseMutation,
    useIgnoreLoanProposalMutation,
  } from '@/features/finance/loanProposals/queries/useLoanProposalsMutations';
  import { clonePurchase, mapLoanProposalToPurchaseDraft } from '@/features/finance/_shared/cloneEntities';
  import PurchaseActions from '@/features/finance/purchases/PurchaseActions.vue';

  /**
   * Formularz zakupu: nowy (`Purchase`, isEdit=false), edycja (isEdit=true) i przegląd propozycji z e-maila
   * (`PurchaseProposalReview`). Kolejność: kwota i data („Dziś” / „Wczoraj”), firma (podpowiedzi + „＋ Dodaj firmę”),
   * co kupiono (podpowiedzi z ostatnich zakupów w tej firmie), osoba (pigułki, WRITE_ALL), karta (kafelki - aktywne
   * karty osoby), termin spłaty liczony przez backend z karty i daty, dodatkowe informacje. Pasek zapisu przyklejony
   * do dołu („Po zapisie dodaj kolejny” - `localStorage.purchaseFormAddAnother`). Telefon: meta `mobileFormPage`.
   */
  const ADD_ANOTHER_KEY = 'purchaseFormAddAnother';

  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const userStore = useUsersStore();
  const firmStore = useFirmsStore();
  const authorizationStore = useAuthorizationStore();
  const cardsQuery = useCardsListQuery('ALL');
  const cards = computed(() => cardsQuery.data.value ?? []);
  const createPurchaseMutation = useCreatePurchaseMutation();
  const updatePurchaseMutation = useUpdatePurchaseMutation();

  const emptyPurchase = (): Purchase => ({
    id: 0,
    idCard: 0,
    idFirm: 0,
    idUser: 0,
    name: '',
    purchaseDate: new Date(),
    amount: 0,
    paymentDeadline: null,
    paymentDate: null,
    paymentStatus: PaymentStatus.TO_PAY,
    otherInfo: '',
    idLoan: null,
    idLoanInstallment: null,
    idFeeInstallment: null,
  });
  const purchase = ref<Purchase>(emptyPurchase());
  const selectedFirm = ref<Firm | null>(null);

  // ===== Tryb =====
  const isEdit = computed(() => route.params.isEdit === 'true');
  const purchaseId = computed(() => Number(route.params.purchaseId as string));
  const proposalId = computed<number | null>(() =>
    route.params.proposalId ? Number(route.params.proposalId as string) : null
  );
  const isProposal = computed(() => proposalId.value !== null);
  const title = computed(() =>
    isProposal.value ? 'Przegląd propozycji zakupu' : isEdit.value ? 'Edycja zakupu' : 'Nowy zakup'
  );

  // ===== Osoba =====
  const canSelectAnyUser = computed(() => authorizationStore.hasAccessFinancePurchaseWriteAll);
  const myId = computed(() => userStore.loggedUserName?.id ?? 0);
  const personOptions = computed(() => {
    if (!canSelectAnyUser.value) return [];
    const others = userStore.userNames
      .filter((u: UserName) => u.id !== myId.value)
      .map((u: UserName) => ({ id: u.id, label: u.firstName || u.lastName }));
    return [{ id: myId.value, label: 'Ja' }, ...others];
  });
  function selectPerson(id: number) {
    if (purchase.value.idUser === id) return;
    purchase.value.idUser = id;
    purchase.value.idCard = 0;
  }
  /** Bez WRITE_ALL zakup zawsze należy do zalogowanego. */
  function ensureOwner() {
    if (!canSelectAnyUser.value || purchase.value.idUser === 0) purchase.value.idUser = myId.value;
  }

  // ===== Karty =====
  const cardOptions = computed<Card[]>(() => {
    const idUser = purchase.value.idUser;
    if (!idUser) return [];
    // Przy edycji także nieaktywne (zakup mógł być na karcie, która wygasła).
    return isEdit.value
      ? filterCardsByUser(cards.value, idUser)
      : filterCardsByUserAndStatus(cards.value, idUser, 'ACTIVE');
  });
  const cardHint = (card: Card) =>
    card.cardType === CardType.CREDIT
      ? `kredytowa${card.repaymentDay ? ` · spłata ${card.repaymentDay}. dnia` : ''}`
      : `odroczona${card.paymentTermDays ? ` · ${card.paymentTermDays} dni` : ''}`;

  // ===== Termin spłaty (backend - z karty i daty zakupu) =====
  const calculatingDeadline = ref(false);
  watch(
    () => [purchase.value.idCard, purchase.value.purchaseDate?.getTime()] as const,
    async ([idCard]) => {
      const date = purchase.value.purchaseDate;
      if (!idCard || !date) {
        purchase.value.paymentDeadline = null;
        return;
      }
      calculatingDeadline.value = true;
      try {
        purchase.value.paymentDeadline = await fetchPurchasePaymentDeadline(idCard, date);
      } catch (error) {
        console.error('Nie udało się pobrać terminu płatności', error);
        purchase.value.paymentDeadline = null;
      } finally {
        calculatingDeadline.value = false;
      }
    }
  );
  const deadlineText = computed(() => {
    const d = purchase.value.paymentDeadline;
    if (!d) return null;
    const date = d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
    const left = UtilsService.daysUntilDeadline(d);
    const past = UtilsService.daysPastDeadline(d);
    if (past != null) return `${date} · ${past} ${past === 1 ? 'dzień' : 'dni'} po terminie`;
    if (left === 0) return `${date} · dziś`;
    return left != null ? `${date} · za ${left} ${left === 1 ? 'dzień' : 'dni'}` : date;
  });

  // ===== Data zakupu =====
  const today = () => new Date(new Date().toDateString());
  const yesterday = () => new Date(today().getTime() - 24 * 60 * 60 * 1000);
  const sameDay = (a: Date | null, b: Date) => !!a && a.toDateString() === b.toDateString();

  // ===== Firma =====
  const firmQuery = ref('');
  const filteredFirms = ref<Firm[]>([]);
  function searchFirm(event: { query: string }) {
    firmQuery.value = event.query;
    const q = event.query.trim().toLowerCase();
    filteredFirms.value = firmStore.firms
      .filter((firm: Firm) => firm.name.toLowerCase().includes(q))
      .sort((a: Firm, b: Firm) => a.name.localeCompare(b.name, 'pl'));
  }
  watch(selectedFirm, firm => (purchase.value.idFirm = firm?.id ?? 0));
  const canAddFirm = computed(() => {
    const q = firmQuery.value.trim().toLowerCase();
    return q.length > 0 && !firmStore.firms.some((firm: Firm) => firm.name.toLowerCase() === q);
  });
  const showNewFirmModal = ref(false);
  const newFirmName = ref('');
  function openAddFirm() {
    newFirmName.value = firmQuery.value.trim();
    showNewFirmModal.value = true;
  }
  async function newFirm(firm: Firm) {
    showNewFirmModal.value = false;
    try {
      await firmStore.addFirmDb(firm);
      // Nowa firma od razu wybrana (store dopisuje ją na koniec listy).
      selectedFirm.value = firmStore.firms[firmStore.firms.length - 1] ?? null;
      toast.add({ severity: 'success', summary: 'Dodano firmę', detail: firm.name, life: 3000 });
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Błąd podczas dodawania firmy',
        detail: reason?.response?.data?.message ?? reason?.message,
        life: 5000,
      });
    }
  }

  // ===== Podpowiedzi „Co kupiono” - ostatnie zakupy w wybranej firmie =====
  const recentQuery = usePurchasesPageQuery(
    computed(() => ({
      page: 0,
      size: 30,
      sort: 'purchaseDate',
      direction: 'DESC' as const,
      idFirm: purchase.value.idFirm || null,
      userId: purchase.value.idUser || null,
    })),
    () => purchase.value.idFirm > 0
  );
  const recentNames = computed(() => {
    if (!purchase.value.idFirm) return [];
    const names = (recentQuery.data.value?.content ?? []).map(p => p.name.trim()).filter(Boolean);
    return [...new Set(names)].filter(name => name !== purchase.value.name.trim()).slice(0, 5);
  });

  // ===== Wczytanie danych =====
  const purchaseQuery = usePurchaseQuery(purchaseId, isEdit);
  function fillFrom(data: Purchase) {
    purchase.value = data;
    selectedFirm.value = firmStore.getFirm(data.idFirm);
    ensureOwner();
  }
  // `immediate`: zakup bywa już w cache (wejście z listy) - bez tego formularz zostałby pusty.
  watch(
    () => purchaseQuery.data.value,
    data => data && fillFrom(clonePurchase(data)),
    { immediate: true }
  );

  const proposalQuery = useLoanProposalQuery(proposalId, isProposal);
  const acceptProposalMutation = useAcceptLoanProposalAsPurchaseMutation();
  const ignoreProposalMutation = useIgnoreLoanProposalMutation();
  const showIgnoreDialog = ref(false);
  watch(
    () => proposalQuery.data.value,
    data => data && fillFrom(mapLoanProposalToPurchaseDraft(data)),
    { immediate: true }
  );

  const loadingDictionaries = ref(true);
  onMounted(async () => {
    await Promise.all([
      userStore.userNames.length === 0 ? userStore.getUserNamesFromDb() : Promise.resolve(),
      userStore.loggedUserName ? Promise.resolve() : userStore.getLoggedUserNameFromDb(),
      firmStore.firms.length === 0 ? firmStore.getFirmsFromDb() : Promise.resolve(),
    ]);
    ensureOwner();
    // Dane z cache mogły wypełnić formularz przed wczytaniem firm.
    if (purchase.value.idFirm && !selectedFirm.value) selectedFirm.value = firmStore.getFirm(purchase.value.idFirm);
    loadingDictionaries.value = false;
  });

  // „+ Zakup tą kartą” z listy kart (`?cardId=`): wybrana karta i - gdy nie jest wspólna - jej właściciel.
  const presetCardId = Number(route.query.cardId) || 0;
  let presetApplied = false;
  function applyPresetCard() {
    if (presetApplied || !presetCardId || isEdit.value || isProposal.value || loadingDictionaries.value) return;
    const card = cards.value.find(c => c.id === presetCardId);
    if (!card) return;
    presetApplied = true;
    if (!card.multi && canSelectAnyUser.value) purchase.value.idUser = card.idUser;
    purchase.value.idCard = card.id;
  }
  watch([cards, loadingDictionaries], applyPresetCard, { immediate: true });

  // ===== Walidacja =====
  const submitted = ref(false);
  const errors = computed(() => ({
    amount: !(purchase.value.amount > 0),
    date: !purchase.value.purchaseDate,
    firm: !purchase.value.idFirm,
    name: purchase.value.name.trim().length === 0,
    user: !purchase.value.idUser,
    card: !purchase.value.idCard,
    deadline: !purchase.value.paymentDeadline,
  }));
  const showError = (key: keyof typeof errors.value) => submitted.value && errors.value[key];
  const isValid = () => !Object.values(errors.value).some(Boolean);

  // ===== Zapis =====
  const addAnother = ref(localStorage.getItem(ADD_ANOTHER_KEY) === 'true');
  watch(addAnother, value => localStorage.setItem(ADD_ANOTHER_KEY, String(value)));
  const saving = ref(false);
  const busy = computed(
    () =>
      saving.value ||
      loadingDictionaries.value ||
      cardsQuery.isPending.value ||
      calculatingDeadline.value ||
      (isEdit.value && purchaseQuery.isPending.value) ||
      (isProposal.value && proposalQuery.isPending.value)
  );
  const amountInput = ref<{ $el?: HTMLElement } | null>(null);

  /** Wstecz - do poprzedniej strony, a bez historii do listy zakupów do spłaty. */
  function goBack() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'PurchasesCurrent' });
  }

  /** „Dodaj kolejny”: zostają osoba, karta i data; reszta od nowa, kursor w kwocie. */
  function resetForNext() {
    const keep = purchase.value;
    purchase.value = { ...emptyPurchase(), idUser: keep.idUser, idCard: keep.idCard, purchaseDate: keep.purchaseDate };
    selectedFirm.value = null;
    firmQuery.value = '';
    submitted.value = false;
    void nextTick(() => amountInput.value?.$el?.querySelector('input')?.focus());
  }

  async function save() {
    submitted.value = true;
    if (!isValid()) {
      toast.add({ severity: 'error', summary: 'Uzupełnij brakujące pola', life: 3000 });
      return;
    }
    saving.value = true;
    const name = purchase.value.name;
    try {
      if (isProposal.value && proposalId.value !== null) {
        await acceptProposalMutation.mutateAsync({ proposalId: proposalId.value, purchase: purchase.value });
        toast.add({ severity: 'success', summary: 'Zapisano zakup z propozycji', detail: name, life: 3000 });
        void router.push({ name: 'LoanProposals' });
      } else if (isEdit.value) {
        await updatePurchaseMutation.mutateAsync(purchase.value);
        toast.add({ severity: 'success', summary: 'Zapisano zmiany', detail: name, life: 3000 });
        goBack();
      } else {
        await createPurchaseMutation.mutateAsync(purchase.value);
        toast.add({ severity: 'success', summary: 'Zapisano zakup', detail: name, life: 3000 });
        if (addAnother.value) resetForNext();
        else goBack();
      }
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: (error as Error)?.message ?? 'Błąd',
        detail: `Błąd podczas zapisywania zakupu: ${name}`,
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

  // ===== Usuwanie (edycja) =====
  const actions = ref<InstanceType<typeof PurchaseActions> | null>(null);
  const deleteBlocked = computed(() => installmentPurchaseTag(purchase.value)?.deleteBlockedTitle ?? null);
  const canDelete = computed(
    () => isEdit.value && purchase.value.id > 0 && purchase.value.paymentStatus !== PaymentStatus.CONVERTED
  );

  const fromProposal = (field: 'amount' | 'date' | 'firm' | 'name') => {
    const p = proposalQuery.data.value?.proposedPurchase;
    if (!isProposal.value || !p) return false;
    if (field === 'amount') return !!p.amount;
    if (field === 'date') return !!p.purchaseDate;
    if (field === 'firm') return !!purchase.value.idFirm;
    return !!p.name;
  };

  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-100';
  const fieldBoxClass =
    'flex min-h-11 min-w-0 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-950';
  const errorBoxClass = 'border-red-500! dark:border-red-400!';
  const errorTextClass = 'text-sm text-red-600 dark:text-red-400';
  const addOptionClass =
    'flex w-full items-center gap-2 border-t border-surface-200 px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-surface-100 dark:border-surface-700 dark:hover:bg-surface-800';
  const chipClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
  const fromEmailHint = 'font-medium text-blue-700 dark:text-blue-300';
</script>

<template>
  <AddFirmDialog
    v-model:visible="showNewFirmModal"
    :default-name="newFirmName"
    @save="newFirm"
    @cancel="showNewFirmModal = false"
  />
  <ConfirmationDialog
    v-model:visible="showIgnoreDialog"
    title="Odrzucić propozycję zakupu?"
    msg="Nie będzie już widoczna na liście do przejrzenia."
    label="Odrzuć"
    @save="ignoreProposal"
    @cancel="showIgnoreDialog = false"
  />
  <PurchaseActions ref="actions" @done="goBack" />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
      <!-- Telefon: własny nagłówek zamiast paska modułu (meta `mobileFormPage`). -->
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
      class="mx-auto flex w-full max-w-180 flex-col gap-4 px-4 py-5 md:px-6 md:py-6"
      novalidate
      @submit.prevent="save"
    >
      <div class="hidden flex-col gap-3 md:flex">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 self-start text-sm font-medium text-surface-600 hover:text-primary dark:text-surface-400"
          @click="isProposal ? router.push({ name: 'LoanProposals' }) : goBack()"
        >
          <i class="pi pi-arrow-left text-xs" aria-hidden="true" />
          {{ isProposal ? 'Propozycje z e-maila' : 'Wstecz' }}
        </button>
        <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">{{ title }}</h1>
      </div>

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
            od {{ proposalQuery.data.value.originalSenderEmail ?? proposalQuery.data.value.sourceEmailFrom }}
            <template
              v-if="
                proposalQuery.data.value.originalSenderEmail &&
                proposalQuery.data.value.originalSenderEmail !== proposalQuery.data.value.sourceEmailFrom
              "
            >
              · przekazano z {{ proposalQuery.data.value.sourceEmailFrom }}
            </template>
            · {{ UtilsService.formatDateToString(proposalQuery.data.value.receivedAt) }}
          </span>
          <span class="text-sm" :class="fromEmailHint">Pola uzupełnione z wiadomości - sprawdź przed zapisem.</span>
        </div>
      </section>

      <section
        class="flex flex-col gap-5 rounded-2xl border border-surface-200 bg-surface-0 p-4 md:p-5 dark:border-surface-700 dark:bg-surface-900"
      >
        <!-- Kwota i data -->
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-[1.3fr_1fr]">
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="purchase-amount">
              Kwota <span v-if="fromProposal('amount')" :class="fromEmailHint">· z e-maila</span>
            </label>
            <InputNumber
              ref="amountInput"
              v-model="purchase.amount"
              input-id="purchase-amount"
              mode="currency"
              currency="PLN"
              locale="pl-PL"
              :min="0"
              :invalid="showError('amount')"
              :pt="{ pcInputText: { root: { class: 'h-13 text-2xl! font-bold w-full' } } }"
              class="w-full"
              @focus="UtilsService.selectText"
            />
            <small v-if="showError('amount')" :class="errorTextClass">Podaj kwotę większą od zera.</small>
          </div>
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="purchase-date">
              Data zakupu <span v-if="fromProposal('date')" :class="fromEmailHint">· z e-maila</span>
            </label>
            <DatePicker
              v-model="purchase.purchaseDate"
              input-id="purchase-date"
              date-format="dd.mm.yy"
              show-icon
              :invalid="showError('date')"
              :pt="ptDatePickerField"
            />
            <div class="flex gap-1.5">
              <button
                type="button"
                class="rounded-full border px-2.5 py-0.5 text-xs"
                :class="chipClass(sameDay(purchase.purchaseDate, today()))"
                @click="purchase.purchaseDate = today()"
              >
                Dziś
              </button>
              <button
                type="button"
                class="rounded-full border px-2.5 py-0.5 text-xs"
                :class="chipClass(sameDay(purchase.purchaseDate, yesterday()))"
                @click="purchase.purchaseDate = yesterday()"
              >
                Wczoraj
              </button>
            </div>
            <small v-if="showError('date')" :class="errorTextClass">Data zakupu jest wymagana.</small>
          </div>
        </div>

        <!-- Firma -->
        <div class="flex flex-col gap-1.5">
          <label :class="labelClass" for="purchase-firm">
            Firma <span v-if="fromProposal('firm')" :class="fromEmailHint">· z e-maila</span>
          </label>
          <div :class="[fieldBoxClass, { [errorBoxClass]: showError('firm') }]">
            <AutoComplete
              v-model="selectedFirm"
              input-id="purchase-firm"
              :suggestions="filteredFirms"
              option-label="name"
              dropdown
              force-selection
              show-empty-message
              empty-search-message="Brak takiej firmy"
              placeholder="Wybierz albo wpisz firmę"
              :pt="ptAutoCompleteInField"
              class="min-w-0 flex-1"
              @complete="searchFirm"
            >
              <template #footer>
                <button v-if="canAddFirm" type="button" :class="addOptionClass" @click="openAddFirm">
                  <i class="pi pi-plus text-xs" aria-hidden="true" />
                  Dodaj firmę „{{ firmQuery.trim() }}”
                </button>
              </template>
            </AutoComplete>
          </div>
          <small v-if="showError('firm')" :class="errorTextClass">Wybierz firmę.</small>
        </div>

        <!-- Co kupiono -->
        <div class="flex flex-col gap-1.5">
          <label :class="labelClass" for="purchase-name">
            Co kupiono <span v-if="fromProposal('name')" :class="fromEmailHint">· z e-maila</span>
          </label>
          <InputText
            id="purchase-name"
            v-model="purchase.name"
            :invalid="showError('name')"
            :pt="ptFieldInputText"
            class="h-11"
          />
          <div v-if="recentNames.length > 0" class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs text-surface-600 dark:text-surface-400">Ostatnio w {{ selectedFirm?.name }}:</span>
            <button
              v-for="name in recentNames"
              :key="name"
              type="button"
              class="rounded-full border px-2.5 py-0.5 text-xs"
              :class="chipClass(false)"
              @click="purchase.name = name"
            >
              {{ name }}
            </button>
          </div>
          <small v-if="showError('name')" :class="errorTextClass">Wpisz, co kupiono.</small>
        </div>

        <!-- Osoba -->
        <div v-if="personOptions.length > 1" class="flex flex-col gap-1.5">
          <span :class="labelClass">Osoba</span>
          <div role="radiogroup" aria-label="Osoba" class="flex flex-wrap gap-1.5">
            <button
              v-for="option in personOptions"
              :key="option.id"
              type="button"
              role="radio"
              :aria-checked="purchase.idUser === option.id"
              class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm"
              :class="chipClass(purchase.idUser === option.id)"
              @click="selectPerson(option.id)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <!-- Karta -->
        <div class="flex flex-col gap-1.5">
          <span :class="labelClass" id="purchase-card-label">Karta</span>
          <div v-if="cardsQuery.isPending.value" class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Skeleton v-for="n in 3" :key="n" height="3.5rem" border-radius="0.75rem" />
          </div>
          <p v-else-if="cardOptions.length === 0" class="m-0 text-sm text-surface-600 dark:text-surface-400">
            Brak aktywnych kart tej osoby.
          </p>
          <div
            v-else
            role="radiogroup"
            aria-labelledby="purchase-card-label"
            class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
          >
            <button
              v-for="card in cardOptions"
              :key="card.id"
              type="button"
              role="radio"
              :aria-checked="purchase.idCard === card.id"
              class="flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors"
              :class="
                purchase.idCard === card.id
                  ? 'border-2 border-primary bg-primary/10'
                  : [
                      'border-surface-300 bg-surface-0 hover:border-surface-400 dark:border-surface-600 dark:bg-surface-950 dark:hover:border-surface-500',
                      showError('card') ? 'border-red-500! dark:border-red-400!' : '',
                    ]
              "
              @click="purchase.idCard = card.id"
            >
              <img v-if="card.imageUrl" :src="card.imageUrl" alt="" class="h-8 w-11 shrink-0 rounded object-contain" />
              <span
                v-else
                class="flex h-8 w-11 shrink-0 items-center justify-center rounded bg-surface-200 text-surface-700 dark:bg-surface-700 dark:text-surface-200"
                aria-hidden="true"
              >
                <i class="pi pi-credit-card" />
              </span>
              <span class="flex min-w-0 flex-col">
                <span class="truncate text-sm font-semibold text-surface-900 dark:text-surface-0">{{ card.name }}</span>
                <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{ cardHint(card) }}</span>
              </span>
            </button>
          </div>
          <small v-if="showError('card')" :class="errorTextClass">Wybierz kartę.</small>
        </div>

        <!-- Termin spłaty -->
        <div
          class="flex items-center gap-3 rounded-xl px-4 py-3"
          :class="
            showError('deadline') && !calculatingDeadline
              ? 'bg-red-50 ring-1 ring-red-200 dark:bg-red-950/40 dark:ring-red-900'
              : 'bg-primary/5 ring-1 ring-primary/25 dark:bg-primary/10'
          "
          aria-live="polite"
        >
          <i
            class="pi text-primary"
            :class="calculatingDeadline ? 'pi-spin pi-spinner' : 'pi-calendar-clock'"
            aria-hidden="true"
          />
          <div class="flex flex-col">
            <span class="text-xs font-semibold text-primary">Termin spłaty (z karty i daty zakupu)</span>
            <span class="text-base font-bold text-surface-900 dark:text-surface-0">
              {{ calculatingDeadline ? 'Obliczam…' : (deadlineText ?? 'Wybierz kartę i datę zakupu') }}
            </span>
          </div>
        </div>

        <!-- Dodatkowe informacje -->
        <details :open="!!purchase.otherInfo" class="group">
          <summary
            class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-surface-800 dark:text-surface-100"
          >
            Dodatkowe informacje
            <i class="pi pi-chevron-down text-xs transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <Textarea
            v-model="purchase.otherInfo"
            rows="3"
            auto-resize
            :pt="ptTextareaField"
            class="mt-2"
            aria-label="Dodatkowe informacje"
          />
        </details>

        <!-- Usuń (telefon) -->
        <button
          v-if="canDelete"
          type="button"
          class="self-start py-1 text-sm font-semibold text-red-600 disabled:opacity-50 md:hidden dark:text-red-400"
          :disabled="!!deleteBlocked"
          :title="deleteBlocked ?? undefined"
          @click="actions?.remove(purchase)"
        >
          Usuń zakup
        </button>
      </section>
    </form>

    <template #bottom>
      <div class="border-t border-surface-200 bg-surface-0 px-4 py-3 dark:border-surface-700 dark:bg-surface-900">
        <div class="mx-auto flex max-w-168 items-center gap-2">
          <Button
            v-if="isProposal"
            label="Odrzuć propozycję"
            severity="danger"
            outlined
            :disabled="busy"
            @click="showIgnoreDialog = true"
          />
          <Button
            v-else-if="canDelete"
            label="Usuń zakup"
            severity="danger"
            text
            class="hidden md:inline-flex"
            :disabled="!!deleteBlocked"
            :title="deleteBlocked ?? undefined"
            @click="actions?.remove(purchase)"
          />
          <label
            v-else-if="!isEdit"
            class="flex cursor-pointer items-center gap-2 text-sm text-surface-700 dark:text-surface-300"
          >
            <Checkbox v-model="addAnother" binary input-id="purchase-add-another" />
            Po zapisie dodaj kolejny
          </label>
          <span class="flex-1" />
          <Button label="Anuluj" text severity="secondary" class="hidden md:inline-flex" @click="goBack" />
          <Button
            :label="isEdit ? 'Zapisz zmiany' : 'Zapisz zakup'"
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
