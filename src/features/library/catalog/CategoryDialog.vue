<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import type { Category } from '@/features/library/catalog/types';
  import { useCategoriesQuery } from '@/features/library/catalog/queries/useBooksQueries';
  import { ptFieldInputText } from '@/config/formFieldPt';

  /**
   * Okno „Nowa kategoria” („＋ Dodaj kategorię” w formularzu książki). Nazwa wymagana; duplikat wykrywany na żywo
   * (klucz jak w backendzie: bez wielkości liter, polskich znaków i nadmiarowych spacji) z „Użyj tej kategorii”
   * i zablokowanym zapisem; „Podobne kategorie” - nazwy prawie takie same (wspólny początek słowa), do wybrania
   * jednym kliknięciem. Komputer: 480 px; telefon: pełny ekran ze strzałką ←.
   */
  const visible = defineModel<boolean>('visible', { default: false });
  const props = withDefaults(
    defineProps<{
      /** Wstępnie wpisana nazwa (tekst z pola kategorii). */
      defaultName?: string;
      saving?: boolean;
    }>(),
    { defaultName: '', saving: false }
  );
  const emit = defineEmits<{
    (e: 'save', name: string): void;
    /** „Użyj tej kategorii” przy duplikacie albo kliknięcie podobnej kategorii. */
    (e: 'use-existing', category: Category): void;
  }>();

  const MAX_SIMILAR = 4;
  /** Wspólny początek słowa, od którego słowa uznajemy za podobne („kryminał” / „kryminały”). */
  const MIN_COMMON_PREFIX = 5;

  const { data: categoriesData } = useCategoriesQuery();

  const name = ref('');
  const submitted = ref(false);

  watch(visible, open => {
    if (!open) return;
    name.value = props.defaultName;
    submitted.value = false;
  });

  /** Klucz porównania jak w backendzie (`SearchText.normalize`). */
  const nameKey = (text: string) =>
    text.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();

  /** Słowa bez interpunkcji, najwyżej trzyliterowe pominięte („i”, „dla”). */
  const words = (text: string) =>
    nameKey(text)
      .split(/[^a-z0-9]+/)
      .filter(word => word.length > 3);

  const commonPrefix = (a: string, b: string) => {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return i;
  };

  const similarWords = (a: string, b: string) =>
    a.startsWith(b) || b.startsWith(a) || commonPrefix(a, b) >= MIN_COMMON_PREFIX;

  const allCategories = computed(() => categoriesData.value ?? []);
  const trimmed = computed(() => name.value.trim().replace(/\s+/g, ' '));

  const duplicate = computed<Category | null>(() => {
    if (!trimmed.value) return null;
    const key = nameKey(trimmed.value);
    return allCategories.value.find(category => nameKey(category.name) === key) ?? null;
  });

  const similar = computed<Category[]>(() => {
    const typed = words(trimmed.value);
    if (!typed.length) return [];
    return allCategories.value
      .filter(category => category.id !== duplicate.value?.id)
      .filter(category => words(category.name).some(word => typed.some(other => similarWords(word, other))))
      .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
      .slice(0, MAX_SIMILAR);
  });

  const nameError = computed(() => submitted.value && !trimmed.value);

  function submit() {
    submitted.value = true;
    if (nameError.value || duplicate.value) return;
    emit('save', trimmed.value);
  }
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    close-on-escape
    :draggable="false"
    class="md:w-120"
    :pt="{
      root: {
        class:
          'max-md:m-0! max-md:h-dvh! max-md:max-h-none! max-md:w-screen! max-md:max-w-none! max-md:rounded-none! max-md:border-0!',
      },
      header: { class: 'border-b border-surface-200 max-md:px-2! max-md:py-2! dark:border-surface-700' },
      content: { class: 'pt-5!' },
      footer: { class: 'border-t border-surface-200 pt-3! dark:border-surface-700' },
      pcCloseButton: { root: { class: 'max-md:hidden!' } },
    }"
  >
    <template #header>
      <div class="flex items-center gap-1">
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11 md:hidden"
          aria-label="Wstecz"
          @click="visible = false"
        />
        <h2 class="text-lg font-bold text-surface-900 md:text-xl dark:text-surface-0">Nowa kategoria</h2>
      </div>
    </template>

    <form id="category-form" class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <div class="flex flex-col gap-1.5">
        <label class="text-sm font-semibold text-surface-800 dark:text-surface-100" for="category-name">
          Nazwa <span class="text-primary">*</span>
        </label>
        <InputText
          id="category-name"
          v-model="name"
          autofocus
          :pt="ptFieldInputText"
          :invalid="nameError"
          :class="{ 'border-red-500! dark:border-red-400!': nameError }"
        />
        <small v-if="nameError" class="text-sm text-red-600 dark:text-red-400">Podaj nazwę kategorii.</small>
      </div>

      <div
        v-if="duplicate"
        role="alert"
        class="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/50 bg-amber-50 px-3.5 py-3 dark:border-amber-400/40 dark:bg-amber-950/40"
      >
        <i class="pi pi-exclamation-triangle text-amber-700 dark:text-amber-300" aria-hidden="true" />
        <span class="min-w-0 flex-1 font-semibold text-amber-900 dark:text-amber-200">
          Taka kategoria już jest: {{ duplicate.name }}
        </span>
        <Button label="Użyj tej kategorii" outlined size="small" @click="emit('use-existing', duplicate)" />
      </div>

      <div v-if="similar.length" class="flex flex-col gap-2">
        <p class="text-xs font-bold uppercase tracking-wide text-surface-600 dark:text-surface-400">
          Podobne kategorie
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="category in similar"
            :key="category.id"
            type="button"
            class="rounded-full border border-surface-300 px-3 py-1.5 text-sm font-semibold text-surface-700 transition-colors hover:border-primary hover:text-primary dark:border-surface-600 dark:text-surface-200"
            :title="`Użyj kategorii ${category.name}`"
            @click="emit('use-existing', category)"
          >
            {{ category.name }}
          </button>
        </div>
        <p class="text-sm text-surface-600 dark:text-surface-400">Kliknij, żeby użyć istniejącej zamiast nowej.</p>
      </div>
    </form>

    <template #footer>
      <div class="flex w-full items-center gap-2">
        <span class="flex-1" />
        <Button label="Anuluj" text severity="secondary" class="max-md:hidden" @click="visible = false" />
        <Button
          type="submit"
          form="category-form"
          label="Dodaj kategorię"
          icon="pi pi-check"
          :loading="saving"
          :disabled="!!duplicate"
          :title="duplicate ? 'Taka kategoria już jest - użyj istniejącej' : undefined"
          class="max-md:h-12 max-md:flex-1"
        />
      </div>
    </template>
  </Dialog>
</template>
