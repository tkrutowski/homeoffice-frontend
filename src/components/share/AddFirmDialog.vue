<script setup lang="ts">
  /** Szybkie dodanie firmy z formularza - `QuickPartyDialog` (nazwa, NIP z GUS, adres i kontakt). */
  import QuickPartyDialog from '@/components/share/QuickPartyDialog.vue';
  import type { Firm } from '@/types/Firm';

  const visible = defineModel<boolean>('visible', { default: false });
  /** `defaultName` - nazwa wpisana w polu wyboru firmy („＋ Dodaj firmę „…””), wstawiana przy otwarciu okna. */
  defineProps<{ defaultName?: string }>();
  const emit = defineEmits<{
    (e: 'save', firm: Firm): void;
    (e: 'cancel'): void;
  }>();
</script>

<template>
  <QuickPartyDialog
    v-model:visible="visible"
    kind="firm"
    :default-name="defaultName"
    @save="emit('save', $event)"
    @cancel="emit('cancel')"
  />
</template>
