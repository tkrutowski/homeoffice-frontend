<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import type { Purchase } from '@/features/finance/purchases/types';
  import {
    useDeletePurchaseMutation,
    useUpdatePurchaseStatusMutation,
  } from '@/features/finance/purchases/queries/usePurchasesMutations';
  import { escapeHtml, sumPurchases } from '@/features/finance/purchases/usePurchaseLookup';

  /**
   * Akcje na zakupach z potwierdzeniem - wspólne dla „Do spłaty” i „Wszystkie”. Przez ref:
   * `markPaid(purchases)` (jeden, zaznaczone albo cała karta), `toggleStatus(purchase)` (Spłacony ↔ Do spłaty),
   * `remove(purchase)`. Emituje `done` po udanej akcji (np. wyczyszczenie zaznaczenia).
   */
  const emit = defineEmits<{ (e: 'done'): void }>();

  const toast = useToast();
  const statusMutation = useUpdatePurchaseStatusMutation();
  const deleteMutation = useDeletePurchaseMutation();

  type Action =
    | { kind: 'markPaid'; purchases: Purchase[] }
    | { kind: 'toggle'; purchase: Purchase }
    | { kind: 'remove'; purchase: Purchase };
  const action = ref<Action | null>(null);
  const visible = ref(false);

  const message = computed(() => {
    const a = action.value;
    if (!a) return '';
    if (a.kind === 'markPaid') {
      const items = a.purchases
        .map(p => `<li>${escapeHtml(p.name)}: ${UtilsService.formatCurrency(p.amount)}</li>`)
        .join('');
      return `<ul style="margin:0 0 8px;padding-left:20px">${items}</ul>Razem: <b>${UtilsService.formatCurrency(
        sumPurchases(a.purchases)
      )}</b>`;
    }
    if (a.kind === 'toggle') {
      const target = a.purchase.paymentStatus === PaymentStatus.PAID ? 'Do spłaty' : 'Spłacony';
      return `<b>${escapeHtml(a.purchase.name)}</b> · ${UtilsService.formatCurrency(a.purchase.amount)} - status zmieni się na <b>${target}</b>.`;
    }
    return `<b>${escapeHtml(a.purchase.name)}</b> · ${UtilsService.formatCurrency(a.purchase.amount)}. Tej operacji nie można cofnąć.`;
  });
  const title = computed(() => {
    const a = action.value;
    if (!a) return '';
    if (a.kind === 'markPaid')
      return a.purchases.length > 1
        ? `Oznaczyć ${a.purchases.length} zakupy jako spłacone?`
        : 'Oznaczyć zakup jako spłacony?';
    if (a.kind === 'toggle') return 'Zmienić status zakupu?';
    return 'Usunąć zakup?';
  });
  const confirmLabel = computed(() =>
    action.value?.kind === 'remove'
      ? 'Usuń'
      : action.value?.kind === 'markPaid'
        ? 'Oznacz jako spłacone'
        : 'Zmień status'
  );

  function open(a: Action) {
    action.value = a;
    visible.value = true;
  }
  const markPaid = (purchases: Purchase[]) => purchases.length > 0 && open({ kind: 'markPaid', purchases });
  const toggleStatus = (purchase: Purchase) => open({ kind: 'toggle', purchase });
  const remove = (purchase: Purchase) => open({ kind: 'remove', purchase });

  async function confirm() {
    const a = action.value;
    visible.value = false;
    if (!a) return;

    if (a.kind === 'markPaid') {
      const results = await Promise.allSettled(
        a.purchases.map(p => statusMutation.mutateAsync({ purchaseId: p.id, status: PaymentStatus.PAID }))
      );
      const failed = a.purchases.filter((_, i) => results[i].status === 'rejected');
      const ok = a.purchases.length - failed.length;
      if (ok > 0)
        toast.add({ severity: 'success', summary: 'Spłacone', detail: `Oznaczono zakupów: ${ok}`, life: 3000 });
      if (failed.length > 0)
        toast.add({
          severity: 'error',
          summary: 'Niepowodzenie',
          detail: `Nie oznaczono: ${failed.map(p => p.name).join(', ')}`,
          life: 5000,
        });
      emit('done');
      return;
    }

    try {
      if (a.kind === 'toggle') {
        const status = a.purchase.paymentStatus === PaymentStatus.PAID ? PaymentStatus.TO_PAY : PaymentStatus.PAID;
        await statusMutation.mutateAsync({ purchaseId: a.purchase.id, status });
        toast.add({ severity: 'success', summary: 'Zmieniono status', detail: a.purchase.name, life: 3000 });
      } else {
        await deleteMutation.mutateAsync(a.purchase.id);
        toast.add({ severity: 'success', summary: 'Usunięto zakup', detail: a.purchase.name, life: 3000 });
      }
      emit('done');
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: (error as Error)?.message ?? 'Błąd',
        detail: `${a.kind === 'remove' ? 'Błąd podczas usuwania' : 'Błąd podczas zmiany statusu'}: ${a.purchase.name}`,
        life: 5000,
      });
    }
  }

  defineExpose({ markPaid, toggleStatus, remove });
</script>

<template>
  <ConfirmationDialog
    v-model:visible="visible"
    :title="title"
    :msg="message"
    :label="confirmLabel"
    @save="confirm"
    @cancel="visible = false"
  />
</template>
