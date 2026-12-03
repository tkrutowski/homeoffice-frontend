<script setup lang="ts">
  import { computed } from 'vue';
  import { describeSeriesSource } from '@/features/library/series/seriesVolumes';
  import { ptFieldInputText } from '@/config/formFieldPt';

  /** Jeden adres źródła w oknie cyklu: etykieta rozpoznanego serwisu, pole, „✕” i podpowiedź / ostrzeżenie. */
  const url = defineModel<string>({ required: true });
  const props = defineProps<{
    position: number;
    /** Po próbie zapisu: niepoprawny adres podświetlony na czerwono. */
    showError: boolean;
  }>();
  const emit = defineEmits<{
    (e: 'remove'): void;
  }>();

  const info = computed(() => describeSeriesSource(url.value));
  const invalid = computed(() => props.showError && !!url.value.trim() && !info.value.valid);
  const warning = computed(() => info.value.valid && info.value.supported && info.value.bookPage);

  const label = computed(() => {
    if (!info.value.valid) return 'adres';
    return info.value.supported ? info.value.host : 'inny serwis';
  });
  const hint = computed(() => {
    if (!info.value.valid || !info.value.supported) return null;
    if (info.value.bookPage) return 'To wygląda na adres książki, a nie cyklu – nowe tomy nie zostaną znalezione.';
    return info.value.assistant ? 'tomy i asystent AI' : 'sprawdzanie nowych tomów';
  });
  const chipClass = computed(() => {
    if (warning.value) return 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200';
    if (info.value.valid && info.value.supported) {
      return 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300';
    }
    return 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300';
  });
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex flex-wrap items-center gap-2 md:flex-nowrap">
      <span
        class="inline-flex h-7 max-w-full shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold md:w-36"
        :class="chipClass"
      >
        <i
          v-if="info.valid && info.supported"
          :class="warning ? 'pi pi-exclamation-triangle' : 'pi pi-check'"
          class="text-[10px]"
          aria-hidden="true"
        />
        <span class="truncate">{{ label }}</span>
      </span>
      <span class="flex min-w-0 flex-1 basis-full items-center gap-1 md:basis-auto">
        <InputText
          v-model="url"
          type="url"
          inputmode="url"
          placeholder="https://lubimyczytac.pl/cykl/…"
          :aria-label="`Adres źródła ${position + 1}`"
          :pt="ptFieldInputText"
          :invalid="invalid"
          :class="{
            'border-red-500! dark:border-red-400!': invalid,
            'border-amber-500! dark:border-amber-400!': warning,
          }"
          class="min-w-0 flex-1"
        />
        <Button
          icon="pi pi-times"
          text
          rounded
          severity="secondary"
          class="h-10 w-10 shrink-0"
          aria-label="Usuń adres"
          @click="emit('remove')"
        />
      </span>
    </div>
    <small v-if="invalid" class="text-sm text-red-600 md:ml-38 dark:text-red-400">
      Wpisz pełny adres strony (https://…).
    </small>
    <small
      v-else-if="hint"
      class="text-xs md:ml-38"
      :class="warning ? 'text-amber-700 dark:text-amber-300' : 'text-surface-500 dark:text-surface-400'"
    >
      {{ hint }}
    </small>
  </div>
</template>
