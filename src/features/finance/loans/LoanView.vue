<script setup lang="ts">
  import { useLoanFromPurchasesDraftQuery, useLoanQuery } from '@/features/finance/loans/queries/useLoansQueries';
  import {
    useConvertPurchasesToLoanMutation,
    useCreateLoanMutation,
    useUpdateLoanMutation,
  } from '@/features/finance/loans/queries/useLoansMutations';
  import { useBanksListQuery } from '@/features/finance/banks/queries/useBanksQueries';
  import { useCreateBankMutation } from '@/features/finance/banks/queries/useBanksMutations';
  import {
    cloneLoan,
    mapLoanProposalToLoanDraft,
    mapPurchasesDraftToLoanDraft,
  } from '@/features/finance/_shared/cloneEntities';
  import { useLoanProposalQuery } from '@/features/finance/loanProposals/queries/useLoanProposalsQueries';
  import {
    useAcceptLoanProposalMutation,
    useIgnoreLoanProposalMutation,
  } from '@/features/finance/loanProposals/queries/useLoanProposalsMutations';
  import { useUsersStore } from '@/stores/users';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useRoute } from 'vue-router';
  import { computed, onMounted, ref, watch } from 'vue';
  import type { Loan } from '@/features/finance/loans/types';
  import OfficeButton from '@/components/OfficeButton.vue';
  import { useToast } from 'primevue/usetoast';
  import router from '@/router';
  import type { Bank } from '@/features/finance/banks/types';
  import type { UserName } from '@/types/User';
  import FormSectionCard from '@/components/FormSectionCard.vue';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import OfficeIconButton from '@/components/OfficeIconButton.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import { UtilsService } from '@/service/UtilsService';
  import type { AxiosError } from 'axios';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import AddBankDialog from '@/features/finance/banks/AddBankDialog.vue';
  import {
    UserIcon,
    BuildingLibraryIcon,
    CalendarDaysIcon,
    BanknotesIcon,
    CreditCardIcon,
    InformationCircleIcon,
    CalculatorIcon,
    DocumentTextIcon,
    EnvelopeIcon,
    ShoppingCartIcon,
    ExclamationTriangleIcon,
  } from '@heroicons/vue/24/outline';

  const userStore = useUsersStore();
  const authorizationStore = useAuthorizationStore();
  const route = useRoute();
  const isEdit = ref<boolean>(false);
  const loanId = computed(() => Number(route.params.loanId as string));
  const loanQuery = useLoanQuery(loanId, isEdit);
  const createLoanMutation = useCreateLoanMutation();
  const updateLoanMutation = useUpdateLoanMutation();
  const banksQuery = useBanksListQuery();
  const createBankMutation = useCreateBankMutation();

  // ------------------------------------ ZAMIANA ZAKUPÓW NA KREDYT (PurchasesView / PurchasesCurrentView) ------------------------------------
  const purchaseIds = computed<number[]>(() => {
    const raw = route.params.purchaseIds;
    const value = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : null;
    if (!value) return [];
    return value
      .split(',')
      .map(Number)
      .filter(id => !isNaN(id) && id > 0);
  });
  const isConvertMode = computed<boolean>(() => purchaseIds.value.length > 0);
  const purchasesDraftQuery = useLoanFromPurchasesDraftQuery(
    purchaseIds,
    computed(() => isConvertMode.value)
  );
  const convertPurchasesToLoanMutation = useConvertPurchasesToLoanMutation();
  /** Backend: warning zawierający ten fragment oznacza, że submit zostanie odrzucony (400) — gasimy przycisk zapisu wcześniej. */
  const hasBlockingWarning = computed(() =>
    (purchasesDraftQuery.data.value?.warnings ?? []).some(w => w.includes('zostanie odrzucona'))
  );
  const selectedPurchasesSum = computed(() =>
    (purchasesDraftQuery.data.value?.purchases ?? []).reduce((sum, p) => sum + Number(p.amount), 0)
  );

  // ------------------------------------ PROPOZYCJA KREDYTU Z E-MAILA (przegląd/akceptacja) ------------------------------------
  const proposalId = computed<number | null>(() =>
    route.params.proposalId ? Number(route.params.proposalId as string) : null
  );
  const proposalQuery = useLoanProposalQuery(
    proposalId,
    computed(() => proposalId.value !== null)
  );
  const acceptLoanProposalMutation = useAcceptLoanProposalMutation();
  const ignoreLoanProposalMutation = useIgnoreLoanProposalMutation();
  const showIgnoreProposalDialog = ref<boolean>(false);

  const toast = useToast();
  const selectedUser = ref<UserName | null>();
  const selectedBank = ref<Bank | null>();

  // Bez uprawnienia READ_ALL użytkownik może wybrać (i widzieć) tylko siebie — pole jest wtedy zablokowane.
  const canSelectAnyUser = computed(() => authorizationStore.hasAccessFinanceLoanReadAll);
  const userSelectOptions = computed(() =>
    canSelectAnyUser.value ? userStore.userNames : userStore.loggedUserName ? [userStore.loggedUserName] : []
  );

  /** Zwraca użytkownika do ustawienia w formularzu — bez READ_ALL zawsze wymusza zalogowanego użytkownika. */
  function resolveSelectedUser(idUser: number): UserName | null {
    if (!canSelectAnyUser.value) {
      const loggedUser = userStore.loggedUserName;
      loan.value.idUser = loggedUser ? loggedUser.id : 0;
      return loggedUser;
    }
    return userStore.getUserName(idUser);
  }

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
    otherInfo: '',
    installmentList: [],
  });

  /** Różnica kwoty kredytu względem sumy zaznaczonych zakupów (tolerancja backendu: 0,01 zł) — tylko w trybie konwersji. */
  const amountDiffFromSelectedPurchases = computed(() =>
    Number((loan.value.amount - selectedPurchasesSum.value).toFixed(2))
  );

  const btnShowBusy = ref<boolean>(false);
  const btnSaveDisabled = ref<boolean>(false);

  const isSaveBtnDisabled = computed(() => {
    return (
      loanQuery.isFetching.value ||
      proposalQuery.isFetching.value ||
      purchasesDraftQuery.isFetching.value ||
      userStore.loadingUserNames ||
      userStore.loadingLoggedUserName ||
      banksQuery.isFetching.value ||
      btnSaveDisabled.value ||
      (isConvertMode.value && hasBlockingWarning.value)
    );
  });
  //
  //------------------------------------------------------SAVE-----------------------------------------
  //
  function saveLoan() {
    submitted.value = true;
    if (isConvertMode.value) {
      convertFromPurchases();
    } else if (proposalId.value !== null) {
      acceptProposal();
    } else if (isEdit.value) {
      editLoan();
    } else {
      newLoan();
    }
  }

  //
  //---------------------------------------------------------NEW LOAN----------------------------------------------
  //
  async function newLoan() {
    console.log('newLoan()');
    if (isNotValid()) {
      showError('Uzupełnij brakujące elementy');
    } else {
      btnSaveDisabled.value = true;
      btnShowBusy.value = true;
      createLoanMutation
        .mutateAsync(loan.value)
        .then(() => {
          toast.add({
            severity: 'success',
            summary: 'Potwierdzenie',
            detail: 'Zapisano kredyt: ' + loan.value?.name,
            life: 3000,
          });
          setTimeout(() => {
            router.push({ name: 'Loans' });
          }, 3000);
        })
        .catch(() => {
          toast.add({
            severity: 'error',
            summary: 'Błąd',
            detail: 'Błąd podczas zapisywania kredytu',
            life: 3000,
          });
        })
        .finally(() => {
          btnSaveDisabled.value = false;
          btnShowBusy.value = false;
        });
    }
  }

  //
  //-----------------------------------------------------EDIT LOAN------------------------------------------------
  //
  function editLoan() {
    if (isNotValid()) {
      showError('Uzupełnij brakujące elementy');
    } else {
      btnSaveDisabled.value = true;
      btnShowBusy.value = true;
      console.log('editLoan()');
      updateLoanMutation
        .mutateAsync(loan.value)
        .then(() => {
          toast.add({
            severity: 'success',
            summary: 'Potwierdzenie',
            detail: 'Zaaktualizowano kredyt: ' + loan.value?.name,
            life: 3000,
          });
          setTimeout(() => {
            router.push({ name: 'Loans' });
          }, 3000);
        })
        .catch((reason: AxiosError) => {
          toast.add({
            severity: 'error',
            summary: reason?.message,
            detail: 'Błąd podczas aktualizacji kredytu: ' + loan.value?.name,
            life: 3000,
          });
        })
        .finally(() => {
          btnSaveDisabled.value = false;
          btnShowBusy.value = false;
        });
    }
  }

  //
  //---------------------------------------------ZAAKCEPTUJ PROPOZYCJĘ KREDYTU-------------------------------------
  //
  async function acceptProposal() {
    if (proposalId.value === null) return;
    if (isNotValid()) {
      showError('Uzupełnij brakujące elementy');
    } else {
      btnSaveDisabled.value = true;
      btnShowBusy.value = true;
      acceptLoanProposalMutation
        .mutateAsync({ proposalId: proposalId.value, loan: loan.value })
        .then(() => {
          toast.add({
            severity: 'success',
            summary: 'Potwierdzenie',
            detail: 'Zapisano kredyt: ' + loan.value?.name,
            life: 3000,
          });
          setTimeout(() => {
            router.push({ name: 'LoanProposals' });
          }, 3000);
        })
        .catch((reason: AxiosError) => {
          toast.add({
            severity: 'error',
            summary: reason?.message,
            detail: 'Błąd podczas zapisywania kredytu z propozycji',
            life: 3000,
          });
        })
        .finally(() => {
          btnSaveDisabled.value = false;
          btnShowBusy.value = false;
        });
    }
  }

  async function submitIgnoreProposal() {
    if (proposalId.value === null) return;
    await ignoreLoanProposalMutation
      .mutateAsync(proposalId.value)
      .then(() => {
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: 'Odrzucono propozycję',
          life: 3000,
        });
        router.push({ name: 'LoanProposals' });
      })
      .catch((reason: AxiosError) => {
        toast.add({
          severity: 'error',
          summary: reason?.message,
          detail: 'Błąd podczas odrzucania propozycji',
          life: 5000,
        });
      });
    showIgnoreProposalDialog.value = false;
  }

  //
  //---------------------------------------------ZAMIANA ZAKUPÓW NA KREDYT-------------------------------------
  //
  async function convertFromPurchases() {
    console.log('convertFromPurchases()');
    if (isNotValid()) {
      showError('Uzupełnij brakujące elementy');
    } else {
      btnSaveDisabled.value = true;
      btnShowBusy.value = true;
      convertPurchasesToLoanMutation
        .mutateAsync({ purchaseIds: purchaseIds.value, loan: loan.value })
        .then(() => {
          toast.add({
            severity: 'success',
            summary: 'Potwierdzenie',
            detail: 'Zamieniono zakupy na kredyt: ' + loan.value?.name,
            life: 3000,
          });
          setTimeout(() => {
            router.push({ name: 'Loans' });
          }, 3000);
        })
        .catch((reason: AxiosError) => {
          toast.add({
            severity: 'error',
            summary: reason?.message,
            detail:
              (reason?.response?.data as { message: string })?.message ?? 'Błąd podczas zamiany zakupów na kredyt',
            life: 5000,
          });
        })
        .finally(() => {
          btnSaveDisabled.value = false;
          btnShowBusy.value = false;
        });
    }
  }

  watch(
    () => loanQuery.data.value,
    data => {
      if (data) {
        loan.value = cloneLoan(data);
        selectedBank.value = loan.value.bank;
        selectedUser.value = resolveSelectedUser(loan.value.idUser);
      }
    },
    // `immediate`: kredyt bywa już w cache (np. wejście ze strony harmonogramu) - wtedy dane się nie zmieniają
    // i bez tego formularz zostałby pusty.
    { immediate: true }
  );

  // Backend nie zwraca dla propozycji pełnego obiektu Bank — tylko dopasowane bankId (patrz loanProposalsApi.ts).
  // Dopasowujemy je do listy banków, gdy tylko obie części danych są już załadowane (kolejność może być dowolna).
  function resolveProposalBankIfNeeded() {
    const data = proposalQuery.data.value;
    const banks = banksQuery.data.value;
    if (data?.bankId && banks && !loan.value.bank) {
      const matchedBank = banks.find(bank => bank.id === data.bankId) ?? null;
      loan.value.bank = matchedBank;
      selectedBank.value = matchedBank;
    }
  }

  watch(
    () => proposalQuery.data.value,
    data => {
      if (data) {
        loan.value = mapLoanProposalToLoanDraft(data);
        selectedBank.value = loan.value.bank;
        selectedUser.value = resolveSelectedUser(loan.value.idUser);
        resolveProposalBankIfNeeded();
      }
    }
  );

  watch(() => banksQuery.data.value, resolveProposalBankIfNeeded);

  watch(
    () => purchasesDraftQuery.data.value,
    data => {
      if (data) {
        loan.value = mapPurchasesDraftToLoanDraft(data);
        selectedBank.value = loan.value.bank;
        selectedUser.value = resolveSelectedUser(loan.value.idUser);
      }
    }
  );

  //---------------------------------------MOUNTED------------------------------------------------
  onMounted(async () => {
    console.log('onMounted GET');
    btnSaveDisabled.value = true;
    await Promise.all([
      userStore.userNames.length === 0 ? userStore.getUserNamesFromDb() : Promise.resolve(),
      userStore.loggedUserName ? Promise.resolve() : userStore.getLoggedUserNameFromDb(),
    ]);
    isEdit.value = route.params.isEdit === 'true';
    if (isEdit.value === false) {
      console.log('onMounted NEW LOAN');
      if (!isConvertMode.value && proposalId.value === null) {
        selectedUser.value = resolveSelectedUser(loan.value.idUser);
      }
    } else if (loanQuery.data.value) {
      // Dane z cache wypełniły formularz przed wczytaniem listy użytkowników - uzupełnij osobę.
      selectedUser.value = resolveSelectedUser(loan.value.idUser);
    }
    btnSaveDisabled.value = false;
  });

  //
  //------------------------------------------ERROR
  //
  const submitted = ref(false);

  const showError = (msg: string) => {
    toast.add({
      severity: 'error',
      summary: 'Error Message',
      detail: msg,
      life: 3000,
    });
  };
  const isNotValid = () => {
    return (
      showErrorName() ||
      showErrorUser() ||
      showErrorBank() ||
      showErrorNumber() ||
      showErrorAmount() ||
      showErrorAccountNumber() ||
      showErrorInstallmentAmount() ||
      showErrorFirstDate() ||
      showErrorDate()
    );
  };
  const showErrorName = () => {
    return submitted.value && loan.value.name.length === 0;
  };
  const showErrorUser = () => {
    return submitted.value && loan.value.idUser === 0;
  };
  const showErrorBank = () => {
    return submitted.value && !loan.value.bank;
  };
  const showErrorNumber = () => {
    return submitted.value && loan.value.loanNumber.length === 0;
  };
  const showErrorAmount = () => {
    return submitted.value && loan.value.amount <= 0;
  };
  const showErrorInstallmentAmount = () => {
    return submitted.value && loan.value.installmentAmount <= 0;
  };
  const showErrorAccountNumber = () => {
    //todo zrobić regex
    return submitted.value && loan.value.accountNumber.length === 0;
  };
  const showErrorDate = () => {
    return submitted.value && !loan.value.date;
  };
  const showErrorFirstDate = () => {
    return submitted.value && !loan.value.firstPaymentDate;
  };

  //
  //----------------------------------------------NEW BANK-------------------------------
  //
  const showNewBankModal = ref<boolean>(false);

  async function newBank(bank: Bank) {
    showNewBankModal.value = false;
    await createBankMutation
      .mutateAsync(bank)
      .then(() => {
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: 'Dodano bank: ' + bank.name,
          life: 3000,
        });
      })
      .catch((reason: AxiosError) => {
        console.error(reason);
        toast.add({
          severity: 'error',
          summary: 'Błąd podczas dodawania banku.',
          detail: (reason?.response?.data as { message: string }).message,
          life: 5000,
        });
      });
  }

  const ptFieldInputText = {
    root: {
      class:
        'w-full rounded-lg border border-surface-300 bg-surface-0 text-surface-900 placeholder:text-surface-500 ' +
        'enabled:focus:border-primary enabled:focus:shadow-none enabled:focus:ring-0 ' +
        'dark:border-surface-600 dark:bg-surface-950 dark:text-surface-0 dark:placeholder:text-surface-400',
    },
  };

  const ptSelectInField = {
    root: {
      class: 'flex-1 rounded-none border-0 shadow-none',
    },
    label: {
      class: 'border-0 bg-transparent text-surface-900 dark:text-surface-0',
    },
    dropdown: {
      class: 'shrink-0 border-0 bg-transparent px-3 text-surface-500 dark:text-surface-400',
    },
  };

  const ptDatePickerField = {
    root: {
      class: 'w-full',
    },
    pcInputText: {
      root: {
        class:
          'w-full rounded-lg border border-surface-300 bg-surface-0 text-surface-900 ' +
          'enabled:focus:border-primary enabled:focus:shadow-none enabled:focus:ring-0 ' +
          'dark:border-surface-600 dark:bg-surface-950 dark:text-surface-0',
      },
    },
  };

  const ptInputNumberAmount = {
    root: {
      class: 'min-w-0 flex-1 rounded-none border-0 bg-transparent shadow-none',
    },
    pcInputText: {
      root: {
        class:
          'w-full border-0 bg-transparent text-surface-900 shadow-none ' +
          'enabled:focus:border-transparent enabled:focus:shadow-none enabled:focus:ring-0 ' +
          'dark:border-surface-600 dark:bg-surface-950 dark:text-surface-0 dark:placeholder:text-surface-400',
      },
    },
  };

  const ptInputMaskField = {
    root: {
      class:
        'w-full rounded-lg border border-surface-300 bg-surface-0 text-surface-900 placeholder:text-surface-500 ' +
        'enabled:focus:border-primary enabled:focus:shadow-none enabled:focus:ring-0 ' +
        'dark:border-surface-600 dark:bg-surface-950 dark:text-surface-0 dark:placeholder:text-surface-400',
    },
  };

  const ptTextareaField = {
    root: {
      class:
        'w-full min-h-32 resize-y rounded-lg border border-surface-300 bg-surface-0 py-3 text-surface-900 ' +
        'placeholder:text-surface-500 enabled:focus:border-primary enabled:focus:shadow-none enabled:focus:ring-0 ' +
        'dark:border-surface-600 dark:bg-surface-950 dark:text-surface-0 dark:placeholder:text-surface-400',
    },
  };
