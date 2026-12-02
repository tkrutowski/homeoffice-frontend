<script setup lang="ts">
  export interface LibraryPillOption {
    value: string;
    label: string;
    icon?: string;
  }

  defineProps<{
    options: LibraryPillOption[];
    invalid?: boolean;
  }>();

  const model = defineModel<string>({ required: true });

  function select(value: string) {
    model.value = value;
  }
</script>

<template>
  <div
    role="radiogroup"
    class="flex w-full min-w-0 gap-1.5 sm:gap-2"
    :class="{ 'rounded-lg p-1 ring-1 ring-red-500 dark:ring-red-400': invalid }"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="radio"
      :aria-checked="model === option.value"
      class="inline-flex min-h-11 min-w-0 flex-1 basis-0 items-center justify-center gap-2 rounded-full border px-2 py-2 text-[13px] font-medium transition-colors sm:justify-between sm:px-3 sm:text-sm"
      :class="
        model === option.value
          ? 'border-primary bg-primary text-primary-contrast'
          : 'border-surface-300 bg-transparent text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500'
      "
      @click="select(option.value)"
    >
      <span class="truncate">{{ option.label }}</span>
      <!-- Telefon: bez ikon - trzy etykiety w jednym rzędzie się mieszczą. Ukrywa opakowanie, bo `.pi` (primeicons,
           poza warstwami Tailwinda) nadpisałoby `hidden` na samej ikonie. -->
      <span v-if="option.icon" class="hidden shrink-0 sm:inline-flex" aria-hidden="true">
        <i :class="[option.icon, 'text-base']" />
      </span>
    </button>
  </div>
</template>
