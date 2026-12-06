<script setup lang="ts">
  /**
   * Kafelek zakładki importu = przełącznik widoczności swoich wierszy (domyślnie widoczne). Włączony: kolorowy pasek
   * u góry, oko + „widoczne”; wyłączony: wyszarzony, przerywana ramka, przekreślone oko + „ukryte”.
   */
  type Tone = 'danger' | 'primary' | 'success' | 'muted';
  defineProps<{
    label: string;
    count: number;
    tone: Tone;
    visible: boolean;
    compact?: boolean;
  }>();
  const emit = defineEmits<{ toggle: [] }>();

  const toneBar: Record<Tone, string> = {
    danger: 'border-t-red-600 dark:border-t-red-500',
    primary: 'border-t-primary',
    success: 'border-t-emerald-700 dark:border-t-emerald-500',
    muted: 'border-t-surface-400 dark:border-t-surface-500',
  };
  const toneText: Record<Tone, string> = {
    danger: 'text-red-700 dark:text-red-400',
    primary: 'text-surface-700 dark:text-surface-300',
    success: 'text-emerald-700 dark:text-emerald-400',
    muted: 'text-surface-700 dark:text-surface-300',
  };
</script>

<template>
  <button
    type="button"
    :aria-pressed="visible"
    :aria-label="`${label}: ${count}, ${visible ? 'widoczne - kliknij, aby ukryć' : 'ukryte - kliknij, aby pokazać'}`"
    class="flex min-w-0 flex-col gap-0.5 rounded-2xl border border-t-4 text-left transition-colors"
    :class="[
      compact ? 'px-2.5 pb-2.5 pt-2' : 'px-4 pb-3.5 pt-3',
      visible
        ? [
            'border-surface-200 bg-surface-0 hover:border-surface-300 dark:border-surface-700 dark:bg-surface-900',
            toneBar[tone],
          ]
        : 'border-dashed border-surface-400 border-t-surface-300 bg-surface-100 dark:border-surface-600 dark:border-t-surface-700 dark:bg-surface-800/60',
    ]"
    @click="emit('toggle')"
  >
    <span class="flex items-center justify-between gap-1.5">
      <span
        class="font-semibold leading-tight"
        :class="[
          compact ? 'text-[0.7rem]' : 'text-sm',
          visible ? toneText[tone] : 'text-surface-600 dark:text-surface-400',
        ]"
      >
        {{ label }}
      </span>
      <span
        class="inline-flex shrink-0 items-center gap-1 text-xs font-semibold"
        :class="visible ? 'text-surface-700 dark:text-surface-300' : 'text-surface-600 dark:text-surface-400'"
      >
        <i :class="visible ? 'pi pi-eye' : 'pi pi-eye-slash'" aria-hidden="true" />
        <span v-if="!compact">{{ visible ? 'widoczne' : 'ukryte' }}</span>
      </span>
    </span>
    <span
      class="font-bold tabular-nums leading-tight"
      :class="[
        compact ? 'text-2xl' : 'text-3xl',
        visible
          ? tone === 'danger' && count > 0
            ? 'text-red-700 dark:text-red-400'
            : 'text-surface-900 dark:text-surface-0'
          : 'text-surface-600 dark:text-surface-400',
      ]"
    >
      {{ count }}
    </span>
    <span
      class="flex flex-col gap-0.5 leading-snug text-surface-600 dark:text-surface-400"
      :class="compact ? 'text-[0.7rem]' : 'text-sm'"
    >
      <slot />
    </span>
  </button>
</template>
