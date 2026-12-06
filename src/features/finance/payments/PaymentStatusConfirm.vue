<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import { PaymentStatus, type Payment } from '@/features/finance/payments/types';
  import { useUpdateLoanStatusMutation } from '@/features/finance/loans/queries/useLoansMutations';
  import { useUpdateFeeStatusMutation } from '@/features/finance/fees/queries/useFeesMutations';
  import { escapeHtml } from '@/features/finance/purchases/usePurchaseLookup';

  /**
   * Zmiana statusu całego kredytu / opłaty (Spłacony ↔ Do spłaty) z potwierdzeniem - dawne „Zmień status” z menu
   * kontekstowego listy płatności. Otwierane przez ref: `ask(payment)`.
   */
  const toast = useToast();
  const updateLoanStatus = useUpdateLoanStatusMutation();
  const updateFeeStatus = useUpdateFeeStatusMutation();

  const visible = ref(false);
  const payment = ref<Payment | null>(null);

  const isLoan = computed(() => payment.value?.paymentType === 'LOAN');
  const newStatus = computed(() =>
    payment.value?.paymentStatus === PaymentStatus.PAID ? PaymentStatus.TO_PAY : PaymentStatus.PAID
  );
  const message = computed(() => {
    if (!payment.value) return '';
    const what = isLoan.value ? 'kredytu' : 'opłaty';
    const target = newStatus.value === PaymentStatus.PAID ? 'Spłacony' : 'Do spłaty';
    return `<b>${escapeHtml(payment.value.name)}</b> - status ${what} zmieni się na <b>${target}</b>.`;
  });
  const title = computed(() => {
    const what = isLoan.value ? 'kredyt' : 'opłatę';
    return newStatus.value === PaymentStatus.PAID
      ? `Oznaczyć ${what} jako spłacon${isLoan.value ? 'y' : 'ą'}?`
      : `Przywrócić ${what} do spłaty?`;
  });

  function ask(p: Payment) {
    payment.value = p;
    visible.value = true;
  }

  async function save() {
    const p = payment.value;
    visible.value = false;
    if (!p) return;
    const what = isLoan.value ? 'kredytu' : 'opłaty';
    try {
      if (p.paymentType === 'LOAN') {
        await updateLoanStatus.mutateAsync({ loanId: p.id, status: newStatus.value });
      } else {
        await updateFeeStatus.mutateAsync({ feeId: p.id, status: newStatus.value });
      }
      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: `Zmieniono status ${what}: ${p.name}`,
        life: 3000,
      });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: (error as Error)?.message ?? 'Błąd',
        detail: `Błąd podczas zmiany statusu ${what}: ${p.name}`,
        life: 5000,
      });
    }
  }

  defineExpose({ ask });
</script>

<template>
  <ConfirmationDialog
    v-model:visible="visible"
    :title="title"
    :msg="message"
    :label="newStatus === PaymentStatus.PAID ? 'Oznacz jako spłacon' + (isLoan ? 'y' : 'ą') : 'Przywróć do spłaty'"
    @save="save"
    @cancel="visible = false"
  />
</template>
