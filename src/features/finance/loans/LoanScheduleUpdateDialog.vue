<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import { UtilsService } from '@/service/UtilsService';
  import { dialogClass, dialogPt, useDialogPosition } from '@/config/dialogPt';
  import type { Loan, LoanInstallment } from '@/features/finance/loans/types';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import LoanScheduleImport from '@/features/finance/loans/LoanScheduleImport.vue';
  import { useReplaceLoanScheduleMutation } from '@/features/finance/loans/queries/useLoansMutations';

  /**
   * „Zaktualizuj harmonogram” na stronie harmonogramu kredytu (np. po zmianie oprocentowania zmiennego): import jak
   * w formularzu (`LoanScheduleImport`), potem podsumowanie zmian - raty dopasowane po numerze, wpłaty (kwota, data,
   * status) zostają, nadmiarowe niezapłacone raty znikają. Brak zapłaconej raty w nowym harmonogramie blokuje zapis
   * (backend też go odrzuca). Otwierane przez ref: `open(loan)`.
   */
  const toast = useToast();
  const position = useDialogPosition();
  const replaceMutation = useReplaceLoanScheduleMutation();

  const visible = ref(false);
  const loan = ref<Loan | null>(null);
  const installments = ref<LoanInstallment[]>([]);

  function open(target: Loan) {
    loan.value = target;
    installments.value = [];
    visible.value = true;
  }
  defineExpose({ open });

  const expectedPrincipal = computed(() => {
    const l = loan.value;
    if (!l) return null;
    return (Number(l.amount) || 0) + (l.commissionFinanced ? Number(l.loanCost) || 0 : 0) || null;
  });

  const isPaid = (i: LoanInstallment) =>
    i.paymentStatus === PaymentStatus.PAID || (Number(i.installmentAmountPaid) || 0) > 0;

  interface ChangedRow {
    number: number;
    deadline: Date | null;
    before: number;
    after: number;
    balance: number | null;
  }
  const diff = computed(() => {
    const existing = new Map((loan.value?.installmentList ?? []).map(i => [i.installmentNumber, i]));
    const incoming = new Set(installments.value.map(i => i.installmentNumber));
    const changed: ChangedRow[] = [];
    let added = 0;
    let paidKept = 0;
    for (const row of installments.value) {
      const current = existing.get(row.installmentNumber);
      if (!current) {
        added++;
        continue;
      }
      if (isPaid(current)) {
        paidKept++;
        continue;
      }
      if (Math.abs(current.installmentAmountToPay - row.installmentAmountToPay) > 0.005)
        changed.push({
          number: row.installmentNumber,
          deadline: row.paymentDeadline,
          before: current.installmentAmountToPay,
          after: row.installmentAmountToPay,
          balance: row.balanceAfter ?? null,
        });
    }
    const dropped = [...existing.values()].filter(i => !incoming.has(i.installmentNumber));
    return {
      changed,
      added,
      paidKept,
      removed: dropped.filter(i => !isPaid(i)).length,
      missingPaid: dropped
        .filter(isPaid)
        .map(i => i.installmentNumber)
        .sort((a, b) => a - b),
    };
  });
  const blocked = computed(() => diff.value.missingPaid.length > 0);
  const CHANGED_SHOWN = 6;

  async function save() {
    if (!loan.value || installments.value.length === 0 || blocked.value) return;
    try {
      await replaceMutation.mutateAsync({ loanId: loan.value.id, installments: installments.value });
      toast.add({ severity: 'success', summary: 'Zaktualizowano harmonogram', detail: loan.value.name, life: 3000 });
      visible.value = false;
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Nie udało się zapisać harmonogramu',
        detail: reason?.response?.data?.message ?? reason?.message,
        life: 6000,
      });
    }
  }

  const money = (value: number) => UtilsService.formatCurrency(value) ?? '—';
  const formatDate = (date: Date | null) => (date ? date.toLocaleDateString('pl-PL') : '—');
  const tileClass = 'flex flex-col gap-0.5 rounded-xl px-3.5 py-3';
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :position="position"
    :draggable="false"
    header="Zaktualizuj harmonogram"
    :class="[dialogClass, 'max-w-4xl']"
    :pt="dialogPt"
  >
    <p class="m-0 text-sm text-surface-600 dark:text-surface-400">
      {{ loan?.name }} · {{ loan?.bank?.name }} - np. po zmianie oprocentowania. Wpłaty zostają, raty dopasowane po
      numerze.
    </p>

    <LoanScheduleImport
      v-model="installments"
      :expected-principal="expectedPrincipal"
      :disabled="replaceMutation.isPending.value"
    />

    <template v-if="installments.length">
      <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div :class="tileClass" class="bg-primary/5 ring-1 ring-primary/25 dark:bg-primary/10">
          <span class="text-xl font-bold tabular-nums text-surface-900 dark:text-surface-0">{{
            diff.changed.length
          }}</span>
          <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">Zmieniona kwota</span>
          <span class="text-xs text-surface-600 dark:text-surface-400">raty do zapłaty</span>
        </div>
        <div :class="tileClass" class="bg-surface-100 dark:bg-surface-800">
          <span class="text-xl font-bold tabular-nums text-surface-900 dark:text-surface-0">{{ diff.paidKept }}</span>
          <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">Wpłaty bez zmian</span>
          <span class="text-xs text-surface-600 dark:text-surface-400">zapłacone raty dostają tylko rozbicie</span>
        </div>
        <div :class="tileClass" class="bg-surface-100 dark:bg-surface-800">
          <span class="text-xl font-bold tabular-nums text-surface-900 dark:text-surface-0">
            {{ diff.added }} / {{ diff.removed }}
          </span>
          <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">Dodane / usunięte</span>
          <span class="text-xs text-surface-600 dark:text-surface-400">
            {{ diff.added || diff.removed ? 'zmienia się liczba rat' : 'liczba rat się zgadza' }}
          </span>
        </div>
      </div>

      <div v-if="diff.changed.length" class="flex flex-col gap-2">
        <span class="text-sm font-bold text-surface-900 dark:text-surface-0">Zmienione kwoty rat</span>
        <div class="overflow-hidden rounded-xl border border-surface-200 text-sm tabular-nums dark:border-surface-700">
          <div
            class="grid grid-cols-[3rem_6.5rem_1fr_1fr_1fr] gap-2.5 bg-surface-50 px-3 py-2 text-xs font-semibold text-surface-600 dark:bg-surface-800 dark:text-surface-300"
          >
            <span>Nr</span><span>Termin</span><span class="text-right">Było</span><span class="text-right">Będzie</span>
            <span class="text-right">Saldo po</span>
          </div>
          <div
            v-for="row in diff.changed.slice(0, CHANGED_SHOWN)"
            :key="row.number"
            class="grid grid-cols-[3rem_6.5rem_1fr_1fr_1fr] gap-2.5 border-t border-surface-100 px-3 py-1.5 dark:border-surface-800"
          >
            <span class="text-surface-500">{{ row.number }}</span>
            <span>{{ formatDate(row.deadline) }}</span>
            <span class="text-right text-surface-500 line-through">{{ money(row.before) }}</span>
            <span class="text-right font-bold text-surface-900 dark:text-surface-0">{{ money(row.after) }}</span>
            <span class="text-right">{{ row.balance !== null ? money(row.balance) : '—' }}</span>
          </div>
        </div>
        <span v-if="diff.changed.length > CHANGED_SHOWN" class="text-xs text-surface-600 dark:text-surface-400">
          … i {{ diff.changed.length - CHANGED_SHOWN }} kolejnych.
        </span>
      </div>

      <p
        v-if="blocked"
        role="alert"
        class="m-0 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
      >
        Zapłaconych rat nr {{ diff.missingPaid.join(', ') }} nie ma w nowym harmonogramie - nie można go zapisać.
        Sprawdź, czy plik obejmuje cały okres kredytu.
      </p>
    </template>

    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="visible = false" />
      <Button
        label="Zapisz harmonogram"
        :loading="replaceMutation.isPending.value"
        :disabled="installments.length === 0 || blocked"
        @click="save"
      />
    </template>
  </Dialog>
</template>
