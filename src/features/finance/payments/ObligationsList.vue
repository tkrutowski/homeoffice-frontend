<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useRouter, type RouteLocationRaw } from 'vue-router';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { useToast } from 'primevue/usetoast';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useFinancePerson } from '@/features/finance/_shared/useFinancePerson';
  import FinancePersonPills from '@/features/finance/_shared/FinancePersonPills.vue';
  import { useLoansPageQuery } from '@/features/finance/loans/queries/useLoansQueries';
  import { useFeesPageQuery } from '@/features/finance/fees/queries/useFeesQueries';
  import { useDeleteLoanMutation } from '@/features/finance/loans/queries/useLoansMutations';
  import { useDeleteFeeMutation } from '@/features/finance/fees/queries/useFeesMutations';
  import type { Loan } from '@/features/finance/loans/types';
  import type { Fee } from '@/features/finance/fees/types';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import {
    scheduleFromFee,
    scheduleFromLoan,
    type PaymentSchedule,
    type ScheduleKind,
  } from '@/features/finance/payments/paymentSchedule';
  import PaymentStatusConfirm from '@/features/finance/payments/PaymentStatusConfirm.vue';
  import { escapeHtml } from '@/features/finance/purchases/usePurchaseLookup';

  /**
   * Lista kredytów albo opłat (`LoansView` / `FeesView`, prop `kind`) jako karty zamiast DataTable: postęp spłaty,
   * pozostało, następna / zaległa rata (model `paymentSchedule.ts`, ten sam co strona harmonogramu). Karta prowadzi do
   * harmonogramu. Filtry: wyszukiwanie, status (backend; `localStorage.selectedFilterLoans|Fees`), bank / firma,
   * osoba (z *_READ_ALL także „Wszyscy”), sortowanie. Zaznaczanie kart - pasek z sumą pozostałą i następnymi ratami
   * (jak dawne „Wybrane”), pod listą „Przefiltrowane (pozostało)”.
   */
  const props = defineProps<{ kind: ScheduleKind }>();

  /** Lista bez stronicowania - kilkadziesiąt pozycji; ostrzeżenie, gdyby było ich więcej. */
  const PAGE_SIZE = 500;

  const router = useRouter();
  const toast = useToast();
  const authorizationStore = useAuthorizationStore();
  const isLoan = computed(() => props.kind === 'loan');

  const texts = computed(() =>
    isLoan.value
      ? {
          title: 'Kredyty',
          add: 'Nowy kredyt',
          issuer: 'Bank',
          search: 'Szukaj kredytu',
          one: 'kredyt',
          paidUnit: 'rat',
          empty: 'Brak kredytów dla wybranych filtrów.',
          statusKey: 'selectedFilterLoans',
          personKey: 'loansListSelectedUserId',
        }
      : {
          title: 'Opłaty',
          add: 'Nowa opłata',
          issuer: 'Firma',
          search: 'Szukaj opłaty',
          one: 'opłata',
          paidUnit: 'wpłat',
          empty: 'Brak opłat dla wybranych filtrów.',
          statusKey: 'selectedFilterFees',
          personKey: 'feesListSelectedUserId',
        }
  );

  // ===== Osoba =====
  const ALL_PEOPLE = -1;
  const canSeeAll = computed(() =>
    isLoan.value ? authorizationStore.hasAccessFinanceLoanReadAll : authorizationStore.hasAccessFinanceFeeReadAll
  );
  const canEdit = computed(() =>
    isLoan.value ? authorizationStore.hasAccessFinanceLoan : authorizationStore.hasAccessFinanceFee
  );
  const person = useFinancePerson(canSeeAll, { storageKey: texts.value.personKey });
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
  type StatusFilter = 'TO_PAY' | 'PAID' | 'ALL';
  const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: 'TO_PAY', label: 'W trakcie' },
    { value: 'PAID', label: 'Spłacone' },
    { value: 'ALL', label: 'Wszystkie' },
  ];
  const savedStatus = localStorage.getItem(texts.value.statusKey);
  const status = ref<StatusFilter>(STATUS_FILTERS.find(f => f.value === savedStatus)?.value ?? 'TO_PAY');
  watch(status, value => localStorage.setItem(texts.value.statusKey, value));
  const search = ref('');
  const issuer = ref<string | null>(null);

  type SortKey = 'next' | 'name' | 'remaining' | 'end';
  const SORTS: { value: SortKey; label: string }[] = [
    { value: 'next', label: 'Najbliższa rata' },
    { value: 'remaining', label: 'Najwięcej do spłaty' },
    { value: 'end', label: 'Najbliższy koniec' },
    { value: 'name', label: 'Nazwa' },
  ];
  const sort = ref<SortKey>('next');

  // ===== Dane =====
  const pageParams = computed(() => ({
    page: 0,
    size: PAGE_SIZE,
    sort: 'id',
    direction: 'DESC' as const,
    idUser: allPeople.value ? null : person.personId.value,
    status: status.value === 'ALL' ? null : status.value,
  }));
  const loansQuery = useLoansPageQuery(pageParams, isLoan);
  const feesQuery = useFeesPageQuery(pageParams, () => !isLoan.value);
  const activeQuery = computed(() => (isLoan.value ? loansQuery : feesQuery));
  const loading = computed(
    () => activeQuery.value.isPending.value || (!allPeople.value && person.personId.value == null)
  );
  const totalElements = computed(() => activeQuery.value.data.value?.totalElements ?? 0);

  interface Item {
    key: string;
    schedule: PaymentSchedule;
    meta: string;
    detailsRoute: RouteLocationRaw;
    editRoute: RouteLocationRaw;
  }

  const today = new Date();
  const items = computed<Item[]>(() => {
    if (isLoan.value) {
      return (loansQuery.data.value?.content ?? []).map((loan: Loan) => ({
        key: `loan-${loan.id}`,
        schedule: scheduleFromLoan(loan, today),
        meta: [
          loan.bank?.name,
          UtilsService.formatCurrency(loan.amount),
          `rata ${UtilsService.formatCurrency(loan.installmentAmount)}`,
        ]
          .filter(Boolean)
          .join(' · '),
        detailsRoute: { name: 'PaymentLoan', params: { id: loan.id } },
        editRoute: { name: 'Loan', params: { isEdit: 'true', loanId: loan.id } },
      }));
    }
    return (feesQuery.data.value?.content ?? []).map((fee: Fee) => ({
      key: `fee-${fee.id}`,
      schedule: scheduleFromFee(fee, today),
      meta: [fee.firm?.name, fee.feeFrequency?.viewName, `${UtilsService.formatCurrency(fee.amount)} za wpłatę`]
        .filter(Boolean)
        .join(' · '),
      detailsRoute: { name: 'PaymentFee', params: { id: fee.id } },
      editRoute: { name: 'Fee', params: { isEdit: 'true', feeId: fee.id } },
    }));
  });

  const issuerOptions = computed(() =>
    [...new Set(items.value.map(item => item.schedule.issuerName).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'pl')
    )
  );
  watch(issuerOptions, options => {
    if (issuer.value && !options.includes(issuer.value)) issuer.value = null;
  });

  const isOpen = (s: PaymentSchedule) => s.status !== PaymentStatus.PAID;
  const nextTime = (s: PaymentSchedule) => s.next?.deadline?.getTime() ?? Number.POSITIVE_INFINITY;

  const filtered = computed(() => {
    const q = search.value.trim().toLowerCase();
    const list = items.value.filter(item => {
      if (issuer.value && item.schedule.issuerName !== issuer.value) return false;
      if (!q) return true;
      return `${item.schedule.name} ${item.meta}`.toLowerCase().includes(q);
    });
    const byName = (a: Item, b: Item) => a.schedule.name.localeCompare(b.schedule.name, 'pl');
    return [...list].sort((a, b) => {
      const sa = a.schedule;
      const sb = b.schedule;
      if (sort.value === 'name') return byName(a, b);
      // Spłacone zawsze na końcu.
      const open = Number(isOpen(sb)) - Number(isOpen(sa));
      if (open !== 0) return open;
      if (sort.value === 'remaining') return sb.remainingSum - sa.remainingSum || byName(a, b);
      if (sort.value === 'end')
        return (sa.endDate?.getTime() ?? Infinity) - (sb.endDate?.getTime() ?? Infinity) || byName(a, b);
      return nextTime(sa) - nextTime(sb) || byName(a, b);
    });
  });

  // ===== Kafelki =====
  const openItems = computed(() => items.value.filter(item => isOpen(item.schedule)));
  const remainingTotal = computed(() => openItems.value.reduce((sum, item) => sum + item.schedule.remainingSum, 0));
  const monthTotal = computed(() =>
    items.value.reduce(
      (sum, item) =>
        sum +
        item.schedule.installments
          .filter(
            i =>
              i.state !== 'skipped' &&
              i.deadline?.getFullYear() === today.getFullYear() &&
              i.deadline?.getMonth() === today.getMonth()
          )
          .reduce((s, i) => s + i.toPay, 0),
      0
    )
  );
  const nearestMonthItem = computed(
    () =>
      openItems.value
        .filter(item => item.schedule.next?.deadline && item.schedule.next.state !== 'overdue')
        .sort((a, b) => nextTime(a.schedule) - nextTime(b.schedule))[0] ?? null
  );
  const nearestEnd = computed(
    () =>
      openItems.value
        .filter(item => item.schedule.endDate)
        .sort((a, b) => a.schedule.endDate!.getTime() - b.schedule.endDate!.getTime())[0] ?? null
  );
  const overdueCount = computed(() => openItems.value.filter(item => item.schedule.next?.state === 'overdue').length);

  // ===== Zaznaczenie =====
  const selectedKeys = ref<string[]>([]);
  watch(pageParams, () => (selectedKeys.value = []), { deep: true });
  const selected = computed(() => items.value.filter(item => selectedKeys.value.includes(item.key)));
  const selectedRemaining = computed(() => selected.value.reduce((sum, item) => sum + item.schedule.remainingSum, 0));
  const selectedNext = computed(() => selected.value.reduce((sum, item) => sum + (item.schedule.next?.toPay ?? 0), 0));
  function toggle(item: Item) {
    selectedKeys.value = selectedKeys.value.includes(item.key)
      ? selectedKeys.value.filter(k => k !== item.key)
      : [...selectedKeys.value, item.key];
  }
  const filteredRemaining = computed(() =>
    filtered.value.filter(item => isOpen(item.schedule)).reduce((sum, item) => sum + item.schedule.remainingSum, 0)
  );

  // ===== Akcje =====
  const statusConfirm = ref<InstanceType<typeof PaymentStatusConfirm> | null>(null);
  const deleteLoan = useDeleteLoanMutation();
  const deleteFee = useDeleteFeeMutation();
  const toDelete = ref<Item | null>(null);
  const deleteMessage = computed(() => {
    if (!toDelete.value) return '';
    const extra = isLoan.value ? '<br/><small>Zakupy zamienione na ten kredyt wrócą do „Do spłaty”.</small>' : '';
    return `<b>${escapeHtml(toDelete.value.schedule.name)}</b> zostanie usunięt${isLoan.value ? 'y' : 'a'} razem z harmonogramem rat.${extra}`;
  });
  async function confirmDelete() {
    const item = toDelete.value;
    toDelete.value = null;
    if (!item) return;
    try {
      if (isLoan.value) await deleteLoan.mutateAsync(item.schedule.payment.id);
      else await deleteFee.mutateAsync(item.schedule.payment.id);
      toast.add({ severity: 'success', summary: 'Usunięto', detail: item.schedule.name, life: 3000 });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: (error as Error)?.message ?? 'Błąd',
        detail: `Nie usunięto: ${item.schedule.name}`,
        life: 5000,
      });
    }
  }

  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const menuItem = ref<Item | null>(null);
  const menuModel = computed<MenuItem[]>(() => {
    const item = menuItem.value;
    if (!item) return [];
    const s = item.schedule;
    const entries: MenuItem[] = [
      { label: 'Harmonogram', icon: 'pi pi-list', command: () => void router.push(item.detailsRoute) },
    ];
    if (!canEdit.value) return entries;
    entries.push({ label: 'Edytuj', icon: 'pi pi-pencil', command: () => void router.push(item.editRoute) });
    if (!isLoan.value)
      entries.push({
        label: 'Kopiuj opłatę',
        icon: 'pi pi-copy',
        command: () =>
          void router.push({ name: 'Fee', params: { isEdit: 'false', feeId: 0 }, query: { copyFromId: s.payment.id } }),
      });
    entries.push(
      {
        label: s.status === PaymentStatus.PAID ? 'Oznacz jako do spłaty' : 'Oznacz jako spłacony',
        icon: 'pi pi-check',
        command: () => statusConfirm.value?.ask(s.payment),
      },
      {
        label: 'Usuń',
        icon: 'pi pi-trash',
        class: 'text-red-600 dark:text-red-400',
        command: () => (toDelete.value = item),
      }
    );
    return entries;
  });
  function openMenu(event: Event, item: Item) {
    menuItem.value = item;
    menu.value?.toggle(event);
  }

  // ===== Wygląd =====
  const shortDate = (d: Date | null) =>
    d ? d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const monthYear = (d: Date | null) => (d ? d.toLocaleDateString('pl-PL', { month: 'short', year: 'numeric' }) : '—');
  function nextLine(s: PaymentSchedule): { text: string; amount: string; tone: 'overdue' | 'done' | 'normal' } {
    if (s.status === PaymentStatus.PAID || !s.next)
      return { text: 'Spłacony', amount: UtilsService.formatCurrency(s.paidSum) ?? '', tone: 'done' };
    const amount = UtilsService.formatCurrency(s.next.toPay) ?? '';
    if (s.next.state === 'overdue') {
      const days = UtilsService.daysPastDeadline(s.next.deadline) ?? 0;
      return {
        text: `Zaległa rata ${shortDate(s.next.deadline)} · ${days} ${days === 1 ? 'dzień' : 'dni'}`,
        amount,
        tone: 'overdue',
      };
    }
    return { text: `Następna rata ${shortDate(s.next.deadline)}`, amount, tone: 'normal' };
  }
  const nextLineClass = {
    overdue: 'bg-red-50 font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300',
    done: 'bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300',
    normal: 'bg-surface-50 text-surface-700 dark:bg-surface-800 dark:text-surface-200',
  };
  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
  const tileClass =
    'flex min-w-0 flex-col gap-1.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900';
  const newRoute = computed<RouteLocationRaw>(() =>
    isLoan.value
      ? { name: 'Loan', params: { isEdit: 'false', loanId: 0 } }
      : { name: 'Fee', params: { isEdit: 'false', feeId: 0 } }
  );
