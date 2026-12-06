<script setup lang="ts">
  /**
   * Przycisk „Import z CSV” (Transakcje, Zakupy · Do spłaty). Bez importu: wybór pliku, start importu i przejście na
   * stronę importu (`TransactionsImport`); import w trakcie albo czekający na zapis: przejście na stronę
   * (napis „· czeka”). `compact` - sama ikona (telefon).
   */
  import { ref } from 'vue';
  import { useRouter } from 'vue-router';
  import { storeToRefs } from 'pinia';
  import { useBankCsvImportStore } from '@/features/finance/transactions/bankCsvImport.store';

  withDefaults(defineProps<{ label?: string; compact?: boolean }>(), { label: 'Import z CSV', compact: false });

  const router = useRouter();
  const store = useBankCsvImportStore();
  const { status, isBusy, isReady } = storeToRefs(store);
  const fileInput = ref<HTMLInputElement | null>(null);

  function openPage() {
    void router.push({ name: 'TransactionsImport' });
  }

  function onClick() {
    if (status.value === 'idle' || status.value === 'error') fileInput.value?.click();
    else openPage();
  }

  function onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    // Postęp i błąd pokazuje strona importu.
    store.startImport(file).catch(() => undefined);
    openPage();
  }
</script>

<template>
  <input
    ref="fileInput"
    type="file"
    accept=".csv"
    class="hidden"
    aria-hidden="true"
    tabindex="-1"
    @change="onFileSelected"
  />
  <Button
    :label="compact ? undefined : isReady ? `${label} · czeka` : label"
    :icon="isBusy ? 'pi pi-spin pi-spinner' : 'pi pi-upload'"
    :severity="isReady || isBusy ? undefined : 'secondary'"
    outlined
    :class="compact ? 'h-11 w-11 shrink-0' : ''"
    :aria-label="compact ? (isReady ? `${label} - czeka na zapis` : label) : undefined"
    :title="
      isReady
        ? 'Import czeka na sprawdzenie i zapis'
        : isBusy
          ? 'Import w trakcie'
          : 'Importuj transakcje i zakupy kartą z pliku CSV Millennium Bank'
    "
    @click="onClick"
  />
</template>
