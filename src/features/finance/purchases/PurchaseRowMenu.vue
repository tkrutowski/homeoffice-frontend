<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import type { Purchase } from '@/features/finance/purchases/types';
  import { installmentPurchaseTag } from '@/features/finance/purchases/installmentPurchase';

  /**
   * Jedno menu „⋮” dla wszystkich wierszy listy zakupów: `open(event, purchase)` przez ref. Edycja prowadzi do
   * formularza; zmiana statusu i usunięcie - zdarzenia (`PurchaseActions` trzyma rodzic). Zakup wchłonięty przez
   * kredyt: tylko „Otwórz kredyt”. Zakup z płatności raty kartą nie da się usunąć (cofa się płatność raty).
   */
  const emit = defineEmits<{ (e: 'toggle', purchase: Purchase): void; (e: 'remove', purchase: Purchase): void }>();

  const router = useRouter();
  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const purchase = ref<Purchase | null>(null);

  const items = computed<MenuItem[]>(() => {
    const p = purchase.value;
    if (!p) return [];
    if (p.paymentStatus === PaymentStatus.CONVERTED) {
      return p.idLoan
        ? [
            {
              label: 'Otwórz kredyt',
              icon: 'pi pi-building-columns',
              command: () => void router.push({ name: 'PaymentLoan', params: { id: p.idLoan } }),
            },
          ]
        : [];
    }
    const blocked = installmentPurchaseTag(p);
    return [
      {
        label: 'Edytuj',
        icon: 'pi pi-pencil',
        command: () => void router.push({ name: 'Purchase', params: { isEdit: 'true', purchaseId: p.id } }),
      },
      {
        label: p.paymentStatus === PaymentStatus.PAID ? 'Oznacz jako do spłaty' : 'Oznacz jako spłacony',
        icon: 'pi pi-check',
        command: () => emit('toggle', p),
      },
      {
        label: 'Usuń',
        icon: 'pi pi-trash',
        disabled: !!blocked,
        title: blocked?.deleteBlockedTitle,
        class: blocked ? '' : 'text-red-600 dark:text-red-400',
        command: () => emit('remove', p),
      },
    ];
  });

  function open(event: Event, p: Purchase) {
    purchase.value = p;
    menu.value?.toggle(event);
  }

  defineExpose({ open });
</script>

<template>
  <Menu ref="menu" :model="items" popup />
</template>
