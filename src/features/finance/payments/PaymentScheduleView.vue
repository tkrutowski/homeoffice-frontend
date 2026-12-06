<script setup lang="ts">
  import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
  import { useRouter, type RouteLocationRaw } from 'vue-router';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { useLoanQuery } from '@/features/finance/loans/queries/useLoansQueries';
  import { useFeeQuery } from '@/features/finance/fees/queries/useFeesQueries';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import {
    scheduleFromFee,
    scheduleFromLoan,
    type ScheduleInstallment,
    type ScheduleInstallmentState,
    type ScheduleKind,
  } from '@/features/finance/payments/paymentSchedule';
  import PayInstallmentDialog from '@/features/finance/payments/PayInstallmentDialog.vue';
  import PaymentStatusConfirm from '@/features/finance/payments/PaymentStatusConfirm.vue';
  import LoanScheduleUpdateDialog from '@/features/finance/loans/LoanScheduleUpdateDialog.vue';

  /**
   * Harmonogram rat jednego kredytu albo opłaty (trasy `PaymentLoan` / `PaymentFee`, prop `kind`). U góry postęp
   * i następna rata z „Zapłać”, niżej harmonogram (filtr Do zapłaty / Spłacone / Wszystkie) oraz podsumowanie
   * i informacje. Wpłaty przez `PayInstallmentDialog` (zapłać / edytuj / usuń), status całości - `PaymentStatusConfirm`.
   * Telefon: własny nagłówek „←” (meta `mobileFormPage`). Kredyt z harmonogramem z banku: kolumny Kapitał / Odsetki /
   * Saldo po (telefon: druga linijka), kafelek „Kapitał do spłaty”; „Zaktualizuj harmonogram” (`LoanScheduleUpdateDialog`).
   */
  const props = defineProps<{ kind: ScheduleKind; id: number }>();

  UtilsService.getTypesForFinance();

  const router = useRouter();
  const authorizationStore = useAuthorizationStore();

  const isLoan = computed(() => props.kind === 'loan');
  const loanQuery = useLoanQuery(() => props.id, isLoan);
  const feeQuery = useFeeQuery(
    () => props.id,
    () => !isLoan.value
  );
  const activeQuery = computed(() => (isLoan.value ? loanQuery : feeQuery));

  const schedule = computed(() => {
    if (isLoan.value) return loanQuery.data.value ? scheduleFromLoan(loanQuery.data.value) : null;
    return feeQuery.data.value ? scheduleFromFee(feeQuery.data.value) : null;
  });
  const loading = computed(() => activeQuery.value.isPending.value);
  const notFound = computed(() => !loading.value && !schedule.value);

  const canEdit = computed(() =>
    isLoan.value ? authorizationStore.hasAccessFinanceLoan : authorizationStore.hasAccessFinanceFee
  );
  const typeLabel = computed(() => (isLoan.value ? 'Kredyt' : 'Opłata'));
  const unit = computed(() =>
    isLoan.value
      ? { next: 'Następna rata', left: 'Pozostało rat' }
      : { next: 'Następna wpłata', left: 'Pozostało wpłat' }
  );

  // ===== Harmonogram =====
  type ScheduleFilter = 'TO_PAY' | 'PAID' | 'ALL';
  const FILTERS: { value: ScheduleFilter; label: string }[] = [
    { value: 'TO_PAY', label: 'Do zapłaty' },
    { value: 'PAID', label: 'Spłacone' },
    { value: 'ALL', label: 'Wszystkie' },
  ];
  const filter = ref<ScheduleFilter>('TO_PAY');
  // Spłacona całość nie ma nic „do zapłaty” - od razu pokaż cały harmonogram.
  watch(
    () => schedule.value?.status,
    status => {
      if (status === PaymentStatus.PAID) filter.value = 'ALL';
    },
    { immediate: true }
  );
  const isPaidState = (state: ScheduleInstallmentState) => state === 'paid' || state === 'late';
  const filteredInstallments = computed(() => {
    const items = schedule.value?.installments ?? [];
    if (filter.value === 'PAID') return items.filter(item => isPaidState(item.state));
    if (filter.value === 'TO_PAY') return items.filter(item => item.state === 'pending' || item.state === 'overdue');
    return items;
  });
  const overdueCount = computed(() => schedule.value?.installments.filter(i => i.state === 'overdue').length ?? 0);

  // ===== Ile rat pokazać =====
  // Od lg lista ma wysokość prawej kolumny (podsumowanie + informacje): mierzymy ją i dzielimy przez wysokość wiersza;
  // reszta pod „Pokaż więcej”. Na telefonie (kolumny jedna pod drugą) stała liczba.
  const MOBILE_COUNT = 12;
  const MORE_STEP = 24;
  const isLg = useMediaQuery('(min-width: 1024px)');
  const sideColumn = ref<HTMLElement | null>(null);
  const listHeader = ref<HTMLElement | null>(null);
  const list = ref<HTMLElement | null>(null);
  const fitCount = ref(MOBILE_COUNT);
  const extra = ref(0);
  watch(filter, () => (extra.value = 0));

  function measure() {
    if (!sideColumn.value || !listHeader.value) return;
    const rowHeight = (list.value?.querySelector('li:not([aria-hidden])') as HTMLElement | null)?.offsetHeight || 53;
    // Nagłówek listy + odstęp, miejsce na „Pokaż więcej” (przycisk + odstęp) i ramki listy.
    const available = sideColumn.value.offsetHeight - listHeader.value.offsetHeight - 12 - 52 - 2;
    fitCount.value = Math.max(6, Math.floor(available / rowHeight));
  }
  let observer: ResizeObserver | null = null;
  onMounted(() => {
    observer = new ResizeObserver(() => measure());
    watch(
      sideColumn,
      (el, old) => {
        if (old) observer?.unobserve(old);
        if (el) observer?.observe(el);
      },
      { immediate: true }
    );
  });
  onBeforeUnmount(() => observer?.disconnect());
  // Wysokość wiersza znana dopiero po wyrenderowaniu listy.
  watch(list, () => void nextTick(measure));

  const visibleCount = computed(() => (isLg.value ? fitCount.value : MOBILE_COUNT) + extra.value);
  const shownInstallments = computed(() => filteredInstallments.value.slice(0, visibleCount.value));
  const hiddenCount = computed(() => Math.max(0, filteredInstallments.value.length - visibleCount.value));

  const formatDate = (date: Date | null) =>
    date ? date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  const stateLabel: Record<ScheduleInstallmentState, string> = {
    paid: 'Zapłacona',
    late: 'Po terminie',
    overdue: 'Zaległa',
    pending: 'Do zapłaty',
    skipped: 'Pominięta',
  };
  const stateChipClass: Record<ScheduleInstallmentState, string> = {
    paid: 'bg-green-100 text-green-800 dark:bg-green-400/10 dark:text-green-300',
    late: 'bg-amber-100 text-amber-900 dark:bg-amber-300/15 dark:text-amber-200',
    overdue: 'bg-red-600 text-white',
    pending:
      'bg-surface-100 text-surface-700 ring-1 ring-inset ring-surface-300 dark:bg-surface-800 dark:text-surface-200 dark:ring-surface-600',
    skipped: 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400',
  };

  // ===== Akcje =====
  const payDialog = ref<InstanceType<typeof PayInstallmentDialog> | null>(null);
  const updateDialog = ref<InstanceType<typeof LoanScheduleUpdateDialog> | null>(null);
  const openScheduleUpdate = () => loanQuery.data.value && updateDialog.value?.open(loanQuery.data.value);
  const statusConfirm = ref<InstanceType<typeof PaymentStatusConfirm> | null>(null);
  const pay = (item: ScheduleInstallment) =>
    schedule.value && payDialog.value?.open(schedule.value.payment, item.installment);
  const removePayment = (item: ScheduleInstallment) =>
    schedule.value && payDialog.value?.remove(schedule.value.payment, item.installment);

  const editRoute = computed<RouteLocationRaw>(() =>
    isLoan.value
      ? { name: 'Loan', params: { isEdit: 'true', loanId: props.id } }
      : { name: 'Fee', params: { isEdit: 'true', feeId: props.id } }
  );

  // Menu nagłówka (edycja, status całości) i menu raty (edytuj / usuń wpłatę).
  const headerMenu = ref<InstanceType<typeof Menu> | null>(null);
  const headerMenuModel = computed<MenuItem[]>(() => {
    const s = schedule.value;
    if (!s || !canEdit.value) return [];
    const what = isLoan.value ? 'kredyt' : 'opłatę';
    return [
      { label: `Edytuj ${what}`, icon: 'pi pi-pencil', command: () => void router.push(editRoute.value) },
      ...(isLoan.value
        ? [{ label: 'Zaktualizuj harmonogram', icon: 'pi pi-upload', command: openScheduleUpdate }]
        : []),
      {
        label: s.status === PaymentStatus.PAID ? `Oznacz ${what} jako do spłaty` : `Oznacz ${what} jako spłacony`,
        icon: 'pi pi-refresh',
        command: () => statusConfirm.value?.ask(s.payment),
      },
    ];
  });
  const rowMenu = ref<InstanceType<typeof Menu> | null>(null);
  const rowMenuItem = ref<ScheduleInstallment | null>(null);
  const rowMenuModel = computed<MenuItem[]>(() => {
    const item = rowMenuItem.value;
    if (!item) return [];
    return [
      { label: 'Edytuj wpłatę', icon: 'pi pi-pencil', command: () => pay(item) },
      {
        label: 'Usuń wpłatę',
        icon: 'pi pi-trash',
        class: 'text-red-600 dark:text-red-400',
        command: () => removePayment(item),
      },
    ];
  });
  function openRowMenu(event: Event, item: ScheduleInstallment) {
    rowMenuItem.value = item;
    rowMenu.value?.toggle(event);
  }

  /** Wstecz - do poprzedniej strony, a bez historii (wejście z linku) do listy płatności. */
  function goBack() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Payments' });
  }

  const hasSplit = computed(() => schedule.value?.hasSplit ?? false);
  /**
   * Kolumny listy rat od md - siatka na całej liście, wiersze to `subgrid`, więc kolumna statusu (`auto`) ma jedną
   * szerokość dla wszystkich wierszy. Z rozbiciem raty dodatkowe kolumny.
   */
  const listGridClass = computed(() =>
    hasSplit.value
      ? 'md:grid-cols-[2rem_6.4rem_repeat(4,minmax(0,1fr))_auto_5rem]'
      : 'md:grid-cols-[2.5rem_minmax(0,1fr)_7.5rem_minmax(0,1.2fr)_6.5rem]'
  );
  const splitMoney = (value: number | null) =>
    value === null ? '—' : (UtilsService.formatCurrency(value) ?? '—').replace(/\s?zł$/, '');

  const cardClass = 'rounded-2xl border border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900';
  const filterClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
