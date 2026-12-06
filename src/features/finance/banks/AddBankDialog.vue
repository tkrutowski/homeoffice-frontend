<script setup lang="ts">
  /** Szybkie dodanie banku z formularza kredytu / karty - `QuickPartyDialog` (nazwa, NIP z GUS, adres i kontakt). */
  import QuickPartyDialog from '@/components/share/QuickPartyDialog.vue';
  import type { Bank } from '@/features/finance/banks/types';

  const visible = defineModel<boolean>('visible', { default: false });
  /** `defaultName` - nazwa wpisana w polu wyboru banku („＋ Dodaj bank „…””), wstawiana przy otwarciu okna. */
  defineProps<{ defaultName?: string }>();
  const emit = defineEmits<{
    (e: 'save', bank: Bank): void;
    (e: 'cancel'): void;
  }>();
</script>

<template>
  <QuickPartyDialog
    v-model:visible="visible"
    kind="bank"
    :default-name="defaultName"
    @save="emit('save', $event)"
    @cancel="emit('cancel')"
  />
</template>
