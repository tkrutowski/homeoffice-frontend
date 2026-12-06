<script setup lang="ts">
  import { computed, ref, useTemplateRef, type PropType } from 'vue';
  import LibraryOptionPills from '@/features/library/shelf/LibraryOptionPills.vue';
  import { AUDIOBOOK_PLATFORM_ORDER, getPlatformIcon } from '@/features/library/shelf/audiobookPlatformIcons';
  import { ptDatePickerField, ptSelectInField, ptTextareaField } from '@/config/formFieldPt';
  import { EditionType, ReadingStatus } from '@/features/library/shelf/types';
  import type {
    AudiobookAvailabilityResponse,
    AudiobookAvailabilityResult,
    Bookstore,
    UserBook,
  } from '@/features/library/shelf/types';
  import { BuildingStorefrontIcon } from '@heroicons/vue/24/outline';

  /**
   * Pola pozycji na półce (dodawanie / edycja), jedna kolumna: stan czytania + daty, wydanie i własność
   * (+ dostępność audiobooka tylko przy wydaniu Audiobook), księgarnia, notatki. Nagłówek z książką i przyciski
   * są w `AddEditUserBookDialog`.
   */
  const userbook = defineModel<UserBook>('userbook', { required: true });
  const selectedBookstore = defineModel<Bookstore | null>('selectedBookstore', { default: null });
  const readingDateFrom = defineModel<Date | null>('readingDateFrom', { default: null });
  const readingDateTo = defineModel<Date | null>('readingDateTo', { default: null });

  const props = defineProps({
    bookstores: {
      type: Array as PropType<Bookstore[]>,
      default: () => [],
    },
    ownershipPillOptions: {
      type: Array as PropType<{ value: string; label: string; icon: string }[]>,
      required: true,
    },
    editionPillOptions: {
      type: Array as PropType<{ value: string; label: string; icon: string }[]>,
      required: true,
    },
    showErrorBookstore: {
      type: Boolean,
      default: false,
    },
    showErrorOwnership: {
      type: Boolean,
      default: false,
    },
    showErrorEditionType: {
      type: Boolean,
      default: false,
    },
    showErrorReadingStatus: {
      type: Boolean,
      default: false,
    },
    showErrorDuplicateStatus: {
      type: Boolean,
      default: false,
    },
    duplicateStatusMessage: {
      type: String,
      default: '',
    },
    showErrorDateFrom: {
      type: Boolean,
      default: false,
    },
    showErrorDateTo: {
      type: Boolean,
      default: false,
    },
    readToErrorMessage: {
      type: String,
      default: 'Pole jest wymagane.',
    },
    loadingBookstore: {
      type: Boolean,
      default: false,
    },
    audiobookAvailability: {
      type: Object as PropType<AudiobookAvailabilityResponse | null>,
      default: null,
    },
    loadingAudiobookAvailability: {
      type: Boolean,
      default: false,
    },
    /** „Czytana do” wpisana automatycznie (po wybraniu „Przeczytana”) - podpowiedź przy polu. */
    readToAutoFilled: {
      type: Boolean,
      default: false,
    },
  });

  const emit = defineEmits<{
    bookstoreChange: [];
    /** „＋ Dodaj księgarnię” w liście - tekst z wyszukiwania jako nazwa. */
    addBookstore: [name: string];
  }>();

  /** Tekst wpisany w wyszukiwanie listy księgarń - nazwa nowej księgarni. */
  const bookstoreFilter = ref('');
  const bookstoreSelect = useTemplateRef<{ hide: (isFocus?: boolean) => void }>('bookstoreSelect');

  function addBookstore() {
    const name = bookstoreFilter.value.trim();
    bookstoreSelect.value?.hide();
    emit('addBookstore', name);
  }

  const READING_STATUS_OPTIONS = [
    { value: ReadingStatus.NOT_READ, label: 'Planuję', icon: 'pi pi-bookmark' },
    { value: ReadingStatus.READ_NOW, label: 'Czytam', icon: 'pi pi-book' },
    { value: ReadingStatus.READ, label: 'Przeczytana', icon: 'pi pi-check' },
  ];

  const isAudiobook = computed(() => userbook.value.editionType === EditionType.AUDIOBOOK);

  const sortedAudiobookPlatforms = computed((): AudiobookAvailabilityResult[] => {
    const results = props.audiobookAvailability?.results ?? [];
    const byId = new Map(results.map(r => [r.bookstoreId, r]));
    return AUDIOBOOK_PLATFORM_ORDER.map(id => byId.get(id)).filter(
      (r): r is AudiobookAvailabilityResult => r != null && getPlatformIcon(r.bookstoreId) != null
    );
  });

  // Planuję: bez dat. Czytam: tylko „od”. Przeczytana: obie.
  const showDateFrom = computed(() => userbook.value.readingStatus !== ReadingStatus.NOT_READ);
  const showDateTo = computed(() => userbook.value.readingStatus === ReadingStatus.READ);

  function today(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  const labelClass = 'text-sm text-surface-600 dark:text-surface-400';
  const legendClass = 'mb-3 font-bold text-surface-900 dark:text-surface-0';
  const errorClass = 'text-sm text-red-600 dark:text-red-400';
</script>

<template>
  <div class="flex flex-col gap-6">
    <!-- `min-w-0` na fieldset: domyślnie ma min-inline-size: min-content i rozpychałby okno na telefonie. -->
    <!-- STAN CZYTANIA -->
    <fieldset class="flex min-w-0 flex-col gap-3">
      <legend :class="legendClass">Stan czytania</legend>
      <LibraryOptionPills
        v-model="userbook.readingStatus"
        :options="READING_STATUS_OPTIONS"
        :invalid="showErrorReadingStatus || showErrorDuplicateStatus"
      />
      <small v-if="showErrorReadingStatus" :class="errorClass">Pole jest wymagane.</small>
      <small v-if="showErrorDuplicateStatus" :class="errorClass">{{ duplicateStatusMessage }}</small>

      <div v-if="showDateFrom" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label :class="labelClass" for="userbook-date-from">Czytana od</label>
          <div class="flex gap-2">
            <DatePicker
              id="userbook-date-from"
              v-model="readingDateFrom"
              show-icon
              date-format="dd.mm.yy"
              :invalid="showErrorDateFrom"
              :pt="ptDatePickerField"
              class="min-w-0 flex-1"
            />
            <Button label="Dziś" text size="small" class="shrink-0" @click="readingDateFrom = today()" />
          </div>
          <small v-if="showErrorDateFrom" :class="errorClass">Pole jest wymagane.</small>
        </div>
        <div v-if="showDateTo" class="flex flex-col gap-1.5">
          <label :class="labelClass" for="userbook-date-to">
            Czytana do
            <span v-if="readToAutoFilled" class="text-primary"> · ustawiono dziś</span>
          </label>
          <div class="flex gap-2">
            <DatePicker
              id="userbook-date-to"
              v-model="readingDateTo"
              show-icon
              date-format="dd.mm.yy"
              :invalid="showErrorDateTo"
              :pt="ptDatePickerField"
              class="min-w-0 flex-1"
            />
            <Button label="Dziś" text size="small" class="shrink-0" @click="readingDateTo = today()" />
          </div>
          <small v-if="showErrorDateTo" :class="errorClass">{{ readToErrorMessage }}</small>
        </div>
      </div>
    </fieldset>

    <div class="h-px bg-surface-200 dark:bg-surface-700" />

    <!-- WYDANIE I WŁASNOŚĆ -->
    <fieldset class="flex min-w-0 flex-col gap-4">
      <legend :class="legendClass">Wydanie i własność</legend>
      <div class="flex flex-col gap-1.5">
        <span :class="labelClass">Wydanie</span>
        <LibraryOptionPills
          v-model="userbook.editionType"
          :options="editionPillOptions"
          :invalid="showErrorEditionType"
        />
        <small v-if="showErrorEditionType" :class="errorClass">Pole jest wymagane.</small>
        <!-- Dostępność audiobooka - tylko przy wydaniu Audiobook (sprawdzanie startuje dopiero wtedy). -->
        <div
          v-if="isAudiobook"
          class="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-sm text-surface-600 dark:text-surface-400"
          aria-live="polite"
        >
          <span v-if="loadingAudiobookAvailability" class="flex items-center gap-2">
            <i class="pi pi-spin pi-spinner" aria-hidden="true" /> Sprawdzam dostępność audiobooka…
          </span>
          <template v-else-if="sortedAudiobookPlatforms.length > 0">
            <span>Dostępność:</span>
            <template v-for="platform in sortedAudiobookPlatforms" :key="platform.bookstoreId">
              <a
                v-if="platform.available && platform.url"
                :href="platform.url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 font-medium text-green-700 hover:underline dark:text-green-400"
              >
                <img :src="getPlatformIcon(platform.bookstoreId)" alt="" class="h-5 w-5 object-contain" />
                {{ platform.platformName }}
              </a>
              <span v-else class="inline-flex items-center gap-1.5 text-surface-500 line-through">
                <img
                  :src="getPlatformIcon(platform.bookstoreId)"
                  alt=""
                  class="h-5 w-5 object-contain opacity-60 grayscale"
                />
                {{ platform.platformName }}
              </span>
            </template>
          </template>
        </div>
      </div>
      <div class="flex flex-col gap-1.5">
        <span :class="labelClass">Własność</span>
        <LibraryOptionPills
          v-model="userbook.ownershipStatus"
          :options="ownershipPillOptions"
          :invalid="showErrorOwnership"
        />
        <small v-if="showErrorOwnership" :class="errorClass">Pole jest wymagane.</small>
      </div>
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="userbook-bookstore">Księgarnia</label>
        <div class="flex gap-2">
          <div
            class="flex min-h-11 min-w-0 flex-1 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-950"
            :class="{ 'border-red-500 dark:border-red-400': showErrorBookstore }"
          >
            <div
              class="flex shrink-0 items-center border-r border-surface-300 px-3 text-surface-500 dark:border-surface-600 dark:text-surface-400"
            >
              <BuildingStorefrontIcon class="h-5 w-5" aria-hidden="true" />
            </div>
            <Select
              id="userbook-bookstore"
              ref="bookstoreSelect"
              v-model="selectedBookstore"
              :options="bookstores"
              option-label="name"
              filter
              filter-placeholder="Szukaj księgarni"
              empty-filter-message="Nie ma takiej księgarni"
              reset-filter-on-hide
              :loading="loadingBookstore"
              :pt="ptSelectInField"
              class="min-w-0 flex-1"
              @change="emit('bookstoreChange')"
              @filter="bookstoreFilter = $event.value"
              @hide="bookstoreFilter = ''"
            >
              <template #footer>
                <button
                  type="button"
                  class="flex w-full items-center gap-2 border-t border-surface-200 px-4 py-3 text-left text-sm font-semibold text-primary hover:bg-surface-100 dark:border-surface-700 dark:hover:bg-surface-800"
                  @click="addBookstore"
                >
                  <i class="pi pi-plus text-xs" aria-hidden="true" />
                  <span class="min-w-0 truncate">
                    Dodaj księgarnię<template v-if="bookstoreFilter.trim()"> „{{ bookstoreFilter.trim() }}”</template>
                  </span>
                </button>
              </template>
            </Select>
          </div>
        </div>
        <small v-if="showErrorBookstore" :class="errorClass">Pole jest wymagane.</small>
      </div>
    </fieldset>

    <div class="h-px bg-surface-200 dark:bg-surface-700" />

    <!-- NOTATKI -->
    <div class="flex flex-col gap-1.5">
      <label class="font-bold text-surface-900 dark:text-surface-0" for="userbook-info">Notatki</label>
      <Textarea id="userbook-info" v-model="userbook.info" fluid rows="3" auto-resize :pt="ptTextareaField" />
    </div>
  </div>
</template>
