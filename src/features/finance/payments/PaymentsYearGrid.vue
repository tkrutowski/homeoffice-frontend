<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { UtilsService } from '@/service/UtilsService';
  import { TranslationService } from '@/service/TranslationService';
  import { PaymentStatus, type Installment, type Payment } from '@/features/finance/payments/types';
  import { paymentDetailsRoute, usePaymentIssuer } from '@/features/finance/payments/usePaymentIssuer';

  /**
   * Widok roku (od lg): wiersz = kredyt / opłata (rosnąco wg dnia płatności), kolumna = miesiąc. Komórka: kwota raty
   * w kolorze stanu, w podpowiedzi termin i data zapłaty; kliknięcie - `pay` (zapłać albo edytuj wpłatę).
   * Opcjonalnie grupy Kredyty / Opłaty z sumą „zostało w roku”. Stopka: razem / zapłacono / do zapłaty w miesiącu.
   */
  const props = defineProps<{
    payments: Payment[];
    year: number;
    grouped: boolean;
    canPay: (payment: Payment) => boolean;
  }>();
  const emit = defineEmits<{
    (e: 'pay', payment: Payment, installment: Installment): void;
    (e: 'status', payment: Payment): void;
  }>();

  type CellState = 'none' | 'paid' | 'late' | 'overdue' | 'pending';

  interface Cell {
    month: number;
    state: CellState;
    installment: Installment | null;
    label: string;
    title: string;
    toPay: number;
    paid: number;
  }

  interface Row {
    payment: Payment;
    meta: string;
    closed: boolean;
    cells: Cell[];
    left: number;
  }

  const router = useRouter();
  const { issuerName } = usePaymentIssuer();

  const today = new Date();
  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const isValidDate = (date: Date | null): date is Date => date instanceof Date && !Number.isNaN(date.getTime());
  const numberFormat = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const longDate = (date: Date) =>
    date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });

  function buildCell(payment: Payment, month: number): Cell {
    const installment =
      payment.installments.find(
        i =>
          isValidDate(i.paymentDeadline) &&
          i.paymentDeadline.getFullYear() === props.year &&
          i.paymentDeadline.getMonth() === month
      ) ?? null;
    const empty: Cell = { month, state: 'none', installment: null, label: '–', title: 'Brak raty', toPay: 0, paid: 0 };
    if (!installment?.paymentDeadline) return empty;

    const deadline = installment.paymentDeadline;
    const toPay = Number(installment.installmentAmountToPay) || 0;
    if (isValidDate(installment.paymentDate)) {
      const paid = Number(installment.installmentAmountPaid) || 0;
      const late = startOfDay(installment.paymentDate) > startOfDay(deadline);
      return {
        month,
        state: late ? 'late' : 'paid',
        installment,
        label: numberFormat.format(paid),
        title: `Zapłacono ${longDate(installment.paymentDate)}${late ? ' (po terminie)' : ''} · termin ${longDate(deadline)} · ${UtilsService.formatCurrency(paid)}`,
        toPay,
        paid,
      };
    }
    // Zamknięta płatność (np. opłata wykupiona przed czasem) zostawia raty bez daty - to nie są zaległości.
    if (payment.paymentStatus === PaymentStatus.PAID) return empty;
    const overdue = startOfDay(deadline) < startOfDay(today);
    return {
      month,
      state: overdue ? 'overdue' : 'pending',
      installment,
      label: numberFormat.format(toPay),
      title: `${overdue ? 'Po terminie' : 'Do zapłaty'} · termin ${longDate(deadline)} · ${UtilsService.formatCurrency(toPay)}`,
      toPay,
      paid: 0,
    };
  }

  const rows = computed<Row[]>(() =>
    [...props.payments]
      .sort((a, b) => a.paymentDay - b.paymentDay || a.name.localeCompare(b.name, 'pl'))
      .map(payment => {
        const cells = Array.from({ length: 12 }, (_, month) => buildCell(payment, month));
        return {
          payment,
          meta: [issuerName(payment), `${payment.paymentDay}. dnia`].filter(Boolean).join(' · '),
          closed: payment.paymentStatus === PaymentStatus.PAID,
          cells,
          left: cells
            .filter(cell => cell.state === 'pending' || cell.state === 'overdue')
            .reduce((sum, cell) => sum + cell.toPay, 0),
        };
      })
  );

  const plural = (n: number, one: string, few: string, many: string) =>
    n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;

  const groups = computed(() => {
    if (!props.grouped) return [{ key: 'all', title: '', rows: rows.value, count: '', left: 0 }];
    return [
      { key: 'LOAN', title: 'Kredyty', forms: ['kredyt', 'kredyty', 'kredytów'] },
      { key: 'FEE', title: 'Opłaty', forms: ['opłata', 'opłaty', 'opłat'] },
    ]
      .map(group => {
        const groupRows = rows.value.filter(row => row.payment.paymentType === group.key);
        const [one, few, many] = group.forms;
        return {
          key: group.key,
          title: group.title,
          rows: groupRows,
          count: `${groupRows.length} ${plural(groupRows.length, one, few, many)}`,
          left: groupRows.reduce((sum, row) => sum + row.left, 0),
        };
      })
      .filter(group => group.rows.length > 0);
  });

  const months = computed(() =>
    Array.from({ length: 12 }, (_, month) => {
      const cells = rows.value.map(row => row.cells[month]).filter(cell => cell.state !== 'none');
      return {
        month,
        label: TranslationService.translateMonth(month + 1).slice(0, 3),
        isCurrent: props.year === today.getFullYear() && month === today.getMonth(),
        total: cells.reduce((sum, cell) => sum + cell.toPay, 0),
        paid: cells.reduce((sum, cell) => sum + cell.paid, 0),
        toPay: cells
          .filter(cell => cell.state === 'pending' || cell.state === 'overdue')
          .reduce((sum, cell) => sum + cell.toPay, 0),
      };
    })
  );
  const yearTotals = computed(() => ({
    total: months.value.reduce((sum, m) => sum + m.total, 0),
    paid: months.value.reduce((sum, m) => sum + m.paid, 0),
    toPay: months.value.reduce((sum, m) => sum + m.toPay, 0),
  }));

  // Zapłacone (w terminie / po terminie) - jasne tło z ramką; zaległa - pełne czerwone tło z białym tekstem, żeby
  // różniła się jasnością, nie tylko odcieniem (w ciemnym motywie czerwień i bursztyn na ciemnym tle się zlewały).
  const cellClass: Record<CellState, string> = {
    paid: 'bg-green-100 text-green-900 ring-1 ring-inset ring-green-300 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/40',
    late: 'bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-400 dark:bg-amber-300/15 dark:text-amber-200 dark:ring-amber-300/60',
    overdue: 'bg-red-600 font-bold text-white ring-1 ring-inset ring-red-700 dark:bg-red-600 dark:ring-red-500',
    pending:
      'bg-surface-0 text-surface-800 ring-1 ring-inset ring-surface-400 dark:bg-surface-900 dark:text-surface-100 dark:ring-surface-500',
    none: 'text-surface-400 dark:text-surface-500',
  };
  const gridColumns = 'grid grid-cols-[15rem_repeat(12,minmax(0,1fr))_7rem] gap-1';

  function onCell(row: Row, cell: Cell) {
    if (cell.installment && cell.state !== 'none' && props.canPay(row.payment))
      emit('pay', row.payment, cell.installment);
  }

  // Jedno menu „⋮” dla wszystkich wierszy.
  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const menuPayment = ref<Payment | null>(null);
  const menuModel = computed<MenuItem[]>(() => {
    const payment = menuPayment.value;
    if (!payment) return [];
    const what = payment.paymentType === 'LOAN' ? 'kredyt' : 'opłatę';
    const closed = payment.paymentStatus === PaymentStatus.PAID;
    return [
      { label: 'Harmonogram rat', icon: 'pi pi-list', command: () => void router.push(paymentDetailsRoute(payment)) },
      ...(props.canPay(payment)
        ? [
            {
              label: closed ? `Oznacz ${what} jako do spłaty` : `Oznacz ${what} jako spłacony`,
              icon: 'pi pi-refresh',
              command: () => emit('status', payment),
            },
          ]
        : []),
    ];
  });
  function openMenu(event: Event, payment: Payment) {
    menuPayment.value = payment;
    menu.value?.toggle(event);
  }
