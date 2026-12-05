<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useRouter } from 'vue-router';
  import Popover from 'primevue/popover';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { TranslationService } from '@/service/TranslationService';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useFirmsStore } from '@/stores/firms';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { useFinancePerson } from '@/features/finance/_shared/useFinancePerson';
  import FinancePersonPills from '@/features/finance/_shared/FinancePersonPills.vue';
  import type { PurchasePageParams } from '@/features/finance/_shared/queryKeys';
  import { usePurchasesInfiniteQuery } from '@/features/finance/purchases/queries/usePurchasesQueries';
  import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import type { Purchase } from '@/features/finance/purchases/types';
  import type { StatusType } from '@/types/StatusType';
  import { installmentPurchaseTag } from '@/features/finance/purchases/installmentPurchase';
  import {
    isPurchaseOpen,
    purchasesLabel,
    sumPurchases,
    usePurchaseLookup,
  } from '@/features/finance/purchases/usePurchaseLookup';
  import PurchasesHeader from '@/features/finance/purchases/PurchasesHeader.vue';
  import PurchaseActions from '@/features/finance/purchases/PurchaseActions.vue';
  import PurchaseRowMenu from '@/features/finance/purchases/PurchaseRowMenu.vue';
  import PurchaseSelectionBar from '@/features/finance/purchases/PurchaseSelectionBar.vue';

  /**
   * Wszystkie zakupy (`GET /purchase/page`, „Pokaż więcej” po 50, od najnowszych): wyszukiwanie, status, karta,
   * firma, data zakupu (dokładnie / przed / po), osoba; lista pogrupowana po miesiącu zakupu. Zaznaczanie otwartych
   * zakupów → „Oznacz jako spłacone” / „Zamień na kredyt”. Telefon: filtry w arkuszu od dołu.
   */
  UtilsService.getTypesForFinance();

  const PAGE_SIZE = 50;
  const STATUS_KEY = 'selectedFilterPurchases';

  const router = useRouter();
  const authorizationStore = useAuthorizationStore();
  const firmsStore = useFirmsStore();
  const cardsQuery = useCardsListQuery('ALL');
  const isMd = useMediaQuery('(min-width: 768px)');
  const { firmName, cardName } = usePurchaseLookup();

  // ===== Osoba (z READ_ALL także „Wszyscy”) =====
  const ALL_PEOPLE = -1;
  const canSeeAll = computed(() => authorizationStore.hasAccessFinancePurchaseReadAll);
  const person = useFinancePerson(canSeeAll, { storageKey: 'purchasesListSelectedUserId' });
  const allPeople = ref(false);
  const personOptions = computed(() =>
    canSeeAll.value ? [...person.options.value, { id: ALL_PEOPLE, label: 'Wszyscy' }] : person.options.value
  );
  const selectedPerson = computed(() => (allPeople.value ? ALL_PEOPLE : person.personId.value));
  function selectPerson(id: number) {
    allPeople.value = id === ALL_PEOPLE;
    if (id !== ALL_PEOPLE) person.select(id);
  }

  // ===== Filtry =====
  type StatusFilter = Extract<StatusType, 'TO_PAY' | 'PAID' | 'ALL'>;
  const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: 'TO_PAY', label: 'Do spłaty' },
    { value: 'PAID', label: 'Spłacone' },
    { value: 'ALL', label: 'Wszystkie' },
  ];
  const savedStatus = localStorage.getItem(STATUS_KEY);
  const status = ref<StatusFilter>(STATUS_FILTERS.find(f => f.value === savedStatus)?.value ?? 'ALL');
  watch(status, value => localStorage.setItem(STATUS_KEY, value));

  const search = ref('');
  const debouncedSearch = ref('');
  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  watch(search, value => {
    if (searchTimer) clearTimeout(searchTimer);
    const text = value.trim();
    // Backend szuka od 3 znaków; krócej = bez filtra.
    searchTimer = setTimeout(() => (debouncedSearch.value = text.length >= 3 ? text : ''), 400);
  });

  const cardId = ref<number | null>(null);
  const firmId = ref<number | null>(null);
  type DateMode = 'EQUALS' | 'BEFORE' | 'AFTER';
  const DATE_MODES: { value: DateMode; label: string }[] = [
    { value: 'EQUALS', label: 'Dokładnie' },
    { value: 'BEFORE', label: 'Przed' },
    { value: 'AFTER', label: 'Po' },
  ];
  const dateMode = ref<DateMode>('AFTER');
  const date = ref<Date | null>(null);

  const cardOptions = computed(() => cardsQuery.data.value ?? []);
  const firmOptions = computed(() => [...firmsStore.firms].sort((a, b) => a.name.localeCompare(b.name, 'pl')));
  const dateLabel = computed(() => {
    if (!date.value) return 'Data zakupu';
    const mode = DATE_MODES.find(m => m.value === dateMode.value)?.label.toLowerCase();
    return `${mode} ${date.value.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  });
  const activeFilters = computed(
    () =>
      Number(status.value !== 'ALL') +
      Number(cardId.value != null) +
      Number(firmId.value != null) +
      Number(date.value != null) +
      Number(!!debouncedSearch.value)
  );
  function clearFilters() {
    status.value = 'ALL';
    search.value = '';
    debouncedSearch.value = '';
    cardId.value = null;
    firmId.value = null;
    date.value = null;
  }
  const datePopover = ref<InstanceType<typeof Popover> | null>(null);
  const showFilterSheet = ref(false);

  // ===== Dane =====
  const params = computed<Omit<PurchasePageParams, 'page'>>(() => {
    const p: Omit<PurchasePageParams, 'page'> = { size: PAGE_SIZE, sort: 'purchaseDate', direction: 'DESC' };
    if (debouncedSearch.value) p.globalFilter = debouncedSearch.value;
    if (!allPeople.value && person.personId.value != null) p.userId = person.personId.value;
    if (firmId.value != null) p.idFirm = firmId.value;
    if (cardId.value != null) p.idCard = cardId.value;
    if (date.value) {
      const d = date.value;
      p.purchaseDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      p.dateComparisonType = dateMode.value;
    }
    if (status.value !== 'ALL') p.status = status.value;
    return p;
  });
  const purchasesQuery = usePurchasesInfiniteQuery(params);
  const purchases = computed(() => purchasesQuery.data.value?.pages.flatMap(page => page.content) ?? []);
  const totalElements = computed(() => purchasesQuery.data.value?.pages[0]?.totalElements ?? 0);
  const loading = computed(() => purchasesQuery.isPending.value);
  const hiddenCount = computed(() => Math.max(0, totalElements.value - purchases.value.length));

  /** Grupy po miesiącu zakupu (dane już posortowane malejąco wg daty zakupu). */
  const months = computed(() => {
    const groups: { key: string; label: string; purchases: Purchase[] }[] = [];
    for (const purchase of purchases.value) {
      const d = purchase.purchaseDate;
      const key = d ? `${d.getFullYear()}-${d.getMonth()}` : 'none';
      let group = groups[groups.length - 1];
      if (!group || group.key !== key) {
        group = {
          key,
          label: d ? `${TranslationService.translateMonth(d.getMonth() + 1)} ${d.getFullYear()}` : 'Bez daty',
          purchases: [],
        };
        groups.push(group);
      }
      group.purchases.push(purchase);
    }
    return groups;
  });

  // ===== Zaznaczenie i akcje =====
  const selectedIds = ref<number[]>([]);
  watch(params, () => (selectedIds.value = []), { deep: true });
  const selected = computed(() => purchases.value.filter(p => selectedIds.value.includes(p.id)));
  const isSelected = (p: Purchase) => selectedIds.value.includes(p.id);
  function toggle(p: Purchase) {
    if (!isPurchaseOpen(p)) return;
    selectedIds.value = isSelected(p) ? selectedIds.value.filter(id => id !== p.id) : [...selectedIds.value, p.id];
  }
  const clearSelection = () => (selectedIds.value = []);
  const actions = ref<InstanceType<typeof PurchaseActions> | null>(null);
  const rowMenu = ref<InstanceType<typeof PurchaseRowMenu> | null>(null);
  function convertToLoan() {
    if (selected.value.length === 0) return;
    void router.push({ name: 'LoanFromPurchases', params: { purchaseIds: selected.value.map(p => p.id).join(',') } });
  }

  // ===== Wygląd =====
  const shortDate = (d: Date | null) => (d ? d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) : '—');
  function statusChip(p: Purchase): { label: string; cls: string } {
    if (p.paymentStatus === PaymentStatus.CONVERTED)
      return { label: 'W kredycie', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-400/15 dark:text-blue-200' };
    if (p.paymentStatus === PaymentStatus.PAID)
      return { label: 'Spłacony', cls: 'bg-green-100 text-green-800 dark:bg-green-400/10 dark:text-green-300' };
    if (p.paymentStatus === PaymentStatus.OVER_DUE || UtilsService.daysPastDeadline(p.paymentDeadline) != null)
      return { label: 'Po terminie', cls: 'bg-red-600 text-white' };
    return {
      label: 'Do spłaty',
      cls: 'bg-surface-100 text-surface-700 ring-1 ring-inset ring-surface-300 dark:bg-surface-800 dark:text-surface-200 dark:ring-surface-600',
    };
  }
  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
  const rowGrid =
    'md:grid md:grid-cols-[18px_4.5rem_minmax(0,1fr)_9rem_6.5rem_8rem_7.5rem_2.25rem] md:items-center md:gap-3';
</script>

<template>
  <PurchaseActions ref="actions" @done="clearSelection" />
  <PurchaseRowMenu ref="rowMenu" @toggle="p => actions?.toggleStatus(p)" @remove="p => actions?.remove(p)" />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 pb-28 pt-5 md:px-6 md:py-6 md:pb-28">
      <PurchasesHeader active="all">
        <FinancePersonPills
          v-if="person.showPills.value"
          class="order-last w-full md:order-none md:w-auto"
          :options="personOptions"
          :selected="selectedPerson"
          @select="selectPerson"
        />
        <router-link
          v-slot="{ navigate }"
          :to="{ name: 'Purchase', params: { isEdit: 'false', purchaseId: 0 } }"
          custom
        >
          <Button label="Nowy zakup" icon="pi pi-plus" class="hidden md:inline-flex" @click="navigate" />
        </router-link>
      </PurchasesHeader>

      <!-- Filtry: komputer -->
      <div
        v-if="isMd"
        class="flex flex-wrap items-center gap-2 rounded-2xl border border-surface-200 bg-surface-0 p-2.5 dark:border-surface-700 dark:bg-surface-900"
      >
        <IconField class="min-w-64 flex-1">
          <InputIcon class="pi pi-search" />
          <InputText v-model="search" placeholder="Szukaj: nazwa, firma… (min. 3 znaki)" class="w-full" />
        </IconField>
        <div role="group" aria-label="Status" class="flex gap-1.5">
          <button
            v-for="f in STATUS_FILTERS"
            :key="f.value"
            type="button"
            class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm transition-colors"
            :class="pillClass(status === f.value)"
            :aria-pressed="status === f.value"
            @click="status = f.value"
          >
            {{ f.label }}
          </button>
        </div>
        <Select
          v-model="cardId"
          :options="cardOptions"
          option-label="name"
          option-value="id"
          placeholder="Karta"
          show-clear
          class="w-44"
        />
        <Select
          v-model="firmId"
          :options="firmOptions"
          option-label="name"
          option-value="id"
          placeholder="Firma"
          filter
          show-clear
          class="w-48"
        />
        <Button
          :label="dateLabel"
          icon="pi pi-calendar"
          :outlined="!date"
          severity="secondary"
          aria-haspopup="true"
          @click="datePopover?.toggle($event)"
        />
        <Button v-if="activeFilters > 0" label="Wyczyść" text size="small" @click="clearFilters" />
      </div>

      <!-- Filtry: telefon -->
      <div v-else class="flex gap-2">
        <IconField class="flex-1">
          <InputIcon class="pi pi-search" />
          <InputText v-model="search" placeholder="Szukaj zakupu" class="h-11 w-full" />
        </IconField>
        <Button
          :label="activeFilters > 0 ? `Filtry · ${activeFilters}` : 'Filtry'"
          icon="pi pi-sliders-h"
          :outlined="activeFilters === 0"
          class="h-11"
          @click="showFilterSheet = true"
        />
      </div>

      <Popover ref="datePopover">
        <div class="flex w-72 flex-col gap-3">
          <SelectButton
            v-model="dateMode"
            :options="DATE_MODES"
            option-label="label"
            option-value="value"
            :allow-empty="false"
          />
          <DatePicker v-model="date" inline date-format="yy-mm-dd" />
          <Button v-if="date" label="Usuń datę" text size="small" @click="date = null" />
        </div>
      </Popover>

      <Drawer
        v-model:visible="showFilterSheet"
        position="bottom"
        header="Filtry"
        :pt="{ root: { class: 'h-auto! max-h-[85dvh] rounded-t-2xl' } }"
      >
        <div class="flex flex-col gap-4 pb-[env(safe-area-inset-bottom)]">
          <div class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold text-surface-700 dark:text-surface-300">Status</span>
            <div class="grid grid-cols-3 gap-1.5">
              <button
                v-for="f in STATUS_FILTERS"
                :key="f.value"
                type="button"
                class="min-h-11 rounded-full border px-2 text-sm"
                :class="pillClass(status === f.value)"
                :aria-pressed="status === f.value"
                @click="status = f.value"
              >
                {{ f.label }}
              </button>
            </div>
          </div>
          <Select
            v-model="cardId"
            :options="cardOptions"
            option-label="name"
            option-value="id"
            placeholder="Karta"
            show-clear
          />
          <Select
            v-model="firmId"
            :options="firmOptions"
            option-label="name"
            option-value="id"
            placeholder="Firma"
            filter
            show-clear
          />
          <div class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold text-surface-700 dark:text-surface-300">Data zakupu</span>
            <SelectButton
              v-model="dateMode"
              :options="DATE_MODES"
              option-label="label"
              option-value="value"
              :allow-empty="false"
            />
            <DatePicker v-model="date" date-format="yy-mm-dd" show-clear placeholder="Wybierz datę" touch-u-i />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <Button label="Wyczyść" outlined @click="clearFilters" />
            <Button label="Pokaż wyniki" @click="showFilterSheet = false" />
          </div>
        </div>
      </Drawer>

      <!-- Podsumowanie -->
      <p v-if="!loading" class="m-0 text-sm text-surface-600 dark:text-surface-400">
        <b class="text-surface-900 dark:text-surface-0">{{ purchasesLabel(totalElements) }}</b>
        <template v-if="purchases.length > 0">
          · suma {{ hiddenCount > 0 ? 'wczytanych' : '' }}
          <b class="tabular-nums text-surface-900 dark:text-surface-0">{{
            UtilsService.formatCurrency(sumPurchases(purchases))
          }}</b>
        </template>
      </p>

      <!-- Lista -->
      <div v-if="loading" class="flex flex-col gap-2">
        <Skeleton v-for="n in 8" :key="n" height="3.25rem" />
      </div>
      <p
        v-else-if="purchases.length === 0"
        class="m-0 rounded-xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
      >
        Brak zakupów dla wybranych filtrów.
      </p>
      <div
        v-else
        class="flex flex-col gap-4 md:gap-0 md:overflow-hidden md:rounded-2xl md:border md:border-surface-200 md:bg-surface-0 md:dark:border-surface-700 md:dark:bg-surface-900"
      >
        <div
          :class="rowGrid"
          class="hidden border-b border-surface-200 px-4 py-2.5 text-xs font-semibold text-surface-600 md:grid dark:border-surface-700 dark:text-surface-400"
        >
          <span />
          <span>Data</span>
          <span>Zakup</span>
          <span>Karta</span>
          <span>Termin</span>
          <span class="text-right">Kwota</span>
          <span>Status</span>
          <span />
        </div>

        <section v-for="month in months" :key="month.key" class="flex flex-col gap-1.5 md:gap-0">
          <div
            class="flex items-baseline justify-between px-1 text-sm md:border-b md:border-surface-100 md:bg-surface-50 md:px-4 md:py-2 md:dark:border-surface-800 md:dark:bg-surface-800/50"
          >
            <span class="font-bold text-surface-900 dark:text-surface-0">{{ month.label }}</span>
            <span class="text-surface-600 dark:text-surface-400">
              {{ purchasesLabel(month.purchases.length) }} ·
              <span class="tabular-nums">{{ UtilsService.formatCurrency(sumPurchases(month.purchases)) }}</span>
            </span>
          </div>
          <ul
            class="m-0 list-none overflow-hidden rounded-xl border border-surface-200 bg-surface-0 p-0 md:rounded-none md:border-0 md:bg-transparent dark:border-surface-700 dark:bg-surface-900 md:dark:bg-transparent"
          >
            <li
              v-for="purchase in month.purchases"
              :key="purchase.id"
              :class="[
                rowGrid,
                isSelected(purchase) ? 'bg-primary/5 dark:bg-primary/10' : '',
                purchase.paymentStatus === PaymentStatus.CONVERTED ? 'opacity-70' : '',
              ]"
              class="flex items-center gap-3 border-t border-surface-100 px-3.5 py-2.5 first:border-t-0 md:px-4 dark:border-surface-800"
            >
              <input
                type="checkbox"
                class="h-[18px] w-[18px] shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-40"
                :checked="isSelected(purchase)"
                :disabled="!isPurchaseOpen(purchase)"
                :aria-label="`Zaznacz: ${purchase.name}`"
                @change="toggle(purchase)"
              />
              <span class="hidden text-sm text-surface-700 md:block dark:text-surface-300">
                {{ shortDate(purchase.purchaseDate) }}
              </span>
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="flex min-w-0 items-center gap-1.5">
                  <span class="truncate text-sm font-semibold text-surface-900 dark:text-surface-0">
                    {{ firmName(purchase) }}
                  </span>
                  <Tag
                    v-if="installmentPurchaseTag(purchase)"
                    :value="installmentPurchaseTag(purchase)!.label"
                    :title="installmentPurchaseTag(purchase)!.title"
                    severity="info"
                    class="hidden shrink-0 md:inline-flex"
                  />
                </span>
                <span class="truncate text-xs text-surface-600 dark:text-surface-400">
                  {{ purchase.name }}
                  <span class="md:hidden">
                    · {{ shortDate(purchase.purchaseDate) }} · {{ cardName(purchase.idCard) }}
                  </span>
                </span>
              </span>
              <span class="hidden truncate text-sm text-surface-700 md:block dark:text-surface-300">
                {{ cardName(purchase.idCard) }}
              </span>
              <span class="hidden text-sm text-surface-700 md:block dark:text-surface-300">
                {{ shortDate(purchase.paymentDeadline) }}
              </span>
              <span class="flex shrink-0 flex-col items-end gap-1 md:contents">
                <span class="text-sm font-bold tabular-nums text-surface-900 md:text-right dark:text-surface-0">
                  {{ UtilsService.formatCurrency(purchase.amount) }}
                </span>
                <span>
                  <router-link
                    v-if="purchase.paymentStatus === PaymentStatus.CONVERTED && purchase.idLoan"
                    :to="{ name: 'PaymentLoan', params: { id: purchase.idLoan } }"
                    class="rounded-full px-2 py-0.5 text-xs font-semibold hover:underline"
                    :class="statusChip(purchase).cls"
                  >
                    W kredycie →
                  </router-link>
                  <span v-else class="rounded-full px-2 py-0.5 text-xs font-semibold" :class="statusChip(purchase).cls">
                    {{ statusChip(purchase).label }}
                  </span>
                </span>
              </span>
              <Button
                icon="pi pi-ellipsis-v"
                text
                rounded
                severity="secondary"
                size="small"
                aria-haspopup="true"
                :aria-label="`Więcej: ${purchase.name}`"
                @click="rowMenu?.open($event, purchase)"
              />
            </li>
          </ul>
        </section>

        <div v-if="hiddenCount > 0" class="flex justify-center py-3">
          <Button
            :label="`Pokaż więcej (jeszcze ${hiddenCount})`"
            icon="pi pi-chevron-down"
            text
            :loading="purchasesQuery.isFetchingNextPage.value"
            @click="purchasesQuery.fetchNextPage()"
          />
        </div>
      </div>
    </div>

    <PurchaseSelectionBar
      :count="selected.length"
      :amount="sumPurchases(selected)"
      @clear="clearSelection"
      @convert="convertToLoan"
      @mark-paid="actions?.markPaid(selected)"
    />
  </MainPageShell>
</template>
