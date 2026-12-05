<script setup lang="ts" generic="T extends { id: number; name: string }">
  import { computed, ref } from 'vue';
  import { ptAutoCompleteInField } from '@/config/formFieldPt';

  /**
   * Wybór banku / firmy w formularzach Finansów: podpowiedzi po nazwie (bez wielkości liter) i w stopce listy
   * „＋ Dodaj {addLabel} „tekst”” (emituje `add` z wpisanym tekstem - okno dodawania trzyma rodzic, nową pozycję
   * ustawia przez `v-model`). Jak „＋ Dodaj autora” w formularzu książki.
   */
  const props = defineProps<{
    options: T[];
    inputId: string;
    /** Np. „bank”, „firmę”. */
    addLabel: string;
    placeholder?: string;
    invalid?: boolean;
    loading?: boolean;
  }>();
  const model = defineModel<T | null>({ default: null });
  const emit = defineEmits<{ (e: 'add', text: string): void }>();

  const query = ref('');
  const suggestions = ref<T[]>([]);
  function complete(event: { query: string }) {
    query.value = event.query;
    const q = event.query.trim().toLowerCase();
    suggestions.value = props.options
      .filter(option => option.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
  }
  const canAdd = computed(() => {
    const q = query.value.trim().toLowerCase();
    return q.length > 0 && !props.options.some(option => option.name.toLowerCase() === q);
  });

  const boxClass =
    'flex min-h-11 min-w-0 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-950';
  const addOptionClass =
    'flex w-full items-center gap-2 border-t border-surface-200 px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-surface-100 dark:border-surface-700 dark:hover:bg-surface-800';
</script>

<template>
  <div :class="[boxClass, invalid ? 'border-red-500! dark:border-red-400!' : '']">
    <AutoComplete
      v-model="model"
      :input-id="inputId"
      :suggestions="suggestions"
      option-label="name"
      dropdown
      force-selection
      show-empty-message
      empty-search-message="Brak wyników"
      :placeholder="placeholder"
      :loading="loading"
      :pt="ptAutoCompleteInField"
      class="min-w-0 flex-1"
      @complete="complete"
    >
      <template #footer>
        <button v-if="canAdd" type="button" :class="addOptionClass" @click="emit('add', query.trim())">
          <i class="pi pi-plus text-xs" aria-hidden="true" />
          Dodaj {{ addLabel }} „{{ query.trim() }}”
        </button>
      </template>
    </AutoComplete>
  </div>
</template>