</script>

<template>
  <div class="flex flex-col gap-3">
    <Menu ref="menu" :model="menuModel" popup />

    <div
      class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-surface-600 dark:text-surface-400"
      aria-label="Legenda"
    >
      <span class="flex items-center gap-1.5"
        ><span class="h-3 w-3 rounded" :class="cellClass.paid" />Zapłacone w terminie</span
      >
      <span class="flex items-center gap-1.5"
        ><span class="h-3 w-3 rounded" :class="cellClass.late" />Zapłacone po terminie</span
      >
      <span class="flex items-center gap-1.5">
        <span class="h-3 w-3 rounded" :class="cellClass.overdue" />Po terminie, niezapłacone
      </span>
      <span class="flex items-center gap-1.5"
        ><span class="h-3 w-3 rounded" :class="cellClass.pending" />Do zapłaty</span
      >
      <span class="ml-auto">Najedź na kwotę: daty · kliknij: zapłać / edytuj wpłatę</span>
    </div>

    <div
      class="overflow-x-auto rounded-2xl border border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900"
    >
      <div class="min-w-[68rem]">
        <div
          :class="gridColumns"
          class="items-center border-b border-surface-200 px-3.5 py-2.5 text-xs font-semibold text-surface-600 dark:border-surface-700 dark:text-surface-400"
        >
          <span>Pozycja</span>
          <span
            v-for="m in months"
            :key="m.month"
            class="rounded-md py-1 text-center"
            :class="m.isCurrent ? 'bg-primary/10 font-bold text-primary' : ''"
          >
            {{ m.label }}
          </span>
          <span class="text-right">Zostało</span>
        </div>

        <template v-for="group in groups" :key="group.key">
          <div
            v-if="group.title"
            class="flex items-baseline gap-2.5 border-b border-surface-200 bg-surface-50 px-3.5 pb-1.5 pt-2.5 dark:border-surface-700 dark:bg-surface-800/50"
          >
            <span class="text-sm font-bold text-surface-900 dark:text-surface-0">{{ group.title }}</span>
            <span class="text-xs text-surface-600 dark:text-surface-400">{{ group.count }}</span>
            <span class="ml-auto text-xs text-surface-600 dark:text-surface-400">
              zostało w roku
              <b class="font-bold tabular-nums text-surface-900 dark:text-surface-0">
                {{ UtilsService.formatCurrency(group.left) }}
              </b>
            </span>
          </div>

          <div
            v-for="row in group.rows"
            :key="`${row.payment.paymentType}-${row.payment.id}`"
            :class="[gridColumns, row.closed ? 'opacity-70' : '']"
            class="items-center border-b border-surface-100 px-3.5 py-1.5 last:border-b-0 dark:border-surface-800"
          >
            <div class="flex min-w-0 items-center gap-1">
              <div class="flex min-w-0 flex-1 flex-col">
                <span class="flex min-w-0 items-center gap-1.5">
                  <router-link
                    :to="paymentDetailsRoute(row.payment)"
                    class="truncate text-sm font-semibold text-surface-900 hover:text-primary dark:text-surface-0"
                  >
                    {{ row.payment.name }}
                  </router-link>
                  <Tag
                    v-if="row.closed"
                    value="Spłacony"
                    severity="success"
                    class="shrink-0 px-1.5! py-0! text-[11px]!"
                  />
                </span>
                <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{ row.meta }}</span>
              </div>
              <Button
                icon="pi pi-ellipsis-v"
                text
                rounded
                severity="secondary"
                size="small"
                aria-haspopup="true"
                :aria-label="`Więcej: ${row.payment.name}`"
                @click="openMenu($event, row.payment)"
              />
            </div>

            <template v-for="cell in row.cells" :key="cell.month">
              <button
                v-if="cell.state !== 'none' && canPay(row.payment)"
                type="button"
                :title="cell.title"
                :aria-label="`${TranslationService.translateMonth(cell.month + 1)}: ${cell.title}`"
                class="flex h-9 items-center justify-center rounded-md text-xs tabular-nums transition hover:brightness-95 dark:hover:brightness-125"
                :class="[
                  cellClass[cell.state],
                  months[cell.month].isCurrent ? 'outline-2 outline-offset-1 outline-primary/50' : '',
                ]"
                @click="onCell(row, cell)"
              >
                {{ cell.label }}
              </button>
              <span
                v-else
                :title="cell.title"
                class="flex h-9 items-center justify-center rounded-md text-xs tabular-nums"
                :class="cellClass[cell.state]"
              >
                {{ cell.label }}
              </span>
            </template>

            <span class="text-right text-sm font-semibold tabular-nums text-surface-900 dark:text-surface-0">
              {{ row.left > 0 ? UtilsService.formatCurrency(row.left) : '—' }}
            </span>
          </div>
        </template>

        <div
          :class="gridColumns"
          class="items-start border-t border-surface-200 bg-surface-50 px-3.5 py-2.5 text-xs tabular-nums dark:border-surface-700 dark:bg-surface-800/50"
        >
          <div class="flex flex-col gap-1 font-semibold">
            <span class="text-surface-700 dark:text-surface-300">Razem</span>
            <span class="text-green-700 dark:text-green-400">Zapłacono</span>
            <span class="text-red-600 dark:text-red-400">Do zapłaty</span>
          </div>
          <div
            v-for="m in months"
            :key="m.month"
            class="flex flex-col items-center gap-1 rounded-md"
            :class="m.isCurrent ? 'bg-primary/10' : ''"
          >
            <span class="font-semibold text-surface-900 dark:text-surface-0">{{ numberFormat.format(m.total) }}</span>
            <span class="text-green-700 dark:text-green-400">{{ numberFormat.format(m.paid) }}</span>
            <span class="text-red-600 dark:text-red-400">{{ numberFormat.format(m.toPay) }}</span>
          </div>
          <div class="flex flex-col gap-1 text-right font-bold">
            <span class="text-surface-900 dark:text-surface-0">{{
              UtilsService.formatCurrency(yearTotals.total)
            }}</span>
            <span class="text-green-700 dark:text-green-400">{{ UtilsService.formatCurrency(yearTotals.paid) }}</span>
            <span class="text-red-600 dark:text-red-400">{{ UtilsService.formatCurrency(yearTotals.toPay) }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
