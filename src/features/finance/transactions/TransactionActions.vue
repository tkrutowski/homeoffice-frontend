<script setup lang="ts">
  /**
   * Menu „⋮” wiersza transakcji (Edytuj / Usuń) i potwierdzenie usunięcia - jedno na widok.
   * Rodzic woła `openMenu(event, transaction)` / `remove(transaction)` przez ref; edycję obsługuje zdarzenie `edit`.
   */
  import { computed, ref } from 'vue';
  import Menu from 'primevue/menu';
  import type { MenuItem } from 'primevue/menuitem';
  import { useToast } from 'primevue/usetoast';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import type { BankTransaction } from '@/features/finance/transactions/types';
  import { useFirmsStore } from '@/stores/firms';
  import { UtilsService } from '@/service/UtilsService';
  import { useDeleteTransactionMutation } from '@/features/finance/transactions/queries/useTransactionsMutations';
  import { escapeHtml } from '@/features/finance/purchases/usePurchaseLookup';

  const emit = defineEmits<{ edit: [transaction: BankTransaction] }>();

  const toast = useToast();
  const firmStore = useFirmsStore();
  const deleteMutation = useDeleteTransactionMutation();

  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const current = ref<BankTransaction | null>(null);
  const toDelete = ref<BankTransaction | null>(null);
  const showConfirm = ref(false);

  const items = computed<MenuItem[]>(() => [
    { label: 'Edytuj', icon: 'pi pi-pencil', command: () => current.value && emit('edit', current.value) },
    { label: 'Usuń', icon: 'pi pi-trash', command: () => current.value && remove(current.value) },
  ]);

  const confirmMessage = computed(() => {
    const t = toDelete.value;
    if (!t) return '';
    const name = t.description || firmStore.getFirm(t.idFirm)?.name || 'transakcję';
    return `<b>${escapeHtml(name)}</b> · ${escapeHtml(t.transactionDate)} · <b>${escapeHtml(
      UtilsService.formatCurrency(Math.abs(Number(t.amount))) ?? ''
    )}</b>. Tej operacji nie można cofnąć.`;
  });

  function openMenu(event: Event, transaction: BankTransaction) {
    current.value = transaction;
    menu.value?.toggle(event);
  }

  function remove(transaction: BankTransaction) {
    toDelete.value = transaction;
    showConfirm.value = true;
  }

  async function confirmDelete() {
    const t = toDelete.value;
    showConfirm.value = false;
    if (!t) return;
    try {
      await deleteMutation.mutateAsync(t.id);
      toast.add({ severity: 'success', summary: 'Usunięto', detail: 'Transakcja została usunięta.', life: 3000 });
    } catch {
      toast.add({ severity: 'error', summary: 'Błąd', detail: 'Nie udało się usunąć transakcji.', life: 3000 });
    }
  }

  defineExpose({ openMenu, remove });
</script>

<template>
  <Menu ref="menu" :model="items" popup />
  <ConfirmationDialog
    v-model:visible="showConfirm"
    title="Usunąć transakcję?"
    :msg="confirmMessage"
    @save="confirmDelete"
    @cancel="showConfirm = false"
  />
</template>
