<script setup lang="ts">
  /**
   * Zakładka „Zakupy kartą” strony importu: 3 kafelki-przełączniki (Do sprawdzenia / Gotowe do zapisu /
   * Zapisane i w bazie), karta do sprawdzenia (firma „Inne”, brak karty, błąd zapisu), lista gotowych
   * z „Karta dla wszystkich zaznaczonych”, lista zapisanych.
   */
  import { computed, reactive, ref, watch } from 'vue';
  import { storeToRefs } from 'pinia';
  import { useToast } from 'primevue/usetoast';
  import ImportTile from '@/features/finance/transactions/import/ImportTile.vue';
  import ImportReviewCard from '@/features/finance/transactions/import/ImportReviewCard.vue';
  import ImportRowList, { type ImportListItem } from '@/features/finance/transactions/import/ImportRowList.vue';
  import ImportPurchaseFields from '@/features/finance/transactions/import/ImportPurchaseFields.vue';
  import ImportHiddenGroup from '@/features/finance/transactions/import/ImportHiddenGroup.vue';
  import { useBankCsvImportStore } from '@/features/finance/transactions/bankCsvImport.store';
  import { useFirmsStore } from '@/stores/firms';
  import { UtilsService } from '@/service/UtilsService';
  import type { Card } from '@/features/finance/cards/types';
  import type { PurchaseImportRow } from '@/features/finance/transactions/csvImportTypes';
  import {
    findOtherFirmId,
    parseImportAmount,
    purchaseBlockingIssue,
    purchaseIssues,
  } from '@/features/finance/transactions/import/importRows';

  const props = defineProps<{ compact: boolean; cards: Card[] }>();

  const toast = useToast();
  const store = useBankCsvImportStore();
  const { purchaseRows, savingPurchases, lastPurchaseSaveSummary } = storeToRefs(store);
  const firmStore = useFirmsStore();

  const visible = reactive({ review: true, ready: true, done: true });
  const otherFirmId = computed(() => findOtherFirmId(firmStore.firms));
  const cardIds = computed(() => props.cards.map(c => c.id));
  const cardName = (id: number) => props.cards.find(c => c.id === id)?.name ?? null;

  const reviewRows = computed(() => purchaseRows.value.filter(r => !r.exists && r.review));
  const readyRows = computed(() => purchaseRows.value.filter(r => !r.exists && !r.review));
  const doneRows = computed(() => purchaseRows.value.filter(r => r.exists));
  const selectedReady = computed(() => readyRows.value.filter(r => r.selected));

  const sum = (rows: PurchaseImportRow[]) => rows.reduce((s, r) => s + parseImportAmount(r.amount), 0);
  const money = (n: number) => UtilsService.formatCurrency(n) ?? '';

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
    if (purchaseBlockingIssue(row, cardIds.value)) {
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
    if (purchaseBlockingIssue(row, cardIds.value)) {
      showBlocking.value = true;
      return;
    }
    const summary = await store.savePurchases(cardIds.value, [row]);
    if (summary.saved > 0) toast.add({ severity: 'success', summary: 'Zapisano zakup', life: 3000 });
  }

  const allFailed = computed(() => reviewRows.value.length > 0 && reviewRows.value.every(r => r.saveError));

  // --- Kafelki ---
  const reviewStats = computed(() => {
    const issues = reviewRows.value.map(r => purchaseIssues(r, otherFirmId.value, cardIds.value));
    return {
      noCard: issues.filter(i => i.includes('bez karty')).length,
      other: issues.filter(i => i.includes('firma „Inne”')).length,
      failed: reviewRows.value.filter(r => r.saveError).length,
    };
  });
  const cardsBreakdown = computed(() => {
    const counts = new Map<string, number>();
    for (const r of selectedReady.value) {
      const name = cardName(r.idCard) ?? 'bez karty';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, n]) => `${name} ${n}`)
      .join(' · ');
  });

  // --- Listy ---
  function toItem(r: PurchaseImportRow): ImportListItem {
    const name = cardName(r.idCard);
    return {
      key: r._rowKey,
      date: r.purchaseDate,
      firm: firmStore.getFirm(r.idFirm)?.name ?? '',
      description: r.name ?? '',
      tagLabel: name ? `karta ${name}` : r.exists ? '—' : 'Wybierz kartę',
      tagColor: null,
      tagMissing: !name && !r.exists,
      amount: -parseImportAmount(r.amount),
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
    const row = purchaseRows.value.find(r => r._rowKey === key);
    if (row) row.selected = !row.selected;
  }
  function toggleAll(value: boolean) {
    readyRows.value.forEach(r => (r.selected = value));
  }

  const bulkCardId = ref<number | null>(null);
  const activeCards = computed(() =>
    props.cards.filter(c => c.activeStatus === 'ACTIVE').sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  );
  function applyCard(id: number | null) {
    if (id === null) return;
    selectedReady.value.forEach(r => (r.idCard = id));
    toast.add({
      severity: 'info',
      summary: `Ustawiono kartę ${cardName(id) ?? ''}`,
      detail: `${selectedReady.value.length} zaznaczonych zakupów`,
      life: 2500,
    });
    bulkCardId.value = null;
  }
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
                reviewStats.noCard && `${reviewStats.noCard} bez karty`,
                reviewStats.other && `${reviewStats.other} „Inne”`,
                reviewStats.failed && `${reviewStats.failed} niezapis.`,
              ]
                .filter(Boolean)
                .join(' · ')
            }}
          </span>
          <span v-if="!compact">{{ money(sum(reviewRows)) }}</span>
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
        <span
          ><b class="text-surface-800 dark:text-surface-200">{{ money(sum(selectedReady)) }}</b></span
        >
        <span v-if="!compact && cardsBreakdown">{{ cardsBreakdown }}</span>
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
        <span v-if="!compact">
          <template v-if="doneRows.some(r => r.savedNow)">
            {{ money(sum(doneRows.filter(r => r.savedNow))) }} ·
            <router-link :to="{ name: 'PurchasesCurrent' }" class="font-semibold text-primary" @click.stop>
              Do spłaty
            </router-link>
          </template>
          <template v-else>były już w bazie: {{ doneRows.length }}</template>
        </span>
      </ImportTile>
    </div>
    <p v-if="!compact" class="-mt-2 m-0 text-sm text-surface-600 dark:text-surface-400">
      Kliknięcie kafelka włącza / wyłącza jego wiersze.
    </p>

    <Message v-if="lastPurchaseSaveSummary && lastPurchaseSaveSummary.failed > 0" severity="warn" :closable="false">
      Zapisano {{ lastPurchaseSaveSummary.saved }} z
      {{ lastPurchaseSaveSummary.saved + lastPurchaseSaveSummary.failed }} zakupów. Niezapisane są w „Do sprawdzenia” -
      popraw i kliknij „Ponów”. Zapisane nie zostaną dodane drugi raz.
    </Message>

    <template v-if="reviewRows.length">
      <ImportReviewCard
        v-if="visible.review && current"
        :heading="current.saveError ? 'Niezapisany' : 'Do sprawdzenia'"
        :title="current.name || 'Bez nazwy'"
        :subtitle="cardName(current.idCard) ? `karta ${cardName(current.idCard)}` : 'karta nierozpoznana'"
        :amount="-parseImportAmount(current.amount)"
        :date="current.purchaseDate"
        :position="currentPosition"
        :total="reviewRows.length"
        :issues="purchaseIssues(current, otherFirmId, cardIds)"
        :error="current.saveError"
        :blocking="purchaseBlockingIssue(current, cardIds)"
        :show-blocking="showBlocking"
        :saving="savingPurchases"
        @next="next"
        @skip="skip"
        @prev="prev"
        @retry="retry"
      >
        <ImportPurchaseFields :key="current._rowKey" :row-key="current._rowKey" id-prefix="pu-review" :cards="cards" />
      </ImportReviewCard>
      <ImportHiddenGroup
        v-else-if="!visible.review"
        label="Do sprawdzenia"
        :count="reviewRows.length"
        @show="visible.review = true"
      />
    </template>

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
        <template #actions>
          <label for="pu-bulk-card" class="text-sm text-surface-600 dark:text-surface-400">
            {{ compact ? 'Karta:' : 'Karta dla zaznaczonych:' }}
          </label>
          <Select
            v-model="bulkCardId"
            input-id="pu-bulk-card"
            :options="activeCards"
            option-label="name"
            option-value="id"
            placeholder="Wybierz"
            size="small"
            class="min-w-32"
            :disabled="selectedReady.length === 0"
            @update:model-value="applyCard"
          />
        </template>
        <template #editor="{ item }">
          <ImportPurchaseFields :row-key="item.key" :id-prefix="`pu-${item.key}`" :cards="cards" />
          <div class="mt-3 flex justify-end">
            <Button label="Zwiń" outlined severity="secondary" size="small" @click="expandedKey = null" />
          </div>
        </template>
      </ImportRowList>
      <ImportHiddenGroup v-else label="Gotowe do zapisu" :count="readyRows.length" @show="visible.ready = true" />
    </template>

    <template v-if="doneRows.length">
      <ImportRowList v-if="visible.done" title="Zapisane i w bazie" :items="doneItems" :compact="compact" />
      <ImportHiddenGroup v-else label="Zapisane i w bazie" :count="doneRows.length" @show="visible.done = true" />
    </template>

    <p
      v-if="purchaseRows.length === 0"
      class="m-0 rounded-2xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
    >
      W pliku nie ma zakupów kartą.
    </p>

    <Drawer
      :visible="sheetKey !== null"
      position="bottom"
      header="Popraw zakup"
      class="h-auto max-h-[90vh] rounded-t-2xl"
      @update:visible="v => !v && (sheetKey = null)"
    >
      <ImportPurchaseFields v-if="sheetKey" :key="sheetKey" :row-key="sheetKey" id-prefix="pu-sheet" :cards="cards" />
      <Button label="Gotowe" class="mt-4 w-full" @click="sheetKey = null" />
    </Drawer>
  </div>
</template>
