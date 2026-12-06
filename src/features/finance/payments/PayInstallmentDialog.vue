<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import PayPaymentDialog from '@/features/finance/payments/PayPaymentDialog.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import { PaymentStatus, type Installment, type Payment } from '@/features/finance/payments/types';
  import type { LoanInstallment } from '@/features/finance/loans/types';
  import type { FeeInstallment } from '@/features/finance/fees/types';
  import { useCardsByUserQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { useUpdateLoanInstallmentMutation } from '@/features/finance/loans/queries/useLoansMutations';
  import { useUpdateFeeInstallmentMutation } from '@/features/finance/fees/queries/useFeesMutations';
  import { installmentErrorMessage } from '@/features/finance/payments/installmentErrors';
  import { UtilsService } from '@/service/UtilsService';
  import { escapeHtml } from '@/features/finance/purchases/usePurchaseLookup';

  /**
   * „Zapłać” / „Edytuj wpłatę” dla raty kredytu albo opłaty z listy płatności (`GET /v1/finance/payment`) - bez
   * wchodzenia na stronę płatności. Otwierane przez ref: `open(payment, installment)`. Rata zapłacona (ma datę
   * płatności) otwiera edycję wpłaty; niezapłacona - wpłatę z opcją „Zapłacono kartą kredytową” (karty właściciela,
   * pobierane dopiero po otwarciu okna; przy edycji backend ignoruje kartę). Mutacje unieważniają płatności,
   * kredyty / opłaty i zakupy. `remove(payment, installment)` - „Usuń wpłatę” z potwierdzeniem (rata wraca do
   * „Do zapłaty”; jeśli zapłacono kartą, backend usuwa niespłacony zakup na karcie).
   */
  const toast = useToast();
  const updateLoanInstallment = useUpdateLoanInstallmentMutation();
  const updateFeeInstallment = useUpdateFeeInstallmentMutation();

  const visible = ref(false);
  const payment = ref<Payment | null>(null);
  const installment = ref<Installment | null>(null);

  const isEdit = computed(
    () => !!installment.value?.paymentDate || installment.value?.paymentStatus === PaymentStatus.PAID
  );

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

  // ===== Usuń wpłatę =====
  const removeVisible = ref(false);
  const removeMessage = computed(() => {
    const i = installment.value;
    if (!payment.value || !i) return '';
    const date = i.paymentDate ? i.paymentDate.toLocaleDateString('pl-PL') : '—';
    return `<b>${escapeHtml(payment.value.name)}</b> · ${date} · <b>${UtilsService.formatCurrency(
      i.installmentAmountPaid
    )}</b>. Rata wróci do „Do zapłaty”.<br/><small>Jeśli zapłacono kartą, niespłacony zakup na karcie zostanie usunięty.</small>`;
  });

  function remove(p: Payment, i: Installment) {
    payment.value = p;
    installment.value = i;
    removeVisible.value = true;
  }

  async function confirmRemove() {
    const p = payment.value;
    const i = installment.value;
    removeVisible.value = false;
    if (!p || !i) return;
    const updated = { ...i, paymentDate: null, installmentAmountPaid: 0, paymentStatus: PaymentStatus.TO_PAY };
    try {
      if (p.paymentType === 'LOAN') {
        await updateLoanInstallment.mutateAsync({ installment: updated as LoanInstallment });
      } else {
        await updateFeeInstallment.mutateAsync({ installment: updated as FeeInstallment });
      }
      toast.add({ severity: 'success', summary: 'Usunięto wpłatę', detail: p.name, life: 3000 });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd podczas usuwania wpłaty',
        detail: installmentErrorMessage(error as AxiosError<{ message?: string }>, paidWhat.value),
        life: 5000,
      });
    }
  }

  defineExpose({ open, remove });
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
    :deadline="installment?.paymentDeadline ?? null"
    @save="save"
    @cancel="visible = false"
  />
  <ConfirmationDialog
    v-model:visible="removeVisible"
    title="Usunąć wpłatę?"
    :msg="removeMessage"
    label="Usuń wpłatę"
    @save="confirmRemove"
    @cancel="removeVisible = false"
  />
</template>
