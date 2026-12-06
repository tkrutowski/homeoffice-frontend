<script setup lang="ts">
  /**
   * Import wyciągu CSV (Millennium) jako strona (`/finance/transactions/import`, trasa `TransactionsImport`):
   * bez pliku - wybór pliku, w trakcie - postęp, po wczytaniu zakładki Transakcje bankowe / Zakupy kartą
   * (`ImportTransactionsTab` / `ImportPurchasesTab`) i przyklejony pasek zapisu aktywnej zakładki. Stan importu
   * w `bankCsvImport.store` - wyjście ze strony nie przerywa importu (przycisk „Import z CSV” pokazuje „czeka”).
   * Telefon: meta `mobileFormPage` - własny nagłówek „←”.
   */
  import { computed, onMounted, ref, watch } from 'vue';
  import { useRouter } from 'vue-router';
  import { storeToRefs } from 'pinia';
  import moment from 'moment';
  import Menu from 'primevue/menu';
  import { useToast } from 'primevue/usetoast';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import ImportTransactionsTab from '@/features/finance/transactions/import/ImportTransactionsTab.vue';
  import ImportPurchasesTab from '@/features/finance/transactions/import/ImportPurchasesTab.vue';
  import { useBankCsvImportStore } from '@/features/finance/transactions/bankCsvImport.store';
  import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { findOtherFirmId } from '@/features/finance/transactions/import/importRows';
  import { useFirmsStore } from '@/stores/firms';
  import { useUsersStore } from '@/stores/users';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { UtilsService } from '@/service/UtilsService';
  import type { ImportSaveSummary } from '@/features/finance/transactions/csvImportTypes';

  const router = useRouter();
  const toast = useToast();
  const isMd = useMediaQuery('(min-width: 768px)');
  const store = useBankCsvImportStore();
  const {
    status,
    isBusy,
    isReady,
    fileName,
    importResult,
    transactionRows,
    purchaseRows,
    savingTransactions,
    savingPurchases,
    errorMessage,
  } = storeToRefs(store);
  const firmStore = useFirmsStore();
  const usersStore = useUsersStore();
  const cardsQuery = useCardsListQuery('ALL');
  const cards = computed(() => cardsQuery.data.value ?? []);

  const activeTab = ref<'transactions' | 'purchases'>('transactions');
  const fileInput = ref<HTMLInputElement | null>(null);
  const confirmAbandon = ref(false);
  const moreMenu = ref<InstanceType<typeof Menu> | null>(null);

  UtilsService.getTypesForFinance();

  onMounted(() => {
    if (firmStore.firms.length === 0) void firmStore.getFirmsFromDb();
    if (usersStore.userNames.length === 0) void usersStore.getUserNamesFromDb();
  });

  // Do sprawdzenia ustalane raz - gdy są wiersze, firmy (do „Inne”) i karty.
  watch(
    [isReady, () => firmStore.firms.length, () => cardsQuery.data.value],
    () => {
      if (!isReady.value || firmStore.firms.length === 0 || !cardsQuery.data.value) return;
      if (!store.reviewPrepared) {
        store.prepareReview(
          findOtherFirmId(firmStore.firms),
          cards.value.map(c => c.id)
        );
        activeTab.value =
          transactionRows.value.length === 0 && purchaseRows.value.length > 0 ? 'purchases' : 'transactions';
      }
    },
    { immediate: true }
  );

  // --- Nagłówek ---
  const dateRange = computed(() => {
    const dates = [...transactionRows.value.map(r => r.transactionDate), ...purchaseRows.value.map(r => r.purchaseDate)]
      .filter(Boolean)
      .sort();
    if (dates.length === 0) return '';
    const f = (d: string) => moment(d).format('DD.MM.YYYY');
    return dates[0] === dates[dates.length - 1] ? f(dates[0]) : `${f(dates[0])} – ${f(dates[dates.length - 1])}`;
  });
  const subtitle = computed(() => {
    if (!importResult.value) return 'Wyciąg CSV z Millennium Bank';
    return [fileName.value, `${importResult.value.totalProcessed} operacji`, dateRange.value]
      .filter(Boolean)
      .join(' · ');
  });

  const reviewCount = (rows: { exists: boolean; review: boolean }[]) => rows.filter(r => !r.exists && r.review).length;
  const tabs = computed(() => [
    {
      key: 'transactions' as const,
      label: 'Transakcje bankowe',
      short: 'Transakcje',
      attention: reviewCount(transactionRows.value),
    },
    {
      key: 'purchases' as const,
      label: 'Zakupy kartą',
      short: 'Zakupy kartą',
      attention: reviewCount(purchaseRows.value),
    },
  ]);

  // --- Plik ---
  function pickFile() {
    fileInput.value?.click();
  }
  async function onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      await store.startImport(file);
    } catch {
      // komunikat w `errorMessage` (stan „error” na stronie)
    }
  }

  function goBack() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Transactions' });
  }
  function abandon() {
    confirmAbandon.value = false;
    store.clearImport();
    void router.push({ name: 'Transactions' });
  }
  const moreItems = computed(() => [
    { label: 'Wczytaj inny plik', icon: 'pi pi-upload', command: pickFile },
    { label: 'Porzuć import', icon: 'pi pi-times', command: () => (confirmAbandon.value = true) },
  ]);

  // --- Zapis ---
  const pending = (rows: { exists: boolean; review: boolean; selected: boolean }[]) =>
    rows.filter(r => !r.exists && !r.review && r.selected).length;
  const selectedTransactions = computed(() => pending(transactionRows.value));
  const selectedPurchases = computed(() => pending(purchaseRows.value));
  const reviewTransactions = computed(() => reviewCount(transactionRows.value));
  const reviewPurchases = computed(() => reviewCount(purchaseRows.value));

  function report(summary: ImportSaveSummary, what: [string, string, string]) {
    if (summary.saved === 0 && summary.failed === 0) return;
    const word = (n: number) => UtilsService.pluralPl(n, ...what);
    if (summary.failed === 0) {
      toast.add({ severity: 'success', summary: `Zapisano ${summary.saved} ${word(summary.saved)}`, life: 3000 });
    } else {
      toast.add({
        severity: 'warn',
        summary: `Zapisano ${summary.saved}, niezapisane: ${summary.failed}`,
        detail: 'Niezapisane są w „Do sprawdzenia”.',
        life: 5000,
      });
    }
  }
  async function save() {
    if (activeTab.value === 'transactions') {
      report(await store.saveTransactions(), ['transakcję', 'transakcje', 'transakcji']);
    } else {
      report(await store.savePurchases(cards.value.map(c => c.id)), ['zakup', 'zakupy', 'zakupów']);
    }
  }
  const saveLabel = computed(() =>
    activeTab.value === 'transactions'
      ? `Zapisz ${selectedTransactions.value} ${UtilsService.pluralPl(selectedTransactions.value, 'transakcję', 'transakcje', 'transakcji')}`
      : `Zapisz ${selectedPurchases.value} ${UtilsService.pluralPl(selectedPurchases.value, 'zakup', 'zakupy', 'zakupów')}`
  );
  const saveCount = computed(() =>
    activeTab.value === 'transactions' ? selectedTransactions.value : selectedPurchases.value
  );
  const laterCount = computed(() =>
    activeTab.value === 'transactions' ? reviewTransactions.value : reviewPurchases.value
  );
  const saving = computed(() => savingTransactions.value || savingPurchases.value);
