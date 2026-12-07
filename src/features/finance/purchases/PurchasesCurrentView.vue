<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useFinancePerson } from '@/features/finance/_shared/useFinancePerson';
  import FinancePersonPills from '@/features/finance/_shared/FinancePersonPills.vue';
  import BankCsvImportControl from '@/features/finance/transactions/BankCsvImportControl.vue';
  import { usePurchasesCurrentQuery } from '@/features/finance/purchases/queries/usePurchasesQueries';
  import type { Purchase } from '@/features/finance/purchases/types';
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
   * Zakupy do spłaty (`GET /purchase/current/{userId}`): kafelki, grupy spłat (termin + karta; po terminie na górze)
   * z „Spłać kartę”, zaznaczanie zakupów → „Oznacz jako spłacone” / „Zamień na kredyt” (pasek u dołu).
   * Osoba: zalogowany, z FINANCE_PURCHASE_WRITE_ALL pigułki (wybór pamiętany w sesji; `?userId=` ustawia osobę).
   */
  UtilsService.getTypesForFinance();

  const route = useRoute();
  const router = useRouter();
  const authorizationStore = useAuthorizationStore();
  const canSelectOthers = computed(() => authorizationStore.hasAccessFinancePurchaseWriteAll);
  const {
    personId,
    isMe,
    options: personOptions,
    showPills,
    select: selectPerson,
  } = useFinancePerson(canSelectOthers, { storageKey: 'purchasesCurrentSelectedUserId' });

  // `?userId=` (np. powrót z zamiany zakupów na kredyt) - ustaw osobę i wyczyść adres.
  watch(
    () => route.query.userId,
    raw => {
      const id = Number(Array.isArray(raw) ? raw[0] : raw);
      if (!id || Number.isNaN(id)) return;
      if (canSelectOthers.value) selectPerson(id);
      void router.replace({ name: 'PurchasesCurrent', query: {} });
    },
    { immediate: true }
  );

  const purchasesQuery = usePurchasesCurrentQuery(personId);
  const loading = computed(() => purchasesQuery.isPending.value || personId.value == null);
  const { firmName, card } = usePurchaseLookup();

  // ===== Grupy spłat =====
  interface DueGroup {
    key: string;
    deadline: Date | null;
    idCard: number;
    purchases: Purchase[];
    total: number;
    overdueDays: number | null;
    daysLeft: number | null;
  }

  /** Backend grupuje po terminie - dzielimy jeszcze po karcie; w grupie rosnąco wg daty zakupu. */
  const groups = computed<DueGroup[]>(() => {
    const result: DueGroup[] = [];
    purchasesQuery.data.value?.forEach((purchases, deadlineKey) => {
      const byCard = new Map<number, Purchase[]>();
      for (const purchase of purchases) {
        if (!isPurchaseOpen(purchase)) continue;
        const list = byCard.get(purchase.idCard);
        if (list) list.push(purchase);
        else byCard.set(purchase.idCard, [purchase]);
      }
      byCard.forEach((list, idCard) => {
        const deadline = list[0].paymentDeadline;
        result.push({
          key: `${deadlineKey}|${idCard}`,
          deadline,
          idCard,
          purchases: [...list].sort((a, b) => (a.purchaseDate?.getTime() ?? 0) - (b.purchaseDate?.getTime() ?? 0)),
          total: sumPurchases(list),
          overdueDays: UtilsService.daysPastDeadline(deadline),
          daysLeft: UtilsService.daysUntilDeadline(deadline),
        });
      });
    });
    return result.sort((a, b) => (a.deadline?.getTime() ?? 0) - (b.deadline?.getTime() ?? 0));
  });
  const allPurchases = computed(() => groups.value.flatMap(group => group.purchases));
  const total = computed(() => sumPurchases(allPurchases.value));
  const cardsCount = computed(() => new Set(groups.value.map(group => group.idCard)).size);
  const overdueGroups = computed(() => groups.value.filter(group => group.overdueDays != null));
  const overdueTotal = computed(() => overdueGroups.value.reduce((sum, group) => sum + group.total, 0));
  /** Karty z zaległościami - każda raz (jedna karta może mieć zaległe spłaty z kilku terminów). */
  const overdueCards = computed(() =>
    [...new Set(overdueGroups.value.map(group => card(group.idCard)?.name ?? 'Karta'))].join(', ')
  );
  const nextGroup = computed(() => groups.value.find(group => group.overdueDays == null) ?? null);

  /** Kafelek „Najbliższa spłata” → przewija do grupy tej spłaty i na chwilę ją podświetla. */
  const groupElementId = (group: DueGroup) => `due-group-${group.key}`;
  const highlightedKey = ref<string | null>(null);
  let highlightTimer: ReturnType<typeof setTimeout> | undefined;
  function showGroup(group: DueGroup) {
    document.getElementById(groupElementId(group))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    highlightedKey.value = group.key;
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => (highlightedKey.value = null), 1600);
  }

  const shortDate = (date: Date | null) =>
    date ? date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) : 'bez terminu';
  const days = (n: number) => `${n} ${n === 1 ? 'dzień' : 'dni'}`;
  function dueLabel(group: DueGroup) {
    if (group.overdueDays != null)
      return `Spłata do ${shortDate(group.deadline)} · ${days(group.overdueDays)} po terminie`;
    if (group.daysLeft === 0) return `Spłata do ${shortDate(group.deadline)} · dziś`;
    if (group.daysLeft != null) return `Spłata do ${shortDate(group.deadline)} · za ${days(group.daysLeft)}`;
    return 'Bez terminu spłaty';
  }

  // ===== Zaznaczenie =====
  const selectedIds = ref<number[]>([]);
  watch(personId, () => (selectedIds.value = []));
  const selected = computed(() => allPurchases.value.filter(p => selectedIds.value.includes(p.id)));
  const selectedAmount = computed(() => sumPurchases(selected.value));
  const isSelected = (p: Purchase) => selectedIds.value.includes(p.id);
  function toggle(p: Purchase) {
    selectedIds.value = isSelected(p) ? selectedIds.value.filter(id => id !== p.id) : [...selectedIds.value, p.id];
  }
  const groupState = (group: DueGroup) => {
    const n = group.purchases.filter(isSelected).length;
    return { all: n === group.purchases.length && n > 0, some: n > 0 && n < group.purchases.length };
  };
  function toggleGroup(group: DueGroup) {
    const ids = group.purchases.map(p => p.id);
    selectedIds.value = groupState(group).all
      ? selectedIds.value.filter(id => !ids.includes(id))
      : [...new Set([...selectedIds.value, ...ids])];
  }
  const clearSelection = () => (selectedIds.value = []);

  // ===== Akcje =====
  const actions = ref<InstanceType<typeof PurchaseActions> | null>(null);
  const rowMenu = ref<InstanceType<typeof PurchaseRowMenu> | null>(null);
  function convertToLoan() {
    if (selected.value.length === 0) return;
    void router.push({ name: 'LoanFromPurchases', params: { purchaseIds: selected.value.map(p => p.id).join(',') } });
  }

  const cardFallbackClass = 'bg-surface-200 text-surface-700 dark:bg-surface-700 dark:text-surface-200';
  const tileClass =
    'flex min-w-0 flex-col gap-1.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900';
