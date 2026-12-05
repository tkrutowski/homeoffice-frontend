<script setup lang="ts">
  import { computed, onMounted, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import AddBankDialog from '@/features/finance/banks/AddBankDialog.vue';
  import NamedEntityAutoComplete from '@/features/finance/_shared/NamedEntityAutoComplete.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { ptDatePickerField, ptFieldInputText, ptTextareaField } from '@/config/formFieldPt';
  import type { UserName } from '@/types/User';
  import { useUsersStore } from '@/stores/users';
  import { useAuthorizationStore } from '@/stores/authorization';
  import type { Bank } from '@/features/finance/banks/types';
  import { CardType, type Card } from '@/features/finance/cards/types';
  import { useCardQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { useCreateCardMutation, useUpdateCardMutation } from '@/features/finance/cards/queries/useCardsMutations';
  import { useBanksListQuery } from '@/features/finance/banks/queries/useBanksQueries';
  import { useCreateBankMutation } from '@/features/finance/banks/queries/useBanksMutations';
  import { useTransactionCategoriesQuery } from '@/features/finance/transactions/queries/useTransactionsQueries';
  import { cloneCard } from '@/features/finance/_shared/cloneEntities';
  import { cardCycleExample, cardLast4, cardTypeDescription, expiryLabel } from '@/features/finance/cards/cardDisplay';

  /**
   * Formularz karty (nowa / edycja). Sekcje: „Karta” (nazwa, bank z „＋ Dodaj bank”, numer, limit, adres obrazka),
   * „Rozliczenie” (typ jako dwa kafelki; kredytowa - koniec cyklu i dzień spłaty, odroczona - liczba dni; przykład
   * terminu dla dzisiejszego zakupu - tylko dzień miesiąca, jak backend; kategoria transakcji przy spłacie),
   * „Właściciel i ważność” (osoba, wspólna, daty, aktywna). Z prawej (telefon: na górze) podgląd karty. Telefon:
   * meta `mobileFormPage`.
   */
  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const userStore = useUsersStore();
  const authorizationStore = useAuthorizationStore();
  const banksQuery = useBanksListQuery();
  const banks = computed(() => banksQuery.data.value ?? []);
  const createBankMutation = useCreateBankMutation();
  const createCardMutation = useCreateCardMutation();
  const updateCardMutation = useUpdateCardMutation();
  const categoriesQuery = useTransactionCategoriesQuery();
  const categoryOptions = computed(() =>
    [...(categoriesQuery.data.value ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  );

  const card = ref<Card>({
    id: 0,
    idBank: 0,
    idUser: 0,
    name: '',
    activationDate: null,
    limit: 0,
    cardType: CardType.CREDIT,
    repaymentDay: 1,
    expirationDate: null,
    otherInfo: '',
    activeStatus: 'ACTIVE',
    cardNumber: '',
    closingDay: 1,
    paymentTermDays: undefined,
    imageUrl: '',
    multi: false,
    defaultTransactionCategoryId: null,
  });
  const selectedBank = ref<Bank | null>(null);
  watch(selectedBank, bank => (card.value.idBank = bank?.id ?? 0));

  const isEdit = computed(() => route.params.isEdit === 'true');
  const cardId = computed(() => Number(route.params.cardId as string));
  const title = computed(() => (isEdit.value ? 'Edycja karty' : 'Nowa karta'));

  // ===== Osoba =====
  // Karty należą do roli „Ogólne” (ROLE_FINANCE): przypisanie karty innej osobie wymaga FINANCE_WRITE_ALL.
  const canSelectAnyUser = computed(() => authorizationStore.hasAccessFinanceWriteAll);
  const myId = computed(() => userStore.loggedUserName?.id ?? 0);
  const personOptions = computed(() => {
    if (!canSelectAnyUser.value) return [];
    const others = userStore.userNames
      .filter((u: UserName) => u.id !== myId.value)
      .map((u: UserName) => ({ id: u.id, label: u.firstName || u.lastName }));
    return [{ id: myId.value, label: 'Ja' }, ...others];
  });
  function ensureOwner() {
    if (!canSelectAnyUser.value || card.value.idUser === 0) card.value.idUser = myId.value;
  }

  // ===== Dane =====
  const cardQuery = useCardQuery(cardId, isEdit);
  function resolveBank() {
    if (card.value.idBank && !selectedBank.value)
      selectedBank.value = banks.value.find(bank => bank.id === card.value.idBank) ?? null;
  }
  // `immediate`: karta bywa już w cache (wejście z listy).
  watch(
    () => cardQuery.data.value,
    data => {
      if (!data) return;
      card.value = cloneCard(data);
      selectedBank.value = null;
      resolveBank();
      ensureOwner();
    },
    { immediate: true }
  );
  watch(banks, resolveBank);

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
      selectedBank.value = await createBankMutation.mutateAsync(bank);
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

  // ===== Typ i przykład =====
  function setType(type: CardType) {
    card.value.cardType = type;
    if (type === CardType.CREDIT) {
      if (!card.value.closingDay) card.value.closingDay = 1;
      if (!card.value.repaymentDay) card.value.repaymentDay = 1;
    } else if (!card.value.paymentTermDays) {
      card.value.paymentTermDays = 30;
    }
  }
  const isCredit = computed(() => card.value.cardType === CardType.CREDIT);
  const today = new Date();
  const example = computed(() => cardCycleExample(card.value, today));
  const shortDate = (d: Date) => d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
  const exampleText = computed(() => {
    const e = example.value;
    if (!e) return '';
    const cycle = e.cycleStart && e.cycleEnd ? ` (cykl ${shortDate(e.cycleStart)} – ${shortDate(e.cycleEnd)})` : '';
    return `Przykład: zakup ${shortDate(today)} → spłata do ${shortDate(e.deadline)}${cycle}`;
  });
  const bankName = computed(() => selectedBank.value?.name ?? '');

  /** Wybór miesiąca (MM/RR) → ostatni dzień tego miesiąca - karta jest ważna do końca miesiąca. */
  function setExpiration(value: Date | Date[] | (Date | null)[] | null | undefined) {
    const d = value instanceof Date ? value : null;
    card.value.expirationDate = d ? new Date(d.getFullYear(), d.getMonth() + 1, 0) : null;
  }

  // ===== Walidacja i zapis =====
  const submitted = ref(false);
  const errors = computed(() => ({
    name: card.value.name.trim().length === 0,
    number: card.value.cardNumber.trim().length === 0,
    limit: !card.value.limit,
    user: !(card.value.idUser > 0),
    bank: !(card.value.idBank > 0),
    expiration: !card.value.expirationDate,
    activation: !card.value.activationDate,
    closingDay: isCredit.value && !card.value.closingDay,
    repaymentDay: isCredit.value && !card.value.repaymentDay,
    paymentTermDays: !isCredit.value && !card.value.paymentTermDays,
  }));
  const showError = (key: keyof typeof errors.value) => submitted.value && errors.value[key];
  const saving = ref(false);
  const busy = computed(() => saving.value || loadingDictionaries.value || (isEdit.value && cardQuery.isPending.value));

  function goBack() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Cards' });
  }

  async function save() {
    submitted.value = true;
    if (Object.values(errors.value).some(Boolean)) {
      toast.add({ severity: 'error', summary: 'Uzupełnij brakujące pola', life: 3000 });
      return;
    }
    saving.value = true;
    const name = card.value.name;
    try {
      if (isEdit.value) {
        await updateCardMutation.mutateAsync(card.value);
        toast.add({ severity: 'success', summary: 'Zapisano zmiany', detail: name, life: 3000 });
      } else {
        await createCardMutation.mutateAsync(card.value);
        toast.add({ severity: 'success', summary: 'Dodano kartę', detail: name, life: 3000 });
      }
      goBack();
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: reason.response?.status === 409 ? 'warn' : 'error',
        summary: reason.response?.status === 409 ? 'Karta o tej nazwie już istnieje' : 'Błąd podczas zapisywania karty',
        detail: reason.response?.data?.message ?? reason.message,
        life: 5000,
      });
    } finally {
      saving.value = false;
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
  const typeTileClass = (active: boolean) =>
    active
      ? 'border-2 border-primary bg-primary/10'
      : 'border border-surface-300 bg-surface-0 hover:border-surface-400 dark:border-surface-600 dark:bg-surface-950';
</script>

<template>
  <AddBankDialog
    v-model:visible="showNewBankModal"
    :default-name="newBankName"
    @save="newBank"
    @cancel="showNewBankModal = false"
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

        <!-- Karta -->
        <section :class="sectionClass" aria-labelledby="card-section-main">
          <h2 id="card-section-main" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">Karta</h2>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="card-name">Nazwa</label>
              <InputText
                id="card-name"
                v-model="card.name"
                :invalid="showError('name')"
                :pt="ptFieldInputText"
                class="h-11"
              />
              <small v-if="showError('name')" :class="errorTextClass">Podaj nazwę karty.</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="card-bank">Bank</label>
              <NamedEntityAutoComplete
                v-model="selectedBank"
                input-id="card-bank"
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
              <label :class="labelClass" for="card-number">Nr karty</label>
              <InputText
                id="card-number"
                v-model="card.cardNumber"
                :invalid="showError('number')"
                :pt="ptFieldInputText"
                class="h-11 tabular-nums"
              />
              <small v-if="showError('number')" :class="errorTextClass">Podaj numer karty.</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="card-limit">Limit</label>
              <InputNumber
                v-model="card.limit"
                input-id="card-limit"
                mode="currency"
                currency="PLN"
                locale="pl-PL"
                :min="0"
                :invalid="showError('limit')"
                :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
                class="w-full"
                @focus="UtilsService.selectText"
              />
              <small v-if="showError('limit')" :class="errorTextClass">Podaj limit karty.</small>
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="card-image">Adres obrazka karty</label>
            <InputText
              id="card-image"
              v-model="card.imageUrl"
              placeholder="https://…"
              :pt="ptFieldInputText"
              class="h-11"
            />
          </div>
        </section>

        <!-- Rozliczenie -->
        <section :class="sectionClass" aria-labelledby="card-section-billing">
          <h2 id="card-section-billing" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">
            Rozliczenie
          </h2>
          <div role="radiogroup" aria-label="Typ karty" class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              role="radio"
              :aria-checked="isCredit"
              class="flex flex-col items-start gap-0.5 rounded-xl px-4 py-3 text-left transition-colors"
              :class="typeTileClass(isCredit)"
              @click="setType(CardType.CREDIT)"
            >
              <span class="text-sm font-bold text-surface-900 dark:text-surface-0">Kredytowa</span>
              <span class="text-xs text-surface-600 dark:text-surface-400">cykl rozliczeniowy i dzień spłaty</span>
            </button>
            <button
              type="button"
              role="radio"
              :aria-checked="!isCredit"
              class="flex flex-col items-start gap-0.5 rounded-xl px-4 py-3 text-left transition-colors"
              :class="typeTileClass(!isCredit)"
              @click="setType(CardType.DEFERRED_PAYMENT)"
            >
              <span class="text-sm font-bold text-surface-900 dark:text-surface-0">Odroczona płatność</span>
              <span class="text-xs text-surface-600 dark:text-surface-400">N dni od zakupu</span>
            </button>
          </div>
          <div v-if="isCredit" class="grid grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="card-closing-day">Koniec cyklu (dzień miesiąca)</label>
              <InputNumber
                v-model="card.closingDay"
                input-id="card-closing-day"
                :min="1"
                :max="31"
                show-buttons
                :invalid="showError('closingDay')"
                :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
                class="w-full"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="card-repayment-day">Dzień spłaty</label>
              <InputNumber
                v-model="card.repaymentDay"
                input-id="card-repayment-day"
                :min="1"
                :max="31"
                show-buttons
                :invalid="showError('repaymentDay')"
                :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
                class="w-full"
              />
            </div>
          </div>
          <div v-else class="flex flex-col gap-1.5 sm:max-w-1/2">
            <label :class="labelClass" for="card-term-days">Termin płatności (dni od zakupu)</label>
            <InputNumber
              v-model="card.paymentTermDays"
              input-id="card-term-days"
              :min="1"
              :max="365"
              show-buttons
              :invalid="showError('paymentTermDays')"
              :pt="{ pcInputText: { root: { class: 'h-11 w-full' } } }"
              class="w-full"
            />
          </div>
          <p
            v-if="exampleText"
            class="m-0 rounded-xl bg-primary/5 px-3 py-2.5 text-sm text-surface-800 ring-1 ring-primary/25 dark:bg-primary/10 dark:text-surface-100"
          >
            {{ exampleText }}
          </p>
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="card-category">Kategoria transakcji przy spłacie</label>
            <Select
              v-model="card.defaultTransactionCategoryId"
              input-id="card-category"
              :options="categoryOptions"
              option-label="name"
              option-value="id"
              placeholder="Bez kategorii"
              show-clear
              filter
              :loading="categoriesQuery.isPending.value"
              class="h-11 w-full"
            />
          </div>
        </section>

        <!-- Właściciel i ważność -->
        <section :class="sectionClass" aria-labelledby="card-section-owner">
          <h2 id="card-section-owner" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">
            Właściciel i ważność
          </h2>
          <div class="flex flex-wrap items-center gap-3">
            <div v-if="personOptions.length > 1" role="radiogroup" aria-label="Osoba" class="flex flex-wrap gap-1.5">
              <button
                v-for="option in personOptions"
                :key="option.id"
                type="button"
                role="radio"
                :aria-checked="card.idUser === option.id"
                class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm"
                :class="chipClass(card.idUser === option.id)"
                @click="card.idUser = option.id"
              >
                {{ option.label }}
              </button>
            </div>
            <span class="flex-1" />
            <label class="flex cursor-pointer items-center gap-2 text-sm text-surface-800 dark:text-surface-100">
              <Checkbox v-model="card.multi" binary input-id="card-multi" />
              Wspólna (mogą jej używać inne osoby)
            </label>
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="card-activation">Aktywowana</label>
              <DatePicker
                v-model="card.activationDate"
                input-id="card-activation"
                date-format="dd.mm.yy"
                show-icon
                :invalid="showError('activation')"
                :pt="ptDatePickerField"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="card-expiration">Ważna do</label>
              <!-- Ważność jak na karcie: MM/RR; zapisujemy ostatni dzień wybranego miesiąca (jak dotąd w bazie). -->
              <DatePicker
                :model-value="card.expirationDate"
                input-id="card-expiration"
                view="month"
                date-format="mm/y"
                placeholder="MM/RR"
                show-icon
                @update:model-value="setExpiration"
                :invalid="showError('expiration')"
                :pt="ptDatePickerField"
              />
            </div>
            <label class="flex h-11 cursor-pointer items-center gap-2 text-sm text-surface-800 dark:text-surface-100">
              <ToggleSwitch
                :model-value="card.activeStatus === 'ACTIVE'"
                input-id="card-active"
                @update:model-value="(v: boolean) => (card.activeStatus = v ? 'ACTIVE' : 'INACTIVE')"
              />
              Aktywna
            </label>
          </div>
          <small v-if="showError('activation') || showError('expiration')" :class="errorTextClass">
            Podaj datę aktywacji i ważności.
          </small>
          <details :open="!!card.otherInfo" class="group">
            <summary
              class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-surface-800 dark:text-surface-100"
            >
              Dodatkowe informacje
              <i class="pi pi-chevron-down text-xs transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <Textarea
              v-model="card.otherInfo"
              rows="3"
              auto-resize
              :pt="ptTextareaField"
              class="mt-2"
              aria-label="Dodatkowe informacje"
            />
          </details>
        </section>
      </div>

      <!-- Podgląd -->
      <aside
        aria-label="Podgląd karty"
        class="order-first flex flex-col gap-3 lg:sticky lg:top-4 lg:order-none lg:mt-[4.75rem]"
      >
        <div
          class="flex h-44 items-center justify-center overflow-hidden rounded-2xl bg-surface-100 p-3 dark:bg-surface-800"
        >
          <img v-if="card.imageUrl" :src="card.imageUrl" alt="" class="h-full max-w-full rounded-lg object-contain" />
          <div
            v-else
            class="flex h-full w-full flex-col justify-between rounded-xl bg-surface-700 p-4 text-surface-0 dark:bg-surface-600"
          >
            <span class="text-sm font-semibold">{{ bankName || 'Bank' }}</span>
            <span class="text-lg tracking-[0.14em] tabular-nums">•••• {{ cardLast4(card.cardNumber) || '0000' }}</span>
            <span class="flex justify-between text-sm"
              ><span class="truncate">{{ card.name || 'Nazwa karty' }}</span
              ><span>{{ expiryLabel(card.expirationDate) }}</span></span
            >
          </div>
        </div>
        <dl
          class="m-0 hidden flex-col gap-1.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 text-sm lg:flex dark:border-surface-700 dark:bg-surface-900"
        >
          <div class="flex justify-between gap-3">
            <dt class="text-surface-600 dark:text-surface-400">Rozliczenie</dt>
            <dd class="m-0 text-right font-semibold text-surface-900 dark:text-surface-0">
              {{ cardTypeDescription(card) }}
            </dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-surface-600 dark:text-surface-400">Limit</dt>
            <dd class="m-0 font-semibold tabular-nums text-surface-900 dark:text-surface-0">
              {{ UtilsService.formatCurrency(card.limit) }}
            </dd>
          </div>
        </dl>
      </aside>
    </form>

    <template #bottom>
      <div class="border-t border-surface-200 bg-surface-0 px-4 py-3 dark:border-surface-700 dark:bg-surface-900">
        <div class="mx-auto flex max-w-6xl items-center gap-2">
          <span class="flex-1" />
          <Button label="Anuluj" text severity="secondary" class="hidden md:inline-flex" @click="goBack" />
          <Button
            :label="isEdit ? 'Zapisz zmiany' : 'Zapisz kartę'"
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
