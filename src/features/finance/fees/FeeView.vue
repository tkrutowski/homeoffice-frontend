<script setup lang="ts">
  import { computed, onMounted, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import AddFirmDialog from '@/components/share/AddFirmDialog.vue';
  import NamedEntityAutoComplete from '@/features/finance/_shared/NamedEntityAutoComplete.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { ptDatePickerField, ptFieldInputText, ptTextareaField } from '@/config/formFieldPt';
  import type { Firm } from '@/types/Firm';
  import type { UserName } from '@/types/User';
  import { useUsersStore } from '@/stores/users';
  import { useFirmsStore } from '@/stores/firms';
  import { useAuthorizationStore } from '@/stores/authorization';
  import type { Fee, FeeFrequency } from '@/features/finance/fees/types';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import { useFeeFrequencyTypesQuery, useFeeQuery } from '@/features/finance/fees/queries/useFeesQueries';
  import { useCreateFeeMutation, useUpdateFeeMutation } from '@/features/finance/fees/queries/useFeesMutations';
  import { cloneFee } from '@/features/finance/_shared/cloneEntities';

  /**
   * Formularz opłaty: nowa (`Fee`, isEdit=false), edycja (isEdit=true), kopia (`?copyFromId=` - dane źródła bez id
   * i rat). Pola: nazwa, firma (z „＋ Dodaj firmę”), jak często (pigułki z `GET /fee/frequency`), kwota JEDNEJ wpłaty,
   * liczba wpłat, daty, osoba; ramka „Harmonogram” - podgląd N × kwota, razem i terminy (co `frequencyNumber`
   * miesięcy od pierwszej wpłaty; raty generuje backend przy zapisie). Nr umowy, nr konta i informacje w zwijanej
   * sekcji. W edycji częstotliwość, liczba wpłat, kwota i pierwsza wpłata zablokowane. Telefon: meta `mobileFormPage`.
   */
  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const userStore = useUsersStore();
  const firmStore = useFirmsStore();
  const authorizationStore = useAuthorizationStore();
  const frequencyQuery = useFeeFrequencyTypesQuery();
  const frequencies = computed<FeeFrequency[]>(() => frequencyQuery.data.value ?? []);
  const createFeeMutation = useCreateFeeMutation();
  const updateFeeMutation = useUpdateFeeMutation();

  const fee = ref<Fee>({
    id: 0,
    firm: null,
    idUser: 0,
    name: '',
    amount: 0,
    date: null,
    feeNumber: '',
    accountNumber: '',
    firstPaymentDate: null,
    numberOfPayments: 1,
    feeStatus: PaymentStatus.TO_PAY,
    feeFrequency: null,
    otherInfo: '',
    installmentList: [],
  });
  const selectedFirm = ref<Firm | null>(null);
  watch(selectedFirm, firm => (fee.value.firm = firm));

  // ===== Tryb =====
  const isEdit = computed(() => route.params.isEdit === 'true');
  const copyFromId = computed(() => {
    const value = route.query.copyFromId;
    return value ? Number(value as string) : null;
  });
  const isCopy = computed(() => copyFromId.value !== null);
  const feeId = computed(() => copyFromId.value ?? Number(route.params.feeId as string));
  const title = computed(() => (isEdit.value ? 'Edycja opłaty' : isCopy.value ? 'Nowa opłata (kopia)' : 'Nowa opłata'));

  // ===== Osoba =====
  const canSelectAnyUser = computed(() => authorizationStore.hasAccessFinanceFeeReadAll);
  const myId = computed(() => userStore.loggedUserName?.id ?? 0);
  const personOptions = computed(() => {
    if (!canSelectAnyUser.value) return [];
    const others = userStore.userNames
      .filter((u: UserName) => u.id !== myId.value)
      .map((u: UserName) => ({ id: u.id, label: u.firstName || u.lastName }));
    return [{ id: myId.value, label: 'Ja' }, ...others];
  });
  function ensureOwner() {
    if (!canSelectAnyUser.value || fee.value.idUser === 0) fee.value.idUser = myId.value;
  }

  // ===== Dane =====
  const feeQuery = useFeeQuery(feeId, () => isEdit.value || isCopy.value);
  // `immediate`: opłata bywa już w cache (wejście z listy / harmonogramu) - bez tego formularz zostałby pusty.
  watch(
    () => feeQuery.data.value,
    data => {
      if (!data) return;
      const cloned = cloneFee(data);
      // Kopia: nowa opłata (id 0) bez rat - backend wygeneruje je od nowa.
      fee.value = isCopy.value ? { ...cloned, id: 0, installmentList: [], feeStatus: PaymentStatus.TO_PAY } : cloned;
      selectedFirm.value = fee.value.firm;
      ensureOwner();
    },
    { immediate: true }
  );
  const copySourceName = computed(() => (isCopy.value ? (feeQuery.data.value?.name ?? '') : ''));

  const loadingDictionaries = ref(true);
  onMounted(async () => {
    await Promise.all([
      userStore.userNames.length === 0 ? userStore.getUserNamesFromDb() : Promise.resolve(),
      userStore.loggedUserName ? Promise.resolve() : userStore.getLoggedUserNameFromDb(),
      firmStore.firms.length === 0 ? firmStore.getFirmsFromDb() : Promise.resolve(),
    ]);
    ensureOwner();
    loadingDictionaries.value = false;
  });

  // ===== Firma =====
  const showNewFirmModal = ref(false);
  const newFirmName = ref('');
  function openAddFirm(text: string) {
    newFirmName.value = text;
    showNewFirmModal.value = true;
  }
  async function newFirm(firm: Firm) {
    showNewFirmModal.value = false;
    try {
      await firmStore.addFirmDb(firm);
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

  // ===== Podgląd harmonogramu =====
  const scheduleDates = computed(() => {
    const first = fee.value.firstPaymentDate;
    const n = Number(fee.value.numberOfPayments) || 0;
    const step = fee.value.feeFrequency?.frequencyNumber ?? 0;
    if (!first || n < 1 || step < 1) return [];
    return Array.from(
      { length: n },
      (_, k) => new Date(first.getFullYear(), first.getMonth() + k * step, first.getDate())
    );
  });
  const scheduleTotal = computed(() => (Number(fee.value.numberOfPayments) || 0) * (Number(fee.value.amount) || 0));
  const shortDate = (d: Date) => d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });
  const scheduleDatesText = computed(() => {
    const dates = scheduleDates.value;
    if (dates.length === 0) return '';
    if (dates.length <= 4) return dates.map(shortDate).join(', ');
    return `${shortDate(dates[0])}, ${shortDate(dates[1])} … ${shortDate(dates[dates.length - 1])}`;
  });
  const paymentsLabel = (n: number) =>
    n === 1 ? '1 wpłata' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} wpłaty` : `${n} wpłat`;

  // ===== Walidacja i zapis =====
  const submitted = ref(false);
  const errors = computed(() => ({
    name: fee.value.name.trim().length === 0,
    user: !fee.value.idUser,
    firm: !fee.value.firm,
    frequency: !fee.value.feeFrequency,
    number: fee.value.feeNumber.trim().length === 0,
    amount: !(fee.value.amount > 0),
    account: fee.value.accountNumber.trim().length === 0,
    date: !fee.value.date,
    firstDate: !fee.value.firstPaymentDate,
  }));
  const showError = (key: keyof typeof errors.value) => submitted.value && errors.value[key];
  /** Zwijana sekcja (nr umowy, nr konta) - rozwijana po próbie zapisu, gdy jej pola mają błąd. */
  const moreOpen = ref(false);
  const saving = ref(false);
  const busy = computed(
    () =>
      saving.value ||
      loadingDictionaries.value ||
      frequencyQuery.isPending.value ||
      ((isEdit.value || isCopy.value) && feeQuery.isPending.value)
  );

  function goBack() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Fees' });
  }

  async function save() {
    submitted.value = true;
    if (Object.values(errors.value).some(Boolean)) {
      if (errors.value.number || errors.value.account) moreOpen.value = true;
      toast.add({ severity: 'error', summary: 'Uzupełnij brakujące pola', life: 3000 });
      return;
    }
    saving.value = true;
    const name = fee.value.name;
    try {
      if (isEdit.value) {
        await updateFeeMutation.mutateAsync(fee.value);
        toast.add({ severity: 'success', summary: 'Zapisano zmiany', detail: name, life: 3000 });
        goBack();
      } else {
        await createFeeMutation.mutateAsync(fee.value);
        toast.add({ severity: 'success', summary: 'Zapisano opłatę', detail: name, life: 3000 });
        void router.push({ name: 'Fees' });
      }
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Błąd podczas zapisywania opłaty',
        detail: reason?.response?.data?.message ?? reason?.message,
        life: 5000,
      });
    } finally {
      saving.value = false;
    }
  }

  function onMoreToggle(event: Event) {
    moreOpen.value = (event.target as HTMLDetailsElement).open;
  }

  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-100';
  const errorTextClass = 'text-sm text-red-600 dark:text-red-400';
  const chipClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
  const currencyProps = { mode: 'currency', currency: 'PLN', locale: 'pl-PL' } as const;
</script>

<template>
  <AddFirmDialog
    v-model:visible="showNewFirmModal"
    :default-name="newFirmName"
    @save="newFirm"
    @cancel="showNewFirmModal = false"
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
      class="mx-auto flex w-full max-w-180 flex-col gap-4 px-4 py-5 md:px-6 md:py-6"
      novalidate
      @submit.prevent="save"
    >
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

      <p
        v-if="copySourceName"
        class="m-0 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:bg-blue-950/40 dark:text-blue-200"
      >
        Skopiowano z „{{ copySourceName }}” - zmień daty i kwotę.
      </p>

      <section
        class="flex flex-col gap-4 rounded-2xl border border-surface-200 bg-surface-0 p-4 md:p-5 dark:border-surface-700 dark:bg-surface-900"
      >
        <div class="flex flex-col gap-1.5">
          <label :class="labelClass" for="fee-name">Nazwa</label>
          <InputText
            id="fee-name"
            v-model="fee.name"
            :invalid="showError('name')"
            :pt="ptFieldInputText"
            class="h-11"
          />
          <small v-if="showError('name')" :class="errorTextClass">Podaj nazwę opłaty.</small>
        </div>

        <div class="flex flex-col gap-1.5">
          <label :class="labelClass" for="fee-firm">Firma</label>
          <NamedEntityAutoComplete
            v-model="selectedFirm"
            input-id="fee-firm"
            :options="firmStore.firms"
            add-label="firmę"
            placeholder="Wybierz albo wpisz firmę"
            :invalid="showError('firm')"
            @add="openAddFirm"
          />
          <small v-if="showError('firm')" :class="errorTextClass">Wybierz firmę.</small>
        </div>

        <div class="flex flex-col gap-1.5">
          <span id="fee-frequency-label" :class="labelClass">Jak często</span>
          <div v-if="frequencyQuery.isPending.value" class="grid grid-cols-3 gap-1.5">
            <Skeleton v-for="n in 3" :key="n" height="2.5rem" border-radius="999px" />
          </div>
          <div
            v-else
            role="radiogroup"
            aria-labelledby="fee-frequency-label"
            class="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
          >
            <button
              v-for="frequency in frequencies"
              :key="frequency.name"
              type="button"
              role="radio"
              :aria-checked="fee.feeFrequency?.name === frequency.name"
              :disabled="isEdit"
              class="min-h-11 rounded-full border px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              :class="[
                chipClass(fee.feeFrequency?.name === frequency.name),
                showError('frequency') ? 'border-red-500! dark:border-red-400!' : '',
              ]"
              @click="fee.feeFrequency = frequency"
            >
              {{ frequency.viewName }}
            </button>
          </div>
          <small v-if="showError('frequency')" :class="errorTextClass">Wybierz, jak często płacisz.</small>
        </div>

        <p v-if="isEdit" class="m-0 text-xs text-surface-600 dark:text-surface-400">
          Częstotliwość, liczba wpłat, kwota i pierwsza wpłata są ustalone - harmonogram już istnieje.
        </p>
        <div class="grid grid-cols-2 gap-4">
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="fee-amount">Kwota jednej wpłaty</label>
            <InputNumber
              v-model="fee.amount"
              input-id="fee-amount"
              v-bind="currencyProps"
              :min="0"
              :disabled="isEdit"
              :invalid="showError('amount')"
              :pt="{ pcInputText: { root: { class: 'h-12 text-lg! font-bold w-full' } } }"
              class="w-full"
              @focus="UtilsService.selectText"
            />
            <small v-if="showError('amount')" :class="errorTextClass">Podaj kwotę.</small>
          </div>
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="fee-count">Liczba wpłat</label>
            <InputNumber
              v-model="fee.numberOfPayments"
              input-id="fee-count"
              :min="1"
              :max="84"
              show-buttons
              :disabled="isEdit"
              :pt="{ pcInputText: { root: { class: 'h-12 w-full' } } }"
              class="w-full"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="fee-date">Data umowy</label>
            <DatePicker
              v-model="fee.date"
              input-id="fee-date"
              date-format="dd.mm.yy"
              show-icon
              :invalid="showError('date')"
              :pt="ptDatePickerField"
            />
            <small v-if="showError('date')" :class="errorTextClass">Podaj datę umowy.</small>
          </div>
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="fee-first-date">Pierwsza wpłata</label>
            <DatePicker
              v-model="fee.firstPaymentDate"
              input-id="fee-first-date"
              date-format="dd.mm.yy"
              show-icon
              :disabled="isEdit"
              :invalid="showError('firstDate')"
              :pt="ptDatePickerField"
            />
            <small v-if="showError('firstDate')" :class="errorTextClass">Podaj datę pierwszej wpłaty.</small>
          </div>
        </div>

        <div
          v-if="fee.amount > 0 && fee.numberOfPayments > 0"
          class="flex flex-col gap-0.5 rounded-xl bg-primary/5 px-4 py-3 ring-1 ring-primary/25 dark:bg-primary/10"
          aria-live="polite"
        >
          <span class="text-xs font-semibold text-primary">Harmonogram</span>
          <span class="text-[15px] font-bold text-surface-900 dark:text-surface-0">
            {{ paymentsLabel(fee.numberOfPayments) }} po {{ UtilsService.formatCurrency(fee.amount) }} · razem
            {{ UtilsService.formatCurrency(scheduleTotal) }}
          </span>
          <span v-if="scheduleDatesText" class="text-xs text-surface-600 dark:text-surface-400">
            {{ scheduleDatesText }}
          </span>
        </div>

        <div v-if="personOptions.length > 1" class="flex flex-col gap-1.5">
          <span :class="labelClass">Osoba</span>
          <div role="radiogroup" aria-label="Osoba" class="flex flex-wrap gap-1.5">
            <button
              v-for="option in personOptions"
              :key="option.id"
              type="button"
              role="radio"
              :aria-checked="fee.idUser === option.id"
              class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm"
              :class="chipClass(fee.idUser === option.id)"
              @click="fee.idUser = option.id"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <details :open="moreOpen || !!fee.otherInfo" class="group" @toggle="onMoreToggle">
          <summary
            class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-surface-800 dark:text-surface-100"
          >
            Nr umowy, nr konta, informacje
            <i class="pi pi-chevron-down text-xs transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div class="mt-3 flex flex-col gap-4">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="fee-number">Nr umowy</label>
              <InputText
                id="fee-number"
                v-model="fee.feeNumber"
                :invalid="showError('number')"
                :pt="ptFieldInputText"
                class="h-11"
              />
              <small v-if="showError('number')" :class="errorTextClass">Podaj numer umowy.</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="fee-account">Nr konta</label>
              <InputMask
                id="fee-account"
                v-model="fee.accountNumber"
                mask="99 9999 9999 9999 9999 9999 9999"
                :invalid="showError('account')"
                :pt="ptFieldInputText"
                class="h-11 tabular-nums"
              />
              <small v-if="showError('account')" :class="errorTextClass">Podaj numer konta.</small>
            </div>
            <Textarea
              v-model="fee.otherInfo"
              rows="3"
              auto-resize
              :pt="ptTextareaField"
              aria-label="Dodatkowe informacje"
              placeholder="Dodatkowe informacje"
            />
          </div>
        </details>
      </section>
    </form>

    <template #bottom>
      <div class="border-t border-surface-200 bg-surface-0 px-4 py-3 dark:border-surface-700 dark:bg-surface-900">
        <div class="mx-auto flex max-w-168 items-center gap-2">
          <span class="flex-1" />
          <Button label="Anuluj" text severity="secondary" class="hidden md:inline-flex" @click="goBack" />
          <Button
            :label="isEdit ? 'Zapisz zmiany' : 'Zapisz opłatę'"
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