</script>

<template>
  <PurchaseActions ref="actions" @done="clearSelection" />
  <PurchaseRowMenu ref="rowMenu" @toggle="p => actions?.toggleStatus(p)" @remove="p => actions?.remove(p)" />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 pb-28 pt-5 md:px-6 md:py-6 md:pb-28">
      <PurchasesHeader active="current">
        <FinancePersonPills
          v-if="showPills"
          class="order-last w-full md:order-none md:w-auto"
          :options="personOptions"
          :selected="personId"
          @select="selectPerson"
        />
        <div class="hidden items-center gap-2 md:flex">
          <BankCsvImportControl label="Import z CSV" />
          <router-link
            v-slot="{ navigate }"
            :to="{ name: 'Purchase', params: { isEdit: 'false', purchaseId: 0 } }"
            custom
          >
            <Button label="Nowy zakup" icon="pi pi-plus" @click="navigate" />
          </router-link>
        </div>
      </PurchasesHeader>

      <!-- Kafelki -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <template v-if="loading">
          <div v-for="n in 3" :key="n" :class="tileClass">
            <Skeleton width="60%" height="0.9rem" />
            <Skeleton width="80%" height="1.8rem" />
          </div>
        </template>
        <template v-else>
          <div :class="tileClass" class="col-span-2 lg:col-span-1">
            <span class="text-sm font-medium text-surface-600 dark:text-surface-400">Do spłaty razem</span>
            <span class="text-2xl font-bold tabular-nums text-surface-900 md:text-[26px] dark:text-surface-0">
              {{ UtilsService.formatCurrency(total) }}
            </span>
            <span class="text-xs text-surface-600 dark:text-surface-400">
              {{
                allPurchases.length > 0
                  ? `${purchasesLabel(allPurchases.length)} · kart: ${cardsCount}`
                  : 'wszystko spłacone'
              }}
            </span>
          </div>
          <component
            :is="nextGroup ? 'button' : 'div'"
            :type="nextGroup ? 'button' : undefined"
            :class="[
              tileClass,
              nextGroup &&
                'cursor-pointer text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            ]"
            :title="nextGroup ? 'Pokaż zakupy tej spłaty' : undefined"
            @click="nextGroup && showGroup(nextGroup)"
          >
            <span class="text-sm font-medium text-surface-600 dark:text-surface-400">Najbliższa spłata</span>
            <span class="text-2xl font-bold tabular-nums text-surface-900 md:text-[26px] dark:text-surface-0">
              {{ nextGroup ? shortDate(nextGroup.deadline) : '—' }}
            </span>
            <span v-if="nextGroup" class="truncate text-xs text-surface-600 dark:text-surface-400">
              {{ card(nextGroup.idCard)?.name ?? 'Karta' }} · {{ UtilsService.formatCurrency(nextGroup.total) }}
            </span>
          </component>
          <div
            :class="
              overdueTotal > 0
                ? 'flex min-w-0 flex-col gap-1.5 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40'
                : tileClass
            "
          >
            <span
              class="text-sm font-medium"
              :class="overdueTotal > 0 ? 'text-red-700 dark:text-red-300' : 'text-surface-600 dark:text-surface-400'"
            >
              Po terminie
            </span>
            <span
              class="text-2xl font-bold tabular-nums md:text-[26px]"
              :class="overdueTotal > 0 ? 'text-red-600 dark:text-red-400' : 'text-surface-900 dark:text-surface-0'"
            >
              {{ UtilsService.formatCurrency(overdueTotal) }}
            </span>
            <span
              class="truncate text-xs"
              :class="overdueTotal > 0 ? 'text-red-700 dark:text-red-300' : 'text-surface-600 dark:text-surface-400'"
            >
              {{ overdueGroups.length > 0 ? overdueCards : 'brak zaległości' }}
            </span>
          </div>
        </template>
      </div>

      <!-- Telefon: dodawanie pod kafelkami -->
      <div class="grid grid-cols-2 gap-2 md:hidden">
        <router-link
          v-slot="{ navigate }"
          :to="{ name: 'Purchase', params: { isEdit: 'false', purchaseId: 0 } }"
          custom
        >
          <Button label="Nowy zakup" icon="pi pi-plus" class="h-11" @click="navigate" />
        </router-link>
        <BankCsvImportControl label="Import CSV" />
      </div>

      <!-- Grupy spłat -->
      <div v-if="loading" class="flex flex-col gap-3">
        <Skeleton v-for="n in 3" :key="n" height="9rem" border-radius="1rem" />
      </div>
      <p
        v-else-if="groups.length === 0"
        class="m-0 rounded-xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
      >
        <i class="pi pi-check-circle mr-1 text-green-600 dark:text-green-400" aria-hidden="true" />
        {{ isMe ? 'Wszystko spłacone.' : 'Brak zakupów do spłaty.' }}
      </p>
      <template v-else>
        <section
          v-for="group in groups"
          :id="groupElementId(group)"
          :key="group.key"
          class="scroll-mt-4 overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 transition-shadow duration-300 dark:border-surface-700 dark:bg-surface-900"
          :class="highlightedKey === group.key ? 'ring-2 ring-primary' : ''"
          :aria-label="`${card(group.idCard)?.name ?? 'Karta'} - ${dueLabel(group)}`"
        >
          <div
            class="flex flex-wrap items-center gap-3 px-4 py-3"
            :class="group.overdueDays != null ? 'bg-red-50 dark:bg-red-950/40' : 'bg-surface-50 dark:bg-surface-800/50'"
          >
            <input
              type="checkbox"
              class="h-[18px] w-[18px] shrink-0 cursor-pointer accent-primary"
              :checked="groupState(group).all"
              :indeterminate="groupState(group).some"
              :aria-label="`Zaznacz wszystkie zakupy: ${card(group.idCard)?.name ?? 'karta'}`"
              @change="toggleGroup(group)"
            />
            <img
              v-if="card(group.idCard)?.imageUrl"
              :src="card(group.idCard)?.imageUrl"
              alt=""
              class="h-8 w-12 shrink-0 rounded-md object-contain"
            />
            <span
              v-else
              class="flex h-8 w-12 shrink-0 items-center justify-center rounded-md text-xs font-bold"
              :class="cardFallbackClass"
              aria-hidden="true"
            >
              <i class="pi pi-credit-card" />
            </span>
            <div class="flex min-w-0 flex-1 flex-col">
              <span class="truncate text-[15px] font-bold text-surface-900 dark:text-surface-0">
                {{ card(group.idCard)?.name ?? 'Karta' }}
              </span>
              <span
                class="text-xs md:text-sm"
                :class="
                  group.overdueDays != null
                    ? 'font-semibold text-red-600 dark:text-red-400'
                    : 'text-surface-600 dark:text-surface-400'
                "
              >
                {{ dueLabel(group) }}
              </span>
            </div>
            <span class="text-base font-bold tabular-nums text-surface-900 md:text-lg dark:text-surface-0">
              {{ UtilsService.formatCurrency(group.total) }}
            </span>
            <Button
              label="Spłać kartę"
              size="small"
              outlined
              class="w-full md:w-auto"
              @click="actions?.markPaid(group.purchases)"
            />
          </div>

          <ul class="m-0 list-none p-0">
            <li
              v-for="purchase in group.purchases"
              :key="purchase.id"
              class="flex items-center gap-3 border-t border-surface-100 px-4 py-2.5 dark:border-surface-800"
              :class="isSelected(purchase) ? 'bg-primary/5 dark:bg-primary/10' : ''"
            >
              <input
                type="checkbox"
                class="h-[18px] w-[18px] shrink-0 cursor-pointer accent-primary"
                :checked="isSelected(purchase)"
                :aria-label="`Zaznacz: ${purchase.name}`"
                @change="toggle(purchase)"
              />
              <span
                class="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-100 text-sm font-bold text-surface-700 md:flex dark:bg-surface-800 dark:text-surface-200"
                aria-hidden="true"
              >
                {{ firmName(purchase).charAt(0).toUpperCase() }}
              </span>
              <button
                type="button"
                class="flex min-w-0 flex-1 flex-col text-left md:grid md:grid-cols-[minmax(0,1fr)_9rem_8rem] md:items-center md:gap-3"
                @click="toggle(purchase)"
              >
                <span class="flex min-w-0 flex-col">
                  <span class="truncate text-sm font-semibold text-surface-900 dark:text-surface-0">
                    {{ firmName(purchase) }}
                  </span>
                  <span class="truncate text-xs text-surface-600 dark:text-surface-400">
                    {{ purchase.name }}<span class="md:hidden"> · {{ shortDate(purchase.purchaseDate) }}</span>
                  </span>
                </span>
                <span class="hidden md:block">
                  <Tag
                    v-if="installmentPurchaseTag(purchase)"
                    :value="installmentPurchaseTag(purchase)!.label"
                    :title="installmentPurchaseTag(purchase)!.title"
                    severity="info"
                  />
                </span>
                <span class="hidden text-xs text-surface-600 md:block dark:text-surface-400">
                  kupiono {{ shortDate(purchase.purchaseDate) }}
                </span>
              </button>
              <span
                class="shrink-0 text-sm font-bold tabular-nums text-surface-900 md:w-28 md:text-right dark:text-surface-0"
              >
                {{ UtilsService.formatCurrency(purchase.amount) }}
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
      </template>
    </div>

    <PurchaseSelectionBar
      :count="selected.length"
      :amount="selectedAmount"
      @clear="clearSelection"
      @convert="convertToLoan"
      @mark-paid="actions?.markPaid(selected)"
    />
  </MainPageShell>
</template>
