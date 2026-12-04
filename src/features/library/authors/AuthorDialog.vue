<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import type { Author } from '@/features/library/authors/types';
  import { useAuthorsListQuery } from '@/features/library/authors/queries/useAuthorsQueries';
  import { ptFieldInputText } from '@/config/formFieldPt';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Okno „Nowy autor” / „Edytuj autora” (strona Autorów, „＋ Dodaj autora” w formularzu książki).
   * Imię → Nazwisko (nazwisko wymagane), ⇄ zamienia pola, ostrzeżenie o duplikacie na żywo z „Użyj tego autora”
   * (backend i tak odrzuca duplikat). Usuwanie zostaje w „⋮” na stronie autora.
   * Komputer: 560 px; telefon: pełny ekran ze strzałką ←.
   */
  const visible = defineModel<boolean>('visible', { default: false });
  const props = withDefaults(
    defineProps<{
      /** null = nowy autor. */
      author?: Author | null;
      /** Nowy autor: wstępnie wypełnione pola (np. z podpowiedzi albo importu książki). */
      defaultFirstName?: string;
      defaultLastName?: string;
      /** Tekst, z którego wypełniono pola - do podpowiedzi „sprawdź podział”. */
      sourceText?: string;
      saving?: boolean;
    }>(),
    { author: null, defaultFirstName: '', defaultLastName: '', sourceText: '', saving: false }
  );
  const emit = defineEmits<{
    (e: 'save', author: Author): void;
    /** „Użyj tego autora” przy wykrytym duplikacie. */
    (e: 'use-existing', author: Author): void;
  }>();

  const { data: authorsData } = useAuthorsListQuery(() => visible.value);

  const firstName = ref('');
  const lastName = ref('');
  const submitted = ref(false);

  watch(visible, open => {
    if (!open) return;
    firstName.value = props.author?.firstName ?? props.defaultFirstName;
    lastName.value = props.author?.lastName ?? props.defaultLastName;
    submitted.value = false;
  });

  function swap() {
    [firstName.value, lastName.value] = [lastName.value, firstName.value];
  }

  /** Klucz porównania jak w backendzie: bez wielkości liter, polskich znaków i nadmiarowych spacji. */
  const nameKey = (first: string, last: string) =>
    `${first} ${last}`
      .toLowerCase()
      .replace(/ł/g, 'l')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

  const duplicate = computed<Author | null>(() => {
    if (!lastName.value.trim()) return null;
    const key = nameKey(firstName.value, lastName.value);
    return (
      (authorsData.value ?? []).find(
        other => other.id !== props.author?.id && nameKey(other.firstName ?? '', other.lastName ?? '') === key
      ) ?? null
    );
  });

  const lastNameError = computed(() => submitted.value && !lastName.value.trim());
  const showSourceHint = computed(() => !props.author && !!props.sourceText.trim());
  const bookCount = computed(() => props.author?.bookCount ?? null);

  function submit() {
    submitted.value = true;
    if (lastNameError.value || duplicate.value) return;
    emit('save', {
      id: props.author?.id ?? 0,
      firstName: firstName.value.trim().replace(/\s+/g, ' '),
      lastName: lastName.value.trim().replace(/\s+/g, ' '),
    });
  }

  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-100';
  const initials = (a: Author) => `${a.firstName?.charAt(0) ?? ''}${a.lastName?.charAt(0) ?? ''}`.toUpperCase();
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
          {{ author ? 'Edytuj autora' : 'Nowy autor' }}
        </h2>
      </div>
    </template>

    <form id="author-form" class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] md:gap-2">
        <div class="flex flex-col gap-1.5">
          <label :class="labelClass" for="author-first-name">Imię</label>
          <InputText id="author-first-name" v-model="firstName" placeholder="Opcjonalnie" :pt="ptFieldInputText" />
        </div>
        <Button
          icon="pi pi-arrow-right-arrow-left"
          text
          rounded
          severity="secondary"
          class="hidden h-11 w-10 md:inline-flex"
          aria-label="Zamień imię z nazwiskiem"
          title="Zamień imię z nazwiskiem"
          @click="swap"
        />
        <div class="flex flex-col gap-1.5">
          <label :class="labelClass" for="author-last-name">Nazwisko <span class="text-primary">*</span></label>
          <InputText
            id="author-last-name"
            v-model="lastName"
            :pt="ptFieldInputText"
            :invalid="lastNameError"
            :class="{ 'border-red-500! dark:border-red-400!': lastNameError }"
          />
        </div>
      </div>
      <small v-if="lastNameError" class="-mt-2 text-sm text-red-600 dark:text-red-400">Podaj nazwisko autora.</small>
      <Button
        label="Zamień imię z nazwiskiem"
        icon="pi pi-arrow-right-arrow-left"
        text
        size="small"
        class="self-start md:hidden"
        @click="swap"
      />

      <p v-if="showSourceHint" class="text-sm text-surface-600 dark:text-surface-400">
        Uzupełnione z tekstu „{{ sourceText }}” – sprawdź, czy imię i nazwisko są we właściwych polach (np. „Ursula K.
        Le Guin”, „Carlos Ruiz Zafón”).
      </p>

      <div
        v-if="duplicate"
        role="alert"
        class="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/50 bg-amber-50 px-3.5 py-3 dark:border-amber-400/40 dark:bg-amber-950/40"
      >
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-200 text-xs font-bold text-surface-700 dark:bg-surface-800 dark:text-surface-200"
          aria-hidden="true"
        >
          {{ initials(duplicate) }}
        </span>
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="font-semibold text-amber-900 dark:text-amber-200">
            Taki autor już jest: {{ duplicate.firstName }} {{ duplicate.lastName }}
          </span>
          <span v-if="duplicate.bookCount != null" class="text-sm text-surface-600 dark:text-surface-400">
            {{ duplicate.bookCount }}
            {{ UtilsService.pluralPl(duplicate.bookCount, 'książka', 'książki', 'książek') }} w katalogu
          </span>
        </span>
        <Button label="Użyj tego autora" outlined size="small" @click="emit('use-existing', duplicate)" />
      </div>

      <p
        v-if="author && bookCount"
        class="rounded-lg bg-surface-100 px-3 py-2.5 text-sm text-surface-700 dark:bg-surface-800 dark:text-surface-200"
      >
        {{ bookCount }} {{ UtilsService.pluralPl(bookCount, 'książka', 'książki', 'książek') }} w katalogu – zmiana
        nazwy będzie widoczna przy wszystkich.
      </p>
    </form>

    <template #footer>
      <div class="flex w-full items-center gap-2">
        <span class="flex-1" />
        <Button label="Anuluj" text severity="secondary" class="max-md:hidden" @click="visible = false" />
        <Button
          type="submit"
          form="author-form"
          :label="author ? 'Zapisz' : 'Dodaj autora'"
          icon="pi pi-check"
          :loading="saving"
          :disabled="!!duplicate"
          :title="duplicate ? 'Taki autor już jest - użyj istniejącego' : undefined"
          class="max-md:h-12 max-md:flex-1"
        />
      </div>
    </template>
  </Dialog>
</template>
