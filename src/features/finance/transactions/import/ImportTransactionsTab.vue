<script setup lang="ts">
  /**
   * Zakładka „Transakcje bankowe” strony importu: 3 kafelki-przełączniki (Do sprawdzenia / Gotowe do zapisu /
   * Zapisane i w bazie), karta do sprawdzenia, lista gotowych z edycją wiersza (komputer: w miejscu, telefon:
   * arkusz od dołu), lista zapisanych. Zapis - pasek strony (`CsvImportView`).
   */
  import { computed, reactive, ref, watch } from 'vue';
  import { storeToRefs } from 'pinia';
  import { useToast } from 'primevue/usetoast';
  import ImportTile from '@/features/finance/transactions/import/ImportTile.vue';
  import ImportReviewCard from '@/features/finance/transactions/import/ImportReviewCard.vue';
  import ImportRowList, { type ImportListItem } from '@/features/finance/transactions/import/ImportRowList.vue';
  import ImportTransactionFields from '@/features/finance/transactions/import/ImportTransactionFields.vue';
  import ImportHiddenGroup from '@/features/finance/transactions/import/ImportHiddenGroup.vue';
  import { useBankCsvImportStore } from '@/features/finance/transactions/bankCsvImport.store';
  import { useFirmsStore } from '@/stores/firms';
  import { getCategoryDisplay } from '@/config/transactionCategoryIcons';
  import { UtilsService } from '@/service/UtilsService';
  import type { BankTransactionImportRow } from '@/features/finance/transactions/csvImportTypes';
  import {
    findOtherFirmId,
    formatSignedMoney,
    signedTransactionAmount,
    transactionBlockingIssue,
    transactionIssues,
  } from '@/features/finance/transactions/import/importRows';

  const props = defineProps<{ compact: boolean }>();

  const toast = useToast();
  const store = useBankCsvImportStore();
  const { transactionRows, savingTransactions, lastTransactionSaveSummary } = storeToRefs(store);
  const firmStore = useFirmsStore();

  const visible = reactive({ review: true, ready: true, done: true });
  const otherFirmId = computed(() => findOtherFirmId(firmStore.firms));

  const reviewRows = computed(() => transactionRows.value.filter(r => !r.exists && r.review));
  const readyRows = computed(() => transactionRows.value.filter(r => !r.exists && !r.review));
  const doneRows = computed(() => transactionRows.value.filter(r => r.exists));
  const selectedReady = computed(() => readyRows.value.filter(r => r.selected));

  // --- Do sprawdzenia ---
  const reviewIndex = ref(0);
  const showBlocking = ref(false);
  const current = computed(() => reviewRows.value[Math.min(reviewIndex.value, reviewRows.value.length - 1)] ?? null);
  const currentPosition = computed(() => (current.value ? reviewRows.value.indexOf(current.value) + 1 : 0));
  watch(
    () => current.value?._rowKey,
    () => (showBlocking.value = false)
  );

  function next() {
    const row = current.value;
    if (!row) return;
    if (transactionBlockingIssue(row)) {
      showBlocking.value = true;
      return;
    }
    store.confirmRow(row);
  }
  function skip() {
    if (current.value) store.skipRow(current.value);
  }
  function prev() {
    reviewIndex.value = Math.max(0, currentPosition.value - 2);
  }
  async function retry() {
    const row = current.value;
    if (!row) return;
    if (transactionBlockingIssue(row)) {
      showBlocking.value = true;
      return;
    }
    const summary = await store.saveTransactions([row]);
    if (summary.saved > 0) toast.add({ severity: 'success', summary: 'Zapisano transakcję', life: 3000 });
  }

  const allFailed = computed(() => reviewRows.value.length > 0 && reviewRows.value.every(r => r.saveError));
  const reviewHeading = computed(() => (current.value?.saveError ? 'Niezapisana' : 'Do sprawdzenia'));

  // --- Kafelki ---
  const sumOf = (rows: BankTransactionImportRow[], sign: 1 | -1) =>
    rows
      .map(signedTransactionAmount)
      .filter(a => a * sign > 0)
      .reduce((s, a) => s + a, 0);
  const money = (n: number) => formatSignedMoney(n);

  const reviewStats = computed(() => {
    const issues = reviewRows.value.map(r => transactionIssues(r, otherFirmId.value));
    return {
      noCategory: issues.filter(i => i.includes('bez kategorii')).length,
      other: issues.filter(i => i.includes('firma „Inne”')).length,
      failed: reviewRows.value.filter(r => r.saveError).length,
    };
  });
  const topCategories = computed(() => {
    const counts = new Map<string, number>();
    for (const r of selectedReady.value) {
      const name = r.transactionCategory?.name;
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name, n]) => `${name} ${n}`)
      .join(', ');
  });

  // --- Listy ---
  function toItem(r: BankTransactionImportRow): ImportListItem {
    const category = r.transactionCategory;
    return {
      key: r._rowKey,
      date: r.transactionDate,
      firm: firmStore.getFirm(r.idFirm)?.name ?? '',
      description: r.description ?? '',
      tagLabel: category?.name ?? (r.exists ? '—' : 'Wybierz kategorię'),
      tagColor: category ? (getCategoryDisplay(category)?.backgroundColor ?? null) : null,
      tagMissing: !category && !r.exists,
      amount: signedTransactionAmount(r),
      selected: r.selected,
      status: r.exists ? (r.savedNow ? 'saved' : 'exists') : null,
    };
  }
  const readyItems = computed(() => readyRows.value.map(toItem));
  const doneItems = computed(() => doneRows.value.map(toItem));

  const expandedKey = ref<string | null>(null);
  const sheetKey = ref<string | null>(null);
  function onExpand(key: string | null) {
    if (props.compact) sheetKey.value = key;
    else expandedKey.value = key;
  }
  function toggleRow(key: string) {
    const row = transactionRows.value.find(r => r._rowKey === key);
    if (row) row.selected = !row.selected;
  }
  function toggleAll(value: boolean) {
    readyRows.value.forEach(r => (r.selected = value));
  }

  defineExpose({ reviewCount: computed(() => reviewRows.value.length) });
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="grid grid-cols-3 gap-2 md:gap-3">
      <ImportTile
        :label="allFailed ? 'Niezapisane' : 'Do sprawdzenia'"
        :count="reviewRows.length"
        tone="danger"
        :visible="visible.review"
        :compact="compact"
        @toggle="visible.review = !visible.review"
      >
        <template v-if="reviewRows.length">
          <span>
            {{
              [
                reviewStats.noCategory && `${reviewStats.noCategory} bez kat${compact ? '.' : 'egorii'}`,
                reviewStats.other && `${reviewStats.other} „Inne”`,
                reviewStats.failed && `${reviewStats.failed} niezapis.`,
              ]
                .filter(Boolean)
                .join(' · ')
            }}
          </span>
          <span v-if="!compact">
            {{
              [sumOf(reviewRows, -1), sumOf(reviewRows, 1)]
                .filter(n => n !== 0)
                .map(money)
                .join(' · ')
            }}
          </span>
        </template>
        <span v-else>wszystko sprawdzone</span>
      </ImportTile>
      <ImportTile
        :label="compact ? 'Gotowe' : 'Gotowe do zapisu'"
        :count="readyRows.length"
        tone="primary"
        :visible="visible.ready"
        :compact="compact"
        @toggle="visible.ready = !visible.ready"
      >
        <span>
          {{ compact ? '' : 'wydatki '
          }}<b class="text-surface-800 dark:text-surface-200">{{ money(sumOf(selectedReady, -1)) }}</b>
          ·
          <b class="text-emerald-700 dark:text-emerald-400">{{ money(sumOf(selectedReady, 1)) }}</b>
        </span>
        <span v-if="!compact && selectedReady.length !== readyRows.length">
          zaznaczone: {{ selectedReady.length }} z {{ readyRows.length }}
        </span>
        <span v-else-if="!compact && topCategories">najczęściej: {{ topCategories }}</span>
      </ImportTile>
      <ImportTile
        :label="compact ? 'W bazie' : 'Zapisane i w bazie'"
        :count="doneRows.length"
        tone="success"
        :visible="visible.done"
        :compact="compact"
        @toggle="visible.done = !visible.done"
      >
        <span>zapisane teraz: {{ doneRows.filter(r => r.savedNow).length }}</span>
        <span v-if="!compact">były już w bazie: {{ doneRows.filter(r => !r.savedNow).length }}</span>
      </ImportTile>
    </div>
    <p v-if="!compact" class="-mt-2 m-0 text-sm text-surface-600 dark:text-surface-400">
      Kliknięcie kafelka włącza / wyłącza jego wiersze.
    </p>

    <Message
      v-if="lastTransactionSaveSummary && lastTransactionSaveSummary.failed > 0"
      severity="warn"
      :closable="false"
    >
      Zapisano {{ lastTransactionSaveSummary.saved }} z
      {{ lastTransactionSaveSummary.saved + lastTransactionSaveSummary.failed }} transakcji. Niezapisane są w „Do
      sprawdzenia” - popraw i kliknij „Ponów”. Zapisane nie zostaną dodane drugi raz.
    </Message>

    <!-- Do sprawdzenia -->
    <template v-if="reviewRows.length">
      <ImportReviewCard
        v-if="visible.review && current"
        :heading="reviewHeading"
        :title="current.description || 'Bez opisu'"
        :subtitle="UtilsService.formatTransactionType(current.transactionType)"
        :amount="signedTransactionAmount(current)"
        :date="current.transactionDate"
        :position="currentPosition"
        :total="reviewRows.length"
        :issues="transactionIssues(current, otherFirmId)"
        :error="current.saveError"
        :blocking="transactionBlockingIssue(current)"
        :show-blocking="showBlocking"
        :saving="savingTransactions"
        @next="next"
        @skip="skip"
        @prev="prev"
        @retry="retry"
      >
        <ImportTransactionFields :key="current._rowKey" :row-key="current._rowKey" id-prefix="tx-review" />
      </ImportReviewCard>
      <ImportHiddenGroup
        v-else-if="!visible.review"
        label="Do sprawdzenia"
        :count="reviewRows.length"
        @show="visible.review = true"
      />
    </template>

    <!-- Gotowe -->
    <template v-if="readyRows.length">
      <ImportRowList
        v-if="visible.ready"
        title="Gotowe do zapisu"
        hint="kliknij wiersz, żeby poprawić"
        :items="readyItems"
        selectable
        expandable
        :inline="!compact"
        :compact="compact"
        :expanded-key="expandedKey"
        @toggle="toggleRow"
        @toggle-all="toggleAll"
        @expand="onExpand"
      >
        <template #editor="{ item }">
          <ImportTransactionFields :row-key="item.key" :id-prefix="`tx-${item.key}`" />
          <div class="mt-3 flex justify-end">
            <Button label="Zwiń" outlined severity="secondary" size="small" @click="expandedKey = null" />
          </div>
        </template>
      </ImportRowList>
      <ImportHiddenGroup v-else label="Gotowe do zapisu" :count="readyRows.length" @show="visible.ready = true" />
    </template>

    <!-- Zapisane i w bazie -->
    <template v-if="doneRows.length">
      <ImportRowList v-if="visible.done" title="Zapisane i w bazie" :items="doneItems" :compact="compact" />
      <ImportHiddenGroup v-else label="Zapisane i w bazie" :count="doneRows.length" @show="visible.done = true" />
    </template>

    <p
      v-if="transactionRows.length === 0"
      class="m-0 rounded-2xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
    >
      W pliku nie ma transakcji bankowych.
    </p>

    <!-- Telefon: edycja wiersza w arkuszu -->
    <Drawer
      :visible="sheetKey !== null"
      position="bottom"
      header="Popraw transakcję"
      class="h-auto max-h-[90vh] rounded-t-2xl"
      @update:visible="v => !v && (sheetKey = null)"
    >
      <ImportTransactionFields v-if="sheetKey" :key="sheetKey" :row-key="sheetKey" id-prefix="tx-sheet" />
      <Button label="Gotowe" class="mt-4 w-full" @click="sheetKey = null" />
    </Drawer>
  </div>
</template>
