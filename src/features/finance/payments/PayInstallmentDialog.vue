<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import PayPaymentDialog from '@/features/finance/payments/PayPaymentDialog.vue';
  import { PaymentStatus, type Installment, type Payment } from '@/features/finance/payments/types';
  import type { LoanInstallment } from '@/features/finance/loans/types';
  import type { FeeInstallment } from '@/features/finance/fees/types';
  import { useCardsByUserQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { useUpdateLoanInstallmentMutation } from '@/features/finance/loans/queries/useLoansMutations';
  import { useUpdateFeeInstallmentMutation } from '@/features/finance/fees/queries/useFeesMutations';
  import { installmentErrorMessage } from '@/features/finance/payments/installmentErrors';

  /**
   * „Zapłać” / „Edytuj wpłatę” dla raty kredytu albo opłaty z listy płatności (`GET /v1/finance/payment`) - bez
   * wchodzenia na stronę płatności. Otwierane przez ref: `open(payment, installment)`. Rata zapłacona (ma datę
   * płatności) otwiera edycję wpłaty; niezapłacona - wpłatę z opcją „Zapłacono kartą kredytową” (karty właściciela,
   * pobierane dopiero po otwarciu okna; przy edycji backend ignoruje kartę). Mutacje unieważniają płatności,
   * kredyty / opłaty i zakupy.
   */
  const toast = useToast();
  const updateLoanInstallment = useUpdateLoanInstallmentMutation();
  const updateFeeInstallment = useUpdateFeeInstallmentMutation();

  const visible = ref(false);
  const payment = ref<Payment | null>(null);
  const installment = ref<Installment | null>(null);

  const isEdit = computed(() => !!installment.value?.paymentDate);

  const cardsQuery = useCardsByUserQuery(
    () => payment.value?.idUser ?? 0,
    'ACTIVE',
    () => visible.value && !isEdit.value
  );
  const cards = computed(() => cardsQuery.data.value ?? []);

  const amount = computed(() => {
    const i = installment.value;
    if (!i) return 0;
    return Number(isEdit.value ? i.installmentAmountPaid : i.installmentAmountToPay) || 0;
  });
  const date = computed(() => installment.value?.paymentDate ?? new Date());
  const subtitle = computed(() => {
    const i = installment.value;
    if (!payment.value || !i) return '';
    const deadline = i.paymentDeadline
      ? ` · termin ${i.paymentDeadline.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })}`
      : '';
    return `${payment.value.name}${deadline}`;
  });
  const paidWhat = computed(() => (payment.value?.paymentType === 'LOAN' ? 'rata' : 'opłata'));

  function open(p: Payment, i: Installment) {
    payment.value = p;
    installment.value = i;
    visible.value = true;
  }

  async function save(paymentDate: Date, paidAmount: number, idCard: number | null) {
    const p = payment.value;
    const i = installment.value;
    if (!p || !i) return;
    const withCard = !isEdit.value && !!idCard;
    visible.value = false;

    // Kopia - nie zmieniamy obiektu z cache zapytania.
    const updated = { ...i, paymentDate, installmentAmountPaid: paidAmount, paymentStatus: PaymentStatus.PAID };
    const cardId = withCard ? idCard : null;
    try {
      if (p.paymentType === 'LOAN') {
        await updateLoanInstallment.mutateAsync({ installment: updated as LoanInstallment, idCard: cardId });
      } else {
        await updateFeeInstallment.mutateAsync({ installment: updated as FeeInstallment, idCard: cardId });
      }
      toast.add({
        severity: 'success',
        summary: isEdit.value ? 'Zmieniono wpłatę' : 'Zapłacono',
        detail: withCard ? `${p.name}: na karcie dodano zakup do spłaty.` : p.name,
        life: 3000,
      });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd podczas płatności',
        detail: installmentErrorMessage(error as AxiosError<{ message?: string }>, paidWhat.value),
        life: 5000,
      });
    }
  }

  defineExpose({ open });
</script>

<template>
  <PayPaymentDialog
    v-model:visible="visible"
    :amount="amount"
    :date="date"
    :is-edit="isEdit"
    :allow-card="!isEdit"
    :cards="cards"
    :cards-loading="cardsQuery.isFetching.value"
    :subtitle="subtitle"
    @save="save"
    @cancel="visible = false"
  />
</template>
