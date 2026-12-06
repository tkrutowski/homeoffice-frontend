<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import type { Bookstore } from '@/features/library/bookstores/types';
  import { ptFieldInputText } from '@/config/formFieldPt';

  /**
   * Okno „Nowa księgarnia” / „Edytuj księgarnię”: nazwa (wymagana) i adres strony (opcjonalny).
   * Używane na stronie Księgarni i w oknie półki („＋ Dodaj księgarnię” w liście księgarń).
   * Komputer: 560 px; telefon: pełny ekran ze strzałką ←. Usunięcie (`deletable`) potwierdza rodzic.
   */
  const visible = defineModel<boolean>('visible', { default: false });
  const props = withDefaults(
    defineProps<{
      /** null = nowa księgarnia. */
      bookstore?: Bookstore | null;
      /** Nowa księgarnia: wstępnie wpisana nazwa (np. tekst z wyszukiwania w oknie półki). */
      defaultName?: string;
      deletable?: boolean;
      saving?: boolean;
    }>(),
    { bookstore: null, defaultName: '', deletable: false, saving: false }
  );
  const emit = defineEmits<{
    (e: 'save', bookstore: Bookstore): void;
    (e: 'delete', bookstore: Bookstore): void;
  }>();

  const name = ref('');
  const url = ref('');
  const submitted = ref(false);

  watch(visible, open => {
    if (!open) return;
    name.value = props.bookstore?.name ?? props.defaultName;
    url.value = props.bookstore?.url ?? '';
    submitted.value = false;
  });

  const nameError = computed(() => submitted.value && !name.value.trim());
  const urlError = computed(() => {
    const value = url.value.trim();
    if (!submitted.value || !value) return false;
    try {
      return !/^https?:$/.test(new URL(value).protocol);
    } catch {
      return true;
    }
  });

  function submit() {
    submitted.value = true;
    if (nameError.value || urlError.value) return;
    emit('save', { id: props.bookstore?.id ?? 0, name: name.value.trim(), url: url.value.trim() });
  }

  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-100';
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    close-on-escape
    :draggable="false"
    class="md:w-140"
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
        <h2 class="text-lg font-bold text-surface-900 md:text-xl dark:text-surface-0">
          {{ bookstore ? 'Edytuj księgarnię' : 'Nowa księgarnia' }}
        </h2>
      </div>
    </template>

    <form id="bookstore-form" class="flex flex-col gap-5" novalidate @submit.prevent="submit">
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="bookstore-name">Nazwa <span class="text-primary">*</span></label>
        <InputText
          id="bookstore-name"
          v-model="name"
          :pt="ptFieldInputText"
          :invalid="nameError"
          :class="{ 'border-red-500! dark:border-red-400!': nameError }"
        />
        <small v-if="nameError" class="text-sm text-red-600 dark:text-red-400">Podaj nazwę księgarni.</small>
      </div>
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="bookstore-url">Adres strony</label>
        <InputText
          id="bookstore-url"
          v-model="url"
          type="url"
          inputmode="url"
          placeholder="https://… (opcjonalnie)"
          :pt="ptFieldInputText"
          :invalid="urlError"
          :class="{ 'border-red-500! dark:border-red-400!': urlError }"
        />
        <small v-if="urlError" class="text-sm text-red-600 dark:text-red-400">
          Wpisz pełny adres strony (https://…).
        </small>
      </div>
      <p v-if="bookstore && deletable" class="text-xs text-surface-500 dark:text-surface-400">
        Księgarni przypisanej do pozycji na półce nie da się usunąć.
      </p>
    </form>

    <template #footer>
      <div class="flex w-full items-center gap-2">
        <Button
          v-if="bookstore && deletable"
          label="Usuń księgarnię"
          icon="pi pi-trash"
          text
          severity="danger"
          class="max-md:px-2"
          @click="emit('delete', bookstore)"
        />
        <span class="flex-1" />
        <Button label="Anuluj" text severity="secondary" class="max-md:hidden" @click="visible = false" />
        <Button
          type="submit"
          form="bookstore-form"
          label="Zapisz"
          icon="pi pi-check"
          :loading="saving"
          class="max-md:h-12 max-md:flex-1"
        />
      </div>
    </template>
  </Dialog>
</template>