</script>

<template>
  <AddBankDialog v-model:visible="showNewBankModal" @save="newBank" @cancel="showNewBankModal = false" />

  <ConfirmationDialog
    v-model:visible="showIgnoreProposalDialog"
    msg="Czy chcesz odrzucić tę propozycję?"
    label="Odrzuć"
    @save="submitIgnoreProposal"
    @cancel="showIgnoreProposalDialog = false"
  />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="min-h-0 w-full bg-surface-100 px-4 py-6 dark:bg-surface-950 sm:py-8">
      <form class="mx-auto max-w-4xl" @submit.stop.prevent="saveLoan">
        <div
          class="rounded-xl border border-surface-200 bg-surface-0 p-6 shadow-xs dark:border-surface-700 dark:bg-surface-800 dark:shadow-none sm:p-8"
        >
          <div class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <h1
              class="min-w-0 flex-1 text-left text-2xl font-medium tracking-tight text-surface-900 dark:text-surface-0 sm:text-3xl"
            >
              {{
                isConvertMode
                  ? 'Zamiana zakupów na kredyt'
                  : proposalId !== null
                    ? 'Przegląd propozycji kredytu'
                    : isEdit
                      ? `Edycja kredytu: ${loan?.name}`
                      : 'Nowy kredyt'
              }}
            </h1>
            <div class="flex shrink-0 items-center gap-2 sm:justify-end">
              <OfficeIconButton
                :title="
                  isConvertMode
                    ? 'Powrót do listy zakupów'
                    : proposalId !== null
                      ? 'Powrót do propozycji z e-maila'
                      : 'Powrót do listy kredytów'
                "
                class="text-orange-500"
                @click="
                  () =>
                    isConvertMode
                      ? $router.back()
                      : $router.push({ name: proposalId !== null ? 'LoanProposals' : 'Loans' })
                "
              >
                <template #icon>
                  <CalendarDaysIcon aria-hidden="true" />
                </template>
              </OfficeIconButton>
            </div>
          </div>

          <div v-if="isConvertMode" class="mb-6">
            <FormSectionCard title="Zakupy do zamiany na kredyt" :icon="ShoppingCartIcon">
              <div
                v-if="purchasesDraftQuery.isFetching.value"
                class="flex items-center gap-2 text-sm text-surface-500 dark:text-surface-400"
              >
                <i class="pi pi-spin pi-spinner" aria-hidden="true" />
                Wczytywanie podglądu...
              </div>
              <template v-else-if="purchasesDraftQuery.data.value">
                <ul class="flex flex-col gap-1 text-sm">
                  <li
                    v-for="p in purchasesDraftQuery.data.value.purchases"
                    :key="p.id"
                    class="flex items-center justify-between gap-3 text-surface-700 dark:text-surface-300"
                  >
                    <span class="min-w-0 truncate">{{ p.name }}</span>
                    <span class="shrink-0 font-medium tabular-nums">{{ UtilsService.formatCurrency(p.amount) }}</span>
                  </li>
                </ul>
                <div
                  class="mt-3 flex items-center justify-between gap-3 border-t border-surface-200 pt-3 text-sm font-semibold text-surface-900 dark:border-surface-700 dark:text-surface-0"
                >
                  <span>Razem</span>
                  <span class="tabular-nums">{{ UtilsService.formatCurrency(selectedPurchasesSum) }}</span>
                </div>
                <ul
                  v-if="purchasesDraftQuery.data.value.warnings.length > 0"
                  class="mt-4 flex flex-col gap-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <li
                    v-for="(warning, idx) in purchasesDraftQuery.data.value.warnings"
                    :key="idx"
                    class="flex items-start gap-2"
                  >
                    <ExclamationTriangleIcon class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{{ warning }}</span>
                  </li>
                </ul>
              </template>
            </FormSectionCard>
          </div>

          <div v-if="!isConvertMode && proposalId !== null && proposalQuery.data.value" class="mb-6">
            <FormSectionCard title="Źródło propozycji" :icon="EnvelopeIcon">
              <dl class="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                <div>
                  <dt class="text-surface-500 dark:text-surface-400">Temat</dt>
                  <dd class="text-surface-800 dark:text-surface-200">{{ proposalQuery.data.value.sourceSubject }}</dd>
                </div>
                <div>
                  <dt class="text-surface-500 dark:text-surface-400">Od</dt>
                  <dd class="text-surface-800 dark:text-surface-200">
                    {{ proposalQuery.data.value.originalSenderEmail ?? proposalQuery.data.value.sourceEmailFrom }}
                  </dd>
                  <dd
                    v-if="
                      proposalQuery.data.value.originalSenderEmail &&
                      proposalQuery.data.value.sourceEmailFrom &&
                      proposalQuery.data.value.originalSenderEmail !== proposalQuery.data.value.sourceEmailFrom
                    "
                    class="text-xs text-surface-500 dark:text-surface-400"
                  >
                    przekazano z: {{ proposalQuery.data.value.sourceEmailFrom }}
                  </dd>
                </div>
                <div>
                  <dt class="text-surface-500 dark:text-surface-400">Otrzymano</dt>
                  <dd class="text-surface-800 dark:text-surface-200">
                    {{ UtilsService.formatDateToString(proposalQuery.data.value.receivedAt) }}
                  </dd>
                </div>
              </dl>
            </FormSectionCard>
          </div>

          <div class="flex flex-col gap-6">
            <FormSectionCard title="Informacje ogólne" :icon="InformationCircleIcon">
              <div class="flex flex-col gap-5">
                <div class="flex flex-col gap-2">
                  <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-name">Nazwa</label>
                  <InputText
                    id="loan-name"
                    v-model="loan.name"
                    maxlength="50"
                    :pt="ptFieldInputText"
                    :class="{ 'p-invalid': showErrorName() }"
                  />
                  <small class="min-h-5 text-sm text-red-600 dark:text-red-400">{{
                    showErrorName() ? 'Pole jest wymagane.' : '\u00a0'
                  }}</small>
                </div>

                <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-user"
                      >Wybierz użytkownika</label
                    >
                    <div
                      class="flex min-h-11 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-900"
                      :class="{ 'border-red-500 dark:border-red-400': showErrorUser() }"
                    >
                      <div
                        class="flex shrink-0 items-center border-r border-surface-300 px-3 text-surface-500 dark:border-surface-600 dark:text-surface-400"
                      >
                        <UserIcon class="h-5 w-5" aria-hidden="true" />
                      </div>
                      <Select
                        id="loan-user"
                        v-model="selectedUser"
                        data-key="id"
                        :pt="ptSelectInField"
                        :options="userSelectOptions"
                        :option-label="user => user.firstName + ' ' + user.lastName"
                        placeholder="Wybierz użytkownika"
                        :loading="userStore.loadingUserNames || userStore.loadingLoggedUserName"
                        :disabled="!canSelectAnyUser"
                        @change="loan.idUser = selectedUser ? selectedUser.id : 0"
                      />
                    </div>
                    <small class="min-h-5 text-sm text-red-600 dark:text-red-400">{{
                      showErrorUser() ? 'Pole jest wymagane.' : '\u00a0'
                    }}</small>
                  </div>

                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-bank">Wybierz bank</label>
                    <div class="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                      <div
                        class="flex min-h-11 min-w-0 flex-1 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-900"
                        :class="{ 'border-red-500 dark:border-red-400': showErrorBank() }"
                      >
                        <div
                          class="flex shrink-0 items-center border-r border-surface-300 px-3 text-surface-500 dark:border-surface-600 dark:text-surface-400"
                        >
                          <BuildingLibraryIcon class="h-5 w-5" aria-hidden="true" />
                        </div>
                        <Select
                          id="loan-bank"
                          v-model="selectedBank"
                          data-key="id"
                          :pt="ptSelectInField"
                          :options="banksQuery.data.value ?? []"
                          option-label="name"
                          placeholder="Wybierz bank"
                          :loading="banksQuery.isFetching.value"
                          @change="loan.bank = selectedBank ? selectedBank : null"
                        />
                      </div>
                      <OfficeIconButton
                        title="Dodaj bank"
                        :icon="banksQuery.isFetching.value ? 'pi pi-spin pi-spinner' : 'pi pi-plus'"
                        class="text-orange-500"
                        @click="showNewBankModal = true"
                      />
                    </div>
                    <small class="min-h-5 text-sm text-red-600 dark:text-red-400">{{
                      showErrorBank() ? 'Pole jest wymagane.' : '\u00a0'
                    }}</small>
                  </div>
                </div>

                <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-number"
                      >Numer kredytu</label
                    >
                    <InputText
                      id="loan-number"
                      v-model="loan.loanNumber"
                      maxlength="50"
                      :pt="ptFieldInputText"
                      :class="{ 'p-invalid': showErrorNumber() }"
                    />
                    <small class="min-h-5 text-sm text-red-600 dark:text-red-400">{{
                      showErrorNumber() ? 'Pole jest wymagane.' : '\u00a0'
                    }}</small>
                  </div>
                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-date">Z dnia</label>
                    <DatePicker
                      id="loan-date"
                      v-model="loan.date"
                      :pt="ptDatePickerField"
                      show-icon
                      date-format="yy-mm-dd"
                      :invalid="showErrorDate()"
                    />
                    <small class="min-h-5 text-sm text-red-600 dark:text-red-400">{{
                      showErrorDate() ? 'Pole jest wymagane.' : '\u00a0'
                    }}</small>
                  </div>
                </div>
              </div>
            </FormSectionCard>

            <FormSectionCard title="Szczegóły kredytu" :icon="CalculatorIcon">
              <div class="flex flex-col gap-5">
                <div class="grid grid-cols-1 gap-5 xl:grid-cols-3">
                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-amount"
                      >Kwota kredytu</label
                    >
                    <div
                      class="flex min-h-11 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-900"
                      :class="{ 'border-red-500 dark:border-red-400': showErrorAmount() }"
                    >
                      <div
                        class="flex shrink-0 items-center border-r border-surface-300 px-3 text-surface-500 dark:border-surface-600 dark:text-surface-400"
                      >
                        <BanknotesIcon class="h-5 w-5" aria-hidden="true" />
                      </div>
                      <InputNumber
                        id="loan-amount"
                        v-model="loan.amount"
                        :pt="ptInputNumberAmount"
                        input-class="w-full"
                        :invalid="showErrorAmount()"
                        :min-fraction-digits="2"
                        :max-fraction-digits="2"
                        mode="currency"
                        currency="PLN"
                        locale="pl-PL"
                        @focus="UtilsService.selectText"
                      />
                    </div>
                    <small
                      class="min-h-5 text-sm"
                      :class="
                        showErrorAmount()
                          ? 'text-red-600 dark:text-red-400'
                          : isConvertMode && amountDiffFromSelectedPurchases !== 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-surface-500 dark:text-surface-400'
                      "
                      >{{
                        showErrorAmount()
                          ? 'Pole jest wymagane.'
                          : isConvertMode && amountDiffFromSelectedPurchases !== 0
                            ? `Różnica względem sumy zaznaczonych zakupów: ${UtilsService.formatCurrency(amountDiffFromSelectedPurchases)}`
                            : ' '
                      }}</small
                    >
                  </div>

                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-cost">Koszt kredytu</label>
                    <div
                      class="flex min-h-11 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-900"
                    >
                      <div
                        class="flex shrink-0 items-center border-r border-surface-300 px-3 text-surface-500 dark:border-surface-600 dark:text-surface-400"
                      >
                        <CreditCardIcon class="h-5 w-5" aria-hidden="true" />
                      </div>
                      <InputNumber
                        id="loan-cost"
                        v-model="loan.loanCost"
                        :pt="ptInputNumberAmount"
                        input-class="w-full"
                        :min-fraction-digits="2"
                        :max-fraction-digits="2"
                        mode="currency"
                        currency="PLN"
                        locale="pl-PL"
                        @focus="UtilsService.selectText"
                      />
                    </div>
                    <small class="min-h-5 text-sm text-surface-500 dark:text-surface-400">&nbsp;</small>
                  </div>

                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-installments"
                      >Ilość rat</label
                    >
                    <InputNumber
                      id="loan-installments"
                      v-model="loan.numberOfInstallments"
                      :pt="ptFieldInputText"
                      mode="decimal"
                      show-buttons
                      :min="1"
                      :max="84"
                      :disabled="isEdit"
                    />
                    <small class="min-h-5 text-sm text-surface-500 dark:text-surface-400">&nbsp;</small>
                  </div>
                </div>

                <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-installment-amount"
                      >Kwota raty</label
                    >
                    <div
                      class="flex min-h-11 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-900"
                      :class="{ 'border-red-500 dark:border-red-400': showErrorInstallmentAmount() }"
                    >
                      <div
                        class="flex shrink-0 items-center border-r border-surface-300 px-3 text-surface-500 dark:border-surface-600 dark:text-surface-400"
                      >
                        <BanknotesIcon class="h-5 w-5" aria-hidden="true" />
                      </div>
                      <InputNumber
                        id="loan-installment-amount"
                        v-model="loan.installmentAmount"
                        :pt="ptInputNumberAmount"
                        input-class="w-full"
                        :invalid="showErrorInstallmentAmount()"
                        :min-fraction-digits="2"
                        :max-fraction-digits="2"
                        :disabled="isEdit"
                        mode="currency"
                        currency="PLN"
                        locale="pl-PL"
                        @focus="UtilsService.selectText"
                      />
                    </div>
                    <small class="min-h-5 text-sm text-red-600 dark:text-red-400">{{
                      showErrorInstallmentAmount() ? 'Pole jest wymagane.' : '\u00a0'
                    }}</small>
                  </div>

                  <div class="flex flex-col gap-2">
                    <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-first-date"
                      >Data pierwszej raty</label
                    >
                    <DatePicker
                      id="loan-first-date"
                      v-model="loan.firstPaymentDate"
                      :pt="ptDatePickerField"
                      :invalid="showErrorFirstDate()"
                      show-icon
                      date-format="yy-mm-dd"
                      :disabled="isEdit"
                    />
                    <small class="min-h-5 text-sm text-red-600 dark:text-red-400">{{
                      showErrorFirstDate() ? 'Pole jest wymagane.' : '\u00a0'
                    }}</small>
                  </div>
                </div>

                <div class="flex flex-col gap-2">
                  <label class="text-sm text-surface-600 dark:text-surface-400" for="loan-account">Nr konta</label>
                  <InputMask
                    id="loan-account"
                    v-model="loan.accountNumber"
                    :pt="ptInputMaskField"
                    :class="{ 'p-invalid': showErrorAccountNumber() }"
                    mask="99 9999 9999 9999 9999 9999 9999"
                  />
                  <small class="min-h-5 text-sm text-red-600 dark:text-red-400">{{
                    showErrorAccountNumber() ? 'Pole jest wymagane.' : '\u00a0'
                  }}</small>
                </div>
              </div>
            </FormSectionCard>

            <FormSectionCard title="Dodatkowe informacje" :icon="DocumentTextIcon">
              <Textarea id="loan-other-info" v-model="loan.otherInfo" :pt="ptTextareaField" rows="5" auto-resize />
            </FormSectionCard>
          </div>

          <div class="mt-8 flex justify-end gap-3">
            <OfficeButton
              v-if="!isConvertMode && proposalId !== null"
              text="odrzuć propozycję"
              btn-type="office-regular"
              type="button"
              :btn-disabled="isSaveBtnDisabled"
              @click="showIgnoreProposalDialog = true"
            />
            <OfficeButton
              :text="isConvertMode ? 'zamień na kredyt' : 'zapisz'"
              btn-type="office-save"
              type="submit"
              :loading="btnShowBusy"
              :btn-disabled="isSaveBtnDisabled"
            />
          </div>
        </div>
      </form>
    </div>
  </MainPageShell>
</template>

<style scoped></style>