</script>

<template>
  <PayInstallmentDialog ref="payDialog" />
  <PaymentStatusConfirm ref="statusConfirm" />
  <LoanScheduleUpdateDialog v-if="isLoan" ref="updateDialog" />
  <Menu ref="headerMenu" :model="headerMenuModel" popup />
  <Menu ref="rowMenu" :model="rowMenuModel" popup />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
      <!-- Telefon: własny nagłówek zamiast paska modułu (meta `mobileFormPage`). -->
      <header
        class="flex h-14 items-center gap-1 border-b border-surface-200 bg-surface-0 px-1 md:hidden dark:border-surface-700 dark:bg-surface-900"
      >
        <Button icon="pi pi-arrow-left" text rounded severity="secondary" aria-label="Wstecz" @click="goBack" />
        <span class="min-w-0 flex-1 truncate text-base font-semibold text-surface-900 dark:text-surface-0">
          {{ schedule?.name ?? (isLoan ? 'Kredyt' : 'Opłata') }}
        </span>
        <Button
          v-if="headerMenuModel.length"
          icon="pi pi-ellipsis-v"
          text
          rounded
          severity="secondary"
          aria-label="Więcej"
          aria-haspopup="true"
          @click="headerMenu?.toggle($event)"
        />
      </header>
    </template>

    <div class="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
      <!-- Nagłówek (od md) -->
      <div class="hidden flex-col gap-3 md:flex">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 self-start text-sm font-medium text-surface-600 hover:text-primary dark:text-surface-400"
          @click="goBack"
        >
          <i class="pi pi-arrow-left text-xs" aria-hidden="true" />
          Wstecz
        </button>
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex min-w-0 flex-col gap-1">
            <div class="flex flex-wrap items-center gap-2.5">
              <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">
                <Skeleton v-if="loading" width="16rem" height="2rem" />
                <template v-else>{{ schedule?.name ?? '—' }}</template>
              </h1>
              <Tag
                v-if="schedule"
                :value="schedule.statusLabel"
                :severity="
                  schedule.status === PaymentStatus.PAID
                    ? 'success'
                    : schedule.status === PaymentStatus.OVER_DUE
                      ? 'danger'
                      : 'secondary'
                "
              />
            </div>
            <span v-if="schedule" class="text-sm text-surface-600 dark:text-surface-400">
              {{ [typeLabel, schedule.issuerName].filter(Boolean).join(' · ') }}
            </span>
          </div>
          <div v-if="canEdit && schedule" class="flex items-center gap-2">
            <Button
              v-if="isLoan"
              label="Zaktualizuj harmonogram"
              icon="pi pi-upload"
              outlined
              severity="secondary"
              @click="openScheduleUpdate"
            />
            <router-link v-slot="{ navigate }" :to="editRoute" custom>
              <Button
                :label="isLoan ? 'Edytuj kredyt' : 'Edytuj opłatę'"
                icon="pi pi-pencil"
                outlined
                @click="navigate"
              />
            </router-link>
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              aria-label="Więcej"
              aria-haspopup="true"
              @click="headerMenu?.toggle($event)"
            />
          </div>
        </div>
      </div>

      <p
        v-if="notFound"
        class="m-0 rounded-xl border border-dashed border-surface-300 p-6 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
      >
        Nie znaleziono {{ isLoan ? 'kredytu' : 'opłaty' }}.
      </p>

      <template v-else>
        <!-- Postęp i następna rata -->
        <section :class="cardClass" class="flex flex-col gap-4 p-4 md:p-5" aria-label="Postęp spłaty">
          <Skeleton v-if="loading" height="7rem" />
          <template v-else-if="schedule">
            <div class="flex items-end justify-between gap-3">
              <div class="flex flex-col gap-0.5">
                <span class="text-sm text-surface-600 dark:text-surface-400">Spłacono wg harmonogramu</span>
                <span class="text-3xl font-bold tabular-nums text-surface-900 dark:text-surface-0">
                  {{ Math.round(schedule.percent) }}%
                </span>
              </div>
              <span class="text-right text-sm text-surface-600 dark:text-surface-400">
                {{ UtilsService.formatCurrency(schedule.paidSum) }} z
                {{ UtilsService.formatCurrency(schedule.paidSum + schedule.remainingSum) }}
              </span>
            </div>
            <div
              class="h-2.5 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700"
              role="progressbar"
              aria-label="Spłacono wg harmonogramu"
              :aria-valuenow="Math.round(schedule.percent)"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div class="h-full rounded-full bg-primary" :style="{ width: `${schedule.percent}%` }" />
            </div>

            <div class="grid grid-cols-2 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
              <div class="flex flex-col gap-0.5">
                <span class="text-xs text-surface-600 dark:text-surface-400">Początek</span>
                <span class="text-sm font-medium text-surface-900 dark:text-surface-0">
                  {{ formatDate(schedule.startDate) }}
                </span>
              </div>
              <div class="order-last col-span-2 md:order-none md:col-span-1">
                <div
                  v-if="schedule.next"
                  class="flex items-center gap-4 rounded-xl px-4 py-3"
                  :class="
                    schedule.next.state === 'overdue'
                      ? 'bg-red-50 ring-1 ring-red-200 dark:bg-red-950/40 dark:ring-red-900'
                      : 'bg-primary/5 ring-1 ring-primary/25 dark:bg-primary/10'
                  "
                >
                  <div class="flex min-w-0 flex-1 flex-col">
                    <span
                      class="text-xs font-semibold"
                      :class="schedule.next.state === 'overdue' ? 'text-red-700 dark:text-red-300' : 'text-primary'"
                    >
                      {{ schedule.next.state === 'overdue' ? 'Zaległa rata' : unit.next
                      }}{{ isLoan ? ` · nr ${schedule.next.number}` : '' }}
                    </span>
                    <span class="text-base font-bold tabular-nums text-surface-900 dark:text-surface-0">
                      {{ formatDate(schedule.next.deadline) }} · {{ UtilsService.formatCurrency(schedule.next.toPay) }}
                    </span>
                    <span
                      v-if="schedule.next.principal !== null"
                      class="text-xs tabular-nums text-surface-600 dark:text-surface-400"
                    >
                      kapitał {{ splitMoney(schedule.next.principal) }} · odsetki
                      {{ splitMoney(schedule.next.interest) }}
                    </span>
                  </div>
                  <Button v-if="canEdit" label="Zapłać" @click="pay(schedule.next)" />
                </div>
                <span v-else class="text-sm font-medium text-green-700 dark:text-green-400">
                  <i class="pi pi-check-circle mr-1" aria-hidden="true" />Wszystko zapłacone
                </span>
              </div>
              <div class="flex flex-col gap-0.5 text-right">
                <span class="text-xs text-surface-600 dark:text-surface-400">Koniec</span>
                <span class="text-sm font-medium text-surface-900 dark:text-surface-0">
                  {{ formatDate(schedule.endDate) }}
                </span>
              </div>
            </div>
            <p v-if="overdueCount > 1" class="m-0 text-sm font-semibold text-red-600 dark:text-red-400">
              Zaległych rat: {{ overdueCount }}
            </p>
          </template>
        </section>

        <div
          class="grid grid-cols-1 gap-5 lg:items-start"
          :class="hasSplit ? 'lg:grid-cols-[minmax(0,1fr)_20rem]' : 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'"
        >
          <!-- Harmonogram -->
          <section class="flex min-w-0 flex-col gap-3" aria-labelledby="schedule-title">
            <div ref="listHeader" class="flex flex-wrap items-center justify-between gap-3">
              <h2 id="schedule-title" class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">
                Harmonogram
              </h2>
              <div role="group" aria-label="Filtr rat" class="flex gap-1.5">
                <button
                  v-for="f in FILTERS"
                  :key="f.value"
                  type="button"
                  class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm transition-colors"
                  :class="filterClass(filter === f.value)"
                  :aria-pressed="filter === f.value"
                  @click="filter = f.value"
                >
                  {{ f.label }}
                </button>
              </div>
            </div>

            <div v-if="loading" class="flex flex-col gap-2">
              <Skeleton v-for="n in 6" :key="n" height="3.25rem" />
            </div>
            <p
              v-else-if="filteredInstallments.length === 0"
              class="m-0 rounded-xl border border-dashed border-surface-300 p-6 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
            >
              Brak rat dla wybranego filtra.
            </p>
            <ul
              v-else
              ref="list"
              :class="listGridClass"
              class="m-0 flex list-none flex-col gap-2 p-0 md:grid md:gap-x-3 md:gap-y-0 md:overflow-hidden md:rounded-2xl md:border md:border-surface-200 md:bg-surface-0 md:dark:border-surface-700 md:dark:bg-surface-900"
            >
              <li
                v-if="hasSplit"
                aria-hidden="true"
                class="hidden bg-surface-50 px-4 py-2 text-xs font-semibold text-surface-600 md:col-span-full md:grid md:grid-cols-subgrid dark:bg-surface-800 dark:text-surface-300"
              >
                <span>Nr</span><span>Termin</span><span class="text-right">Rata</span>
                <span class="text-right">Kapitał</span><span class="text-right">Odsetki</span>
                <span class="text-right">Saldo po</span><span class="text-center">Status</span><span />
              </li>
              <li
                v-for="item in shownInstallments"
                :key="item.key"
                class="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border p-3 md:col-span-full md:grid md:grid-cols-subgrid md:rounded-none md:border-0 md:border-t md:border-surface-200 md:px-4 md:py-2.5 md:first:border-t-0 md:dark:border-surface-700"
                :class="[
                  item.isNext
                    ? 'border-primary/40 bg-primary/5 dark:bg-primary/10'
                    : 'border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900 md:bg-transparent md:dark:bg-transparent',
                ]"
              >
                <span class="w-8 text-sm font-semibold tabular-nums text-surface-500 dark:text-surface-400">
                  {{ item.number }}
                </span>
                <span
                  class="min-w-0 flex-1 text-sm font-medium"
                  :class="item.isNext ? 'text-primary' : 'text-surface-900 dark:text-surface-0'"
                >
                  {{ formatDate(item.deadline) }}
                </span>
                <span class="text-right text-sm font-semibold tabular-nums text-surface-900 dark:text-surface-0">
                  {{ UtilsService.formatCurrency(item.toPay) }}
                </span>
                <template v-if="hasSplit">
                  <span class="w-full pl-11 text-xs tabular-nums text-surface-600 md:hidden dark:text-surface-400">
                    kapitał {{ splitMoney(item.principal) }} · odsetki {{ splitMoney(item.interest) }} · saldo
                    {{ splitMoney(item.balance) }}
                  </span>
                  <span class="hidden text-right text-sm tabular-nums text-surface-700 md:block dark:text-surface-300">
                    {{ splitMoney(item.principal) }}
                  </span>
                  <span class="hidden text-right text-sm tabular-nums text-red-600 md:block dark:text-red-400">
                    {{ splitMoney(item.interest) }}
                  </span>
                  <span class="hidden text-right text-sm tabular-nums text-surface-700 md:block dark:text-surface-300">
                    {{ splitMoney(item.balance) }}
                  </span>
                </template>
                <span
                  class="flex w-full min-w-0 items-center gap-2 md:w-auto"
                  :class="hasSplit ? 'md:flex-col md:items-center md:gap-0.5 md:text-center' : ''"
                >
                  <span
                    class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold"
                    :class="stateChipClass[item.state]"
                  >
                    {{ stateLabel[item.state] }}
                  </span>
                  <span
                    v-if="item.paymentDate"
                    class="max-w-full truncate text-xs text-surface-600 dark:text-surface-400"
                  >
                    {{ formatDate(item.paymentDate) }}
                    <template v-if="item.paid !== item.toPay"> · {{ UtilsService.formatCurrency(item.paid) }}</template>
                  </span>
                  <span class="flex-1 md:hidden" />
                  <span class="flex justify-end md:hidden">
                    <Button
                      v-if="canEdit && (item.state === 'pending' || item.state === 'overdue')"
                      label="Zapłać"
                      size="small"
                      :outlined="!item.isNext"
                      @click="pay(item)"
                    />
                    <Button
                      v-else-if="canEdit && isPaidState(item.state)"
                      icon="pi pi-ellipsis-v"
                      text
                      rounded
                      severity="secondary"
                      size="small"
                      aria-haspopup="true"
                      :aria-label="`Wpłata ${item.number}: więcej`"
                      @click="openRowMenu($event, item)"
                    />
                  </span>
                </span>
                <span class="hidden justify-end md:flex">
                  <Button
                    v-if="canEdit && (item.state === 'pending' || item.state === 'overdue')"
                    label="Zapłać"
                    size="small"
                    :outlined="!item.isNext"
                    @click="pay(item)"
                  />
                  <Button
                    v-else-if="canEdit && isPaidState(item.state)"
                    icon="pi pi-ellipsis-v"
                    text
                    rounded
                    severity="secondary"
                    size="small"
                    aria-haspopup="true"
                    :aria-label="`Wpłata ${item.number}: więcej`"
                    @click="openRowMenu($event, item)"
                  />
                </span>
              </li>
            </ul>
            <Button
              v-if="!loading && hiddenCount > 0"
              :label="`Pokaż więcej (jeszcze ${hiddenCount})`"
              icon="pi pi-chevron-down"
              text
              class="self-center"
              @click="extra += MORE_STEP"
            />
          </section>

          <!-- Podsumowanie i informacje (zawsze widoczne; od lg wyznaczają wysokość listy rat) -->
          <div ref="sideColumn" class="flex min-w-0 flex-col gap-4">
            <section
              v-if="schedule"
              :class="[cardClass, schedule.principalLeft !== null ? 'grid-cols-2' : 'grid-cols-3']"
              class="grid gap-3 p-4"
              aria-label="Podsumowanie"
            >
              <div class="flex flex-col gap-0.5">
                <span class="text-xs text-surface-600 dark:text-surface-400">Spłacono</span>
                <span class="text-base font-bold tabular-nums text-green-700 dark:text-green-400">
                  {{ UtilsService.formatCurrency(schedule.paidSum) }}
                </span>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-xs text-surface-600 dark:text-surface-400">
                  {{ schedule.principalLeft !== null ? 'Pozostało do zapłaty' : 'Pozostało' }}
                </span>
                <span class="text-base font-bold tabular-nums text-surface-900 dark:text-surface-0">
                  {{ UtilsService.formatCurrency(schedule.remainingSum) }}
                </span>
              </div>
              <div
                v-if="schedule.principalLeft !== null"
                class="-mx-1 flex flex-col gap-0.5 rounded-lg bg-primary/5 px-1 py-0.5 dark:bg-primary/10"
              >
                <span class="text-xs font-semibold text-primary">Kapitał do spłaty</span>
                <span class="text-base font-bold tabular-nums text-surface-900 dark:text-surface-0">
                  {{ UtilsService.formatCurrency(schedule.principalLeft) }}
                </span>
                <span class="text-[11px] text-surface-600 dark:text-surface-400">kwota przy wcześniejszej spłacie</span>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-xs text-surface-600 dark:text-surface-400">{{ unit.left }}</span>
                <span class="text-base font-bold tabular-nums text-surface-900 dark:text-surface-0">
                  {{ schedule.remainingCount }}
                </span>
              </div>
            </section>

            <section v-if="schedule" :class="cardClass" class="flex flex-col gap-3 p-4" aria-labelledby="info-title">
              <h2 id="info-title" class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">Informacje</h2>
              <dl class="m-0 flex flex-col">
                <div
                  class="flex items-baseline justify-between gap-3 border-b border-surface-200 py-2 dark:border-surface-700"
                >
                  <dt class="text-sm text-surface-600 dark:text-surface-400">{{ schedule.amountLabel }}</dt>
                  <dd class="m-0 text-base font-bold tabular-nums text-surface-900 dark:text-surface-0">
                    {{ UtilsService.formatCurrency(schedule.amount) }}
                  </dd>
                </div>
                <div
                  v-for="row in schedule.infoRows"
                  :key="row.label"
                  class="flex items-baseline justify-between gap-3 border-b border-surface-200 py-2 last:border-b-0 dark:border-surface-700"
                >
                  <dt class="text-sm text-surface-600 dark:text-surface-400">{{ row.label }}</dt>
                  <dd
                    class="m-0 text-right text-sm tabular-nums"
                    :class="
                      row.tone === 'cost'
                        ? 'text-red-600 dark:text-red-400'
                        : row.tone === 'strong'
                          ? 'font-bold text-red-600 dark:text-red-400'
                          : 'text-surface-900 dark:text-surface-0'
                    "
                  >
                    {{ row.value }}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      </template>
    </div>
  </MainPageShell>
</template>
