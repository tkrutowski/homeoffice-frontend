<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { UtilsService } from '@/service/UtilsService';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import type { MonthInstallment, MonthInstallmentGroup } from '@/features/finance/payments/monthPayments';
  import { paymentDetailsRoute, usePaymentIssuer } from '@/features/finance/payments/usePaymentIssuer';

  /**
   * Raty miesiąca w grupach „Po terminie” / „Do zapłaty” / „Opłacone” (w grupie rosnąco wg dnia płatności).
   * Nazwa prowadzi do strony płatności; „Zapłać” i „Edytuj wpłatę” emitują `pay` (okno `PayInstallmentDialog`
   * trzyma rodzic), zmiana statusu całego kredytu / opłaty - `status` (`PaymentStatusConfirm`). Od md wiersz
   * tabeli, niżej karta.
   */
  const props = defineProps<{
    groups: MonthInstallmentGroup[];
    /** Czy wolno zapisać wpłatę / zmienić status (uprawnienia do kredytów / opłat). */
    canPay: (item: MonthInstallment) => boolean;
  }>();
  const emit = defineEmits<{
    (e: 'pay', item: MonthInstallment): void;
    (e: 'status', item: MonthInstallment): void;
  }>();

  const router = useRouter();
  const { issuerName } = usePaymentIssuer();

  function meta(item: MonthInstallment): string {
    const type = item.payment.paymentType === 'LOAN' ? 'Kredyt' : 'Opłata';
    const number = 'installmentNumber' in item.installment ? `rata ${item.installment.installmentNumber}` : '';
    return [issuerName(item.payment), type, number].filter(Boolean).join(' · ');
  }

  const shortDate = (date: Date) => date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
  const days = (n: number) => `${n} ${n === 1 ? 'dzień' : 'dni'}`;

  function hint(item: MonthInstallment): string {
    if (item.state === 'paid') return item.paymentDate ? `zapłacono ${shortDate(item.paymentDate)}` : 'zapłacono';
    if (item.state === 'overdue') return `${days(-item.daysToDeadline)} po terminie`;
    if (item.daysToDeadline === 0) return 'dziś';
    if (item.daysToDeadline === 1) return 'jutro';
    return `za ${days(item.daysToDeadline)}`;
  }

  function hintClass(item: MonthInstallment): string {
    if (item.state === 'overdue') return 'font-semibold text-red-600 dark:text-red-400';
    if (item.state === 'paid') return 'text-green-700 dark:text-green-400';
    if (item.daysToDeadline <= 3) return 'font-semibold text-primary';
    return 'text-surface-600 dark:text-surface-400';
  }

  const groupTitleClass: Record<MonthInstallmentGroup['state'], string> = {
    overdue: 'text-red-600 dark:text-red-400',
    pending: 'text-surface-900 dark:text-surface-0',
    paid: 'text-green-700 dark:text-green-400',
  };

  // Jedno menu „⋮” dla wszystkich wierszy - pozycje zależą od klikniętej raty.
  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const menuItem = ref<MonthInstallment | null>(null);
  const menuModel = computed<MenuItem[]>(() => {
    const item = menuItem.value;
    if (!item) return [];
    const what = item.payment.paymentType === 'LOAN' ? 'kredyt' : 'opłatę';
    const closed = item.payment.paymentStatus === PaymentStatus.PAID;
    const editable = props.canPay(item);
    return [
      {
        label: 'Harmonogram rat',
        icon: 'pi pi-list',
        command: () => void router.push(paymentDetailsRoute(item.payment)),
      },
      ...(editable && item.state === 'paid'
        ? [{ label: 'Edytuj wpłatę', icon: 'pi pi-pencil', command: () => emit('pay', item) }]
        : []),
      ...(editable
        ? [
            {
              label: closed ? `Oznacz ${what} jako do spłaty` : `Oznacz ${what} jako spłacony`,
              icon: 'pi pi-refresh',
              command: () => emit('status', item),
            },
          ]
        : []),
    ];
  });
  function openMenu(event: Event, item: MonthInstallment) {
    menuItem.value = item;
    menu.value?.toggle(event);
  }
</script>

<template>
  <div class="flex flex-col gap-5">
    <Menu ref="menu" :model="menuModel" popup />
    <section v-for="group in groups" :key="group.state" class="flex flex-col gap-2">
      <h3 class="m-0 text-sm font-bold" :class="groupTitleClass[group.state]">
        {{ group.label }}
        <span class="font-medium text-surface-600 dark:text-surface-400">· {{ group.items.length }}</span>
      </h3>
      <ul
        class="m-0 flex list-none flex-col gap-2 p-0 md:gap-0 md:overflow-hidden md:rounded-xl md:border md:border-surface-200 md:bg-surface-0 md:dark:border-surface-700 md:dark:bg-surface-900"
      >
        <li
          v-for="item in group.items"
          :key="item.key"
          class="flex flex-col gap-2 rounded-xl border p-3.5 md:grid md:grid-cols-[minmax(0,1fr)_9rem_8rem_6.5rem_2.5rem] md:items-center md:gap-3 md:rounded-none md:border-0 md:border-t md:border-surface-200 md:px-4 md:py-3 md:first:border-t-0 md:dark:border-surface-700"
          :class="
            item.state === 'overdue'
              ? 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
              : 'border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900 md:bg-transparent md:dark:bg-transparent'
          "
        >
          <div class="flex min-w-0 items-start justify-between gap-3">
            <div class="flex min-w-0 flex-col gap-0.5">
              <router-link
                :to="paymentDetailsRoute(item.payment)"
                class="truncate text-[15px] font-semibold text-surface-900 hover:text-primary dark:text-surface-0"
              >
                {{ item.payment.name }}
              </router-link>
              <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{ meta(item) }}</span>
            </div>
            <span class="shrink-0 text-[15px] font-bold tabular-nums text-surface-900 md:hidden dark:text-surface-0">
              {{ UtilsService.formatCurrency(item.amount) }}
            </span>
          </div>

          <div class="flex items-center gap-2 md:flex-col md:items-start md:gap-0.5">
            <span class="text-sm font-medium text-surface-900 dark:text-surface-0">
              {{ shortDate(item.deadline) }}
            </span>
            <span class="text-xs" :class="hintClass(item)">{{ hint(item) }}</span>
            <span class="flex-1 md:hidden" />
            <Button
              v-if="item.state !== 'paid' && canPay(item)"
              label="Zapłać"
              size="small"
              class="md:hidden"
              @click="emit('pay', item)"
            />
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              size="small"
              class="md:hidden"
              aria-haspopup="true"
              :aria-label="`Więcej: ${item.payment.name}`"
              @click="openMenu($event, item)"
            />
          </div>

          <span
            class="hidden text-right text-[15px] font-bold tabular-nums text-surface-900 md:block dark:text-surface-0"
          >
            {{ UtilsService.formatCurrency(item.amount) }}
          </span>

          <div class="hidden justify-end md:flex">
            <Button
              v-if="item.state !== 'paid' && canPay(item)"
              label="Zapłać"
              size="small"
              :outlined="item.state === 'pending'"
              @click="emit('pay', item)"
            />
          </div>

          <div class="hidden justify-end md:flex">
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              size="small"
              aria-haspopup="true"
              :aria-label="`Więcej: ${item.payment.name}`"
              @click="openMenu($event, item)"
            />
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
