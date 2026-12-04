<script setup lang="ts">
  import { computed } from 'vue';
  import { useInstanceStatus } from '@/composables/useInstanceStatus';

  /** Wiersz „Serwer” w menu konta: kropka stanu, nazwa, stan słownie i przycisk Uruchom / Zatrzymaj. */
  const props = defineProps<{
    idInstance: string;
    nameInstance: string;
    /** Arkusz na telefonie - większe wiersze i przyciski (44 px). */
    sheet?: boolean;
  }>();

  const { status, busy, toggle } = useInstanceStatus(props.idInstance);

  const STATUS_LABELS: Record<NonNullable<typeof status.value>, string> = {
    running: 'działa',
    stopped: 'zatrzymany',
    pending: 'zmiana stanu…',
    error: 'nie udało się sprawdzić',
  };
  const statusLabel = computed(() => (status.value ? STATUS_LABELS[status.value] : 'sprawdzam…'));

  const dotClass = computed(() => {
    switch (status.value) {
      case 'running':
        return 'bg-green-600 dark:bg-green-400';
      case 'pending':
        return 'bg-yellow-500 dark:bg-yellow-400';
      case 'error':
        return 'bg-red-600 dark:bg-red-400';
      default:
        return 'border-2 border-surface-400 dark:border-surface-500';
    }
  });
</script>

<template>
  <div class="flex items-center gap-3" :class="sheet ? 'min-h-14 pl-5 pr-4' : 'min-h-11 pl-3 pr-1.5'">
    <span class="h-2.5 w-2.5 shrink-0 rounded-full" :class="dotClass" aria-hidden="true" />
    <span class="flex min-w-0 flex-1 flex-col">
      <span class="text-surface-900 dark:text-surface-0" :class="sheet ? 'text-[15px]' : 'text-sm'">
        {{ nameInstance }}
      </span>
      <span class="text-xs text-surface-600 dark:text-surface-400">{{ statusLabel }}</span>
    </span>
    <Button
      :label="status === 'running' ? 'Zatrzymaj' : 'Uruchom'"
      :severity="status === 'running' ? 'secondary' : undefined"
      outlined
      size="small"
      :loading="busy"
      :disabled="busy"
      :class="sheet ? 'h-11' : 'h-8'"
      :aria-label="`${status === 'running' ? 'Zatrzymaj' : 'Uruchom'} serwer ${nameInstance}`"
      @click="toggle"
    />
  </div>
</template>