</script>

<template>
  <PaymentStatusConfirm ref="statusConfirm" />
  <ConfirmationDialog
    :visible="toDelete !== null"
    :title="isLoan ? 'Usunąć kredyt?' : 'Usunąć opłatę?'"
    :msg="deleteMessage"
    label="Usuń"
    @save="confirmDelete"
    @cancel="toDelete = null"
  />
  <Menu ref="menu" :model="menuModel" popup />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 pb-28 pt-5 md:px-6 md:py-6 md:pb-28">
      <!-- Nagłówek -->
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">{{ texts.title }}</h1>
        <span class="flex-1" />
        <FinancePersonPills
          v-if="person.showPills.value"
          class="order-last w-full md:order-none md:w-auto"
          :options="personOptions"
          :selected="selectedPerson"
          @select="selectPerson"
        />
        <router-link v-if="canEdit" v-slot="{ navigate }" :to="newRoute" custom>
          <Button :label="texts.add" icon="pi pi-plus" @click="navigate" />
        </router-link>
      </div>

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
            <span class="text-sm font-medium text-surface-600 dark:text-surface-400">Pozostało do spłaty</span>
            <span class="text-2xl font-bold tabular-nums text-surface-900 md:text-[26px] dark:text-surface-0">
              {{ UtilsService.formatCurrency(remainingTotal) }}
            </span>
            <span
              class="text-xs"
              :class="
                overdueCount > 0
                  ? 'font-semibold text-red-600 dark:text-red-400'
                  : 'text-surface-600 dark:text-surface-400'
              "
            >
              {{ openItems.length }} w trakcie{{ overdueCount > 0 ? ` · zaległe: ${overdueCount}` : '' }}
            </span>
          </div>
          <div :class="tileClass">
            <span class="text-sm font-medium text-surface-600 dark:text-surface-400">Raty w tym miesiącu</span>
            <span class="text-2xl font-bold tabular-nums text-surface-900 md:text-[26px] dark:text-surface-0">
              {{ UtilsService.formatCurrency(monthTotal) }}
            </span>
            <span v-if="nearestMonthItem" class="truncate text-xs text-surface-600 dark:text-surface-400">
              najbliższa {{ shortDate(nearestMonthItem.schedule.next!.deadline) }} ·
              {{ nearestMonthItem.schedule.name }}
            </span>
          </div>
          <div :class="tileClass">
            <span class="text-sm font-medium text-surface-600 dark:text-surface-400">Najbliższy koniec</span>
            <span class="text-2xl font-bold tabular-nums text-surface-900 md:text-[26px] dark:text-surface-0">
              {{ nearestEnd ? monthYear(nearestEnd.schedule.endDate) : '—' }}
            </span>
            <span v-if="nearestEnd" class="truncate text-xs text-surface-600 dark:text-surface-400">
              {{ nearestEnd.schedule.name }} · zostało {{ nearestEnd.schedule.remainingCount }}
            </span>
          </div>
        </template>
      </div>

      <!-- Filtry -->
      <div class="flex flex-wrap items-center gap-2">
        <IconField class="w-full md:w-72">
          <InputIcon class="pi pi-search" />
          <InputText v-model="search" :placeholder="texts.search" class="h-11 w-full md:h-auto" />
        </IconField>
        <div role="group" aria-label="Status" class="grid flex-1 grid-cols-3 gap-1.5 md:flex md:flex-none">
          <button
            v-for="f in STATUS_FILTERS"
            :key="f.value"
            type="button"
            class="inline-flex min-h-10 items-center justify-center rounded-full border px-3.5 text-sm transition-colors md:min-h-9"
            :class="pillClass(status === f.value)"
            :aria-pressed="status === f.value"
            @click="status = f.value"
          >
            {{ f.label }}
          </button>
        </div>
        <Select
          v-if="issuerOptions.length > 1"
          v-model="issuer"
          :options="issuerOptions"
          :placeholder="texts.issuer"
          show-clear
          class="w-44"
        />
        <span class="hidden flex-1 md:block" />
        <Select
          v-model="sort"
          :options="SORTS"
          option-label="label"
          option-value="value"
          class="w-52"
          aria-label="Sortowanie"
        />
      </div>

      <!-- Lista -->
      <div v-if="loading" class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Skeleton v-for="n in 4" :key="n" height="11rem" border-radius="1rem" />
      </div>
      <p
        v-else-if="filtered.length === 0"
        class="m-0 rounded-xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
      >
        {{ texts.empty }}
      </p>
      <div v-else class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <article
          v-for="item in filtered"
          :key="item.key"
          class="flex cursor-pointer flex-col gap-3 rounded-2xl border bg-surface-0 p-4 transition-shadow hover:shadow-md dark:bg-surface-900"
          :class="[
            item.schedule.next?.state === 'overdue'
              ? 'border-red-300 dark:border-red-800'
              : 'border-surface-200 dark:border-surface-700',
            selectedKeys.includes(item.key) ? 'ring-2 ring-primary/60' : '',
          ]"
          @click="router.push(item.detailsRoute)"
        >
          <div class="flex items-start gap-3">
            <input
              type="checkbox"
              class="mt-1 h-[18px] w-[18px] shrink-0 cursor-pointer accent-primary"
              :checked="selectedKeys.includes(item.key)"
              :aria-label="`Zaznacz: ${item.schedule.name}`"
              @click.stop
              @change="toggle(item)"
            />
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="flex min-w-0 items-center gap-2">
                <router-link
                  :to="item.detailsRoute"
                  class="truncate text-base font-bold text-surface-900 hover:text-primary dark:text-surface-0"
                  @click.stop
                >
                  {{ item.schedule.name }}
                </router-link>
                <Tag v-if="item.schedule.status === PaymentStatus.PAID" value="Spłacony" severity="success" />
              </span>
              <span class="truncate text-sm text-surface-600 dark:text-surface-400">{{ item.meta }}</span>
            </div>
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              size="small"
              aria-haspopup="true"
              :aria-label="`Więcej: ${item.schedule.name}`"
              @click.stop="openMenu($event, item)"
            />
          </div>

          <div class="flex flex-col gap-1.5">
            <div
              class="h-2 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700"
              role="progressbar"
              :aria-label="`Postęp spłaty: ${item.schedule.name}`"
              :aria-valuenow="Math.round(item.schedule.percent)"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div
                class="h-full rounded-full"
                :class="item.schedule.status === PaymentStatus.PAID ? 'bg-green-600 dark:bg-green-500' : 'bg-primary'"
                :style="{ width: `${item.schedule.percent}%` }"
              />
            </div>
            <div class="flex justify-between gap-3 text-xs text-surface-600 dark:text-surface-400">
              <span>
                Spłacono {{ item.schedule.paidCount }} z {{ item.schedule.installments.length }} {{ texts.paidUnit }} ·
                {{ Math.round(item.schedule.percent) }}%
              </span>
              <span class="tabular-nums">
                {{
                  isOpen(item.schedule)
                    ? `zostało ${UtilsService.formatCurrency(item.schedule.remainingSum)}`
                    : `koniec ${monthYear(item.schedule.endDate)}`
                }}
              </span>
            </div>
          </div>

          <div
            class="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm"
            :class="nextLineClass[nextLine(item.schedule).tone]"
          >
            <span>{{ nextLine(item.schedule).text }}</span>
            <b class="tabular-nums">{{ nextLine(item.schedule).amount }}</b>
          </div>
        </article>
      </div>

      <p v-if="!loading && filtered.length > 0" class="m-0 text-right text-sm text-surface-600 dark:text-surface-400">
        Przefiltrowane (pozostało):
        <b class="tabular-nums text-surface-900 dark:text-surface-0">{{
          UtilsService.formatCurrency(filteredRemaining)
        }}</b>
      </p>
      <p v-if="totalElements > PAGE_SIZE" class="m-0 text-sm text-amber-700 dark:text-amber-300">
        Pokazano pierwsze {{ PAGE_SIZE }} z {{ totalElements }} - zawęź filtry.
      </p>
    </div>

    <!-- Pasek zaznaczenia -->
    <Transition
      enter-from-class="translate-y-4 opacity-0"
      leave-to-class="translate-y-4 opacity-0"
      enter-active-class="transition duration-150"
      leave-active-class="transition duration-150"
    >
      <div
        v-if="selected.length > 0"
        role="region"
        aria-label="Zaznaczone"
        class="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-surface-900 py-2.5 pl-4 pr-2 text-sm text-surface-0 shadow-xl md:inset-x-auto md:bottom-6 md:left-1/2 md:-translate-x-1/2 dark:bg-surface-0 dark:text-surface-900"
      >
        <span
          >Zaznaczono <b>{{ selected.length }}</b></span
        >
        <span
          >pozostało <b class="tabular-nums">{{ UtilsService.formatCurrency(selectedRemaining) }}</b></span
        >
        <span
          >następne raty <b class="tabular-nums">{{ UtilsService.formatCurrency(selectedNext) }}</b></span
        >
        <button
          type="button"
          class="ml-auto rounded-lg border border-surface-500 px-3 py-1.5 text-sm"
          @click="selectedKeys = []"
        >
          Odznacz
        </button>
      </div>
    </Transition>
  </MainPageShell>
</template>