</script>

<template>
  <input
    ref="fileInput"
    type="file"
    accept=".csv"
    class="hidden"
    aria-hidden="true"
    tabindex="-1"
    @change="onFileSelected"
  />
  <ConfirmationDialog
    v-model:visible="confirmAbandon"
    title="Porzucić import?"
    msg="Niezapisane wiersze przepadną. Zapisane transakcje i zakupy zostają."
    label="Porzuć import"
    severity="danger"
    @save="abandon"
    @cancel="confirmAbandon = false"
  />
  <Menu ref="moreMenu" :model="moreItems" popup />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
      <header
        class="flex h-14 items-center gap-1 border-b border-surface-200 bg-surface-0 px-1 md:hidden dark:border-surface-700 dark:bg-surface-900"
      >
        <Button icon="pi pi-arrow-left" text rounded severity="secondary" aria-label="Wstecz" @click="goBack" />
        <div class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-base font-semibold text-surface-900 dark:text-surface-0">Import z CSV</span>
          <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{
            dateRange || 'Millennium Bank'
          }}</span>
        </div>
        <Button
          v-if="isReady"
          icon="pi pi-ellipsis-v"
          text
          rounded
          severity="secondary"
          aria-label="Więcej"
          aria-haspopup="true"
          @click="moreMenu?.toggle($event)"
        />
      </header>
    </template>

    <div class="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 md:px-6 md:py-6">
      <!-- Nagłówek (komputer) -->
      <div class="hidden items-center gap-3 md:flex">
        <Button
          icon="pi pi-arrow-left"
          outlined
          rounded
          severity="secondary"
          aria-label="Wróć do transakcji"
          @click="goBack"
        />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">Import z CSV</h1>
          <span class="truncate text-sm text-surface-600 dark:text-surface-400">{{ subtitle }}</span>
        </div>
        <template v-if="isReady">
          <Button label="Wczytaj inny plik" icon="pi pi-upload" outlined severity="secondary" @click="pickFile" />
          <Button label="Porzuć import" text severity="danger" @click="confirmAbandon = true" />
        </template>
      </div>

      <!-- Bez pliku -->
      <section
        v-if="status === 'idle'"
        class="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-surface-300 bg-surface-0 px-6 py-12 text-center dark:border-surface-600 dark:bg-surface-900"
      >
        <i class="pi pi-file-import text-4xl text-primary" aria-hidden="true" />
        <div class="flex flex-col gap-1">
          <h2 class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">Wczytaj wyciąg z Millennium Bank</h2>
          <p class="m-0 max-w-md text-sm text-surface-600 dark:text-surface-400">
            Plik CSV z historią rachunku. Transakcje i zakupy kartą rozpoznamy automatycznie - Ty sprawdzisz tylko te,
            które wymagają uwagi.
          </p>
        </div>
        <Button label="Wybierz plik CSV" icon="pi pi-upload" @click="pickFile" />
      </section>

      <!-- W trakcie -->
      <section
        v-else-if="isBusy"
        class="flex flex-col items-center gap-3 rounded-2xl border border-surface-200 bg-surface-0 px-6 py-12 text-center dark:border-surface-700 dark:bg-surface-900"
        role="status"
      >
        <ProgressSpinner style="width: 48px; height: 48px" stroke-width="4" />
        <h2 class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">
          {{ status === 'uploading' ? 'Wysyłam plik…' : 'Rozpoznaję operacje…' }}
        </h2>
        <p class="m-0 text-sm text-surface-600 dark:text-surface-400">
          {{ fileName }} · to może potrwać do minuty. Możesz wyjść - import będzie czekał.
        </p>
      </section>

      <!-- Błąd -->
      <section v-else-if="status === 'error'" class="flex flex-col gap-3">
        <Message severity="error" :closable="false">{{ errorMessage ?? 'Import się nie udał.' }}</Message>
        <div class="flex gap-2">
          <Button label="Wybierz plik ponownie" icon="pi pi-upload" @click="pickFile" />
          <Button label="Wróć" text severity="secondary" @click="abandon" />
        </div>
      </section>

      <!-- Wynik -->
      <template v-else-if="isReady">
        <Message v-for="(err, idx) in importResult?.errors ?? []" :key="idx" severity="warn" :closable="false">
          {{ err }}
        </Message>

        <div
          role="tablist"
          aria-label="Rodzaj"
          class="grid grid-cols-2 border-b border-surface-300 md:flex md:gap-1 dark:border-surface-600"
        >
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab.key"
            class="flex items-center justify-center gap-2 px-4 py-2.5 text-sm transition-colors md:text-base"
            :class="
              activeTab === tab.key
                ? 'font-bold text-surface-900 shadow-[inset_0_-3px_var(--p-primary-color)] dark:text-surface-0'
                : 'text-surface-700 hover:text-surface-900 dark:text-surface-300 dark:hover:text-surface-0'
            "
            @click="activeTab = tab.key"
          >
            {{ isMd ? tab.label : tab.short }}
            <span
              v-if="tab.attention > 0"
              class="rounded-full bg-red-100 px-2 text-xs font-semibold text-red-800 dark:bg-red-950/60 dark:text-red-300"
            >
              {{ tab.attention }}<template v-if="isMd"> do sprawdzenia</template>
            </span>
          </button>
        </div>

        <ImportTransactionsTab v-show="activeTab === 'transactions'" :compact="!isMd" />
        <ImportPurchasesTab v-show="activeTab === 'purchases'" :compact="!isMd" :cards="cards" />
      </template>
    </div>

    <template v-if="isReady" #bottom>
      <div
        class="border-t border-surface-200 bg-surface-0 px-4 py-3 shadow-[0_-6px_16px_rgba(0,0,0,0.05)] dark:border-surface-700 dark:bg-surface-900"
      >
        <div class="mx-auto flex max-w-5xl items-center gap-3">
          <span class="min-w-0 flex-1 text-sm leading-snug text-surface-700 dark:text-surface-300">
            Zaznaczono <b>{{ saveCount }}</b> {{ isMd ? 'gotowych' : '' }}
            <template v-if="laterCount > 0">
              <span class="text-surface-600 dark:text-surface-400">
                <br v-if="!isMd" /><template v-if="isMd"> · </template>{{ laterCount }} do sprawdzenia na później
              </span>
            </template>
          </span>
          <Button
            :label="saveLabel"
            :loading="saving"
            :disabled="saveCount === 0 || saving"
            class="h-11 md:h-auto"
            @click="save"
          />
        </div>
      </div>
    </template>
  </MainPageShell>
</template>
