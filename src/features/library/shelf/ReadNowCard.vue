<script setup lang="ts">
  import { computed, ref } from 'vue';
  import moment from 'moment';
  import type { MenuItem } from 'primevue/menuitem';
  import type { Author, UserBook } from '@/features/library/shelf/types';
  import { TranslationService } from '@/service/TranslationService';
  import { hasSupportedSeriesSource, isRealSeries } from '@/features/library/series/seriesSource';
  import noCover from '@/assets/images/no_cover.png';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';

  /**
   * Pozioma karta książki „Czytam teraz” z szybkimi akcjami (telefon): „Przeczytana”, „Co dalej?” (asystent AI,
   * tylko cykle z obsługiwanym źródłem) i menu „⋯” (edycja, usunięcie z półki). Logikę akcji trzyma `ReadNowActions`.
   */
  const props = defineProps<{
    userbook: UserBook;
    /** Trwa zapis „Przeczytana” dla tej książki. */
    busy?: boolean;
    /** W siatce (półka „Czytam”) - pełna szerokość komórki zamiast stałej szerokości do przewijanego rzędu. */
    fluid?: boolean;
  }>();
  const emit = defineEmits<{
    (e: 'markAsRead', userbook: UserBook): void;
    (e: 'nextInSeries', userbook: UserBook): void;
    (e: 'edit', userbook: UserBook): void;
    (e: 'delete', userbook: UserBook): void;
  }>();

  const book = computed(() => props.userbook.book);
  const cover = computed(() => (book.value?.cover ? book.value.cover : noCover));
  const authors = computed(() =>
    (book.value?.authors ?? []).map((a: Author) => `${a.firstName} ${a.lastName}`).join(', ')
  );
  const seriesLabel = computed(() => {
    const series = book.value?.series;
    if (!isRealSeries(series)) return null;
    return book.value?.bookInSeriesNo ? `${series.title} #${book.value.bookInSeriesNo}` : series.title;
  });
  const canAskNextInSeries = computed(() => hasSupportedSeriesSource(book.value?.series));
  const readInfo = computed(() => {
    const parts: string[] = [];
    if (props.userbook.readFrom) parts.push(`od ${moment(props.userbook.readFrom).format('DD.MM.YYYY')}`);
    if (props.userbook.editionType) {
      parts.push(TranslationService.translateEnum('EditionType', props.userbook.editionType).toLowerCase());
    }
    return parts.join(' · ');
  });

  const { openBookDetails } = useBookDetails();
  const openDetails = () => {
    if (book.value) openBookDetails(book.value.id);
  };

  const menu = ref();
  const menuItems: MenuItem[] = [
    { label: 'Edytuj', icon: 'pi pi-pencil', command: () => emit('edit', props.userbook) },
    { label: 'Usuń z półki', icon: 'pi pi-trash', command: () => emit('delete', props.userbook) },
  ];
</script>

<template>
  <article
    :class="fluid ? 'w-full' : 'w-78 shrink-0 snap-start'"
    class="flex flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-3 dark:border-surface-700 dark:bg-surface-900"
  >
    <div class="flex gap-3">
      <button type="button" class="shrink-0" :aria-label="`Karta książki: ${book?.title}`" @click="openDetails">
        <img
          :src="cover"
          alt=""
          class="h-34.5 w-23 rounded-lg border border-surface-200 object-cover dark:border-surface-700"
        />
      </button>
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <div class="flex items-start gap-1">
          <h3
            class="line-clamp-2 min-w-0 flex-1 text-base font-semibold leading-snug text-surface-900 dark:text-surface-0"
          >
            <button type="button" class="text-left hover:underline" @click="openDetails">{{ book?.title }}</button>
          </h3>
          <Button
            icon="pi pi-ellipsis-v"
            text
            rounded
            severity="secondary"
            class="-mr-2 -mt-2 h-10 w-10 shrink-0"
            aria-label="Więcej akcji"
            aria-haspopup="true"
            @click="menu?.toggle($event)"
          />
        </div>
        <p class="truncate text-sm text-surface-600 dark:text-surface-400">{{ authors }}</p>
        <span
          v-if="seriesLabel"
          class="max-w-full self-start truncate rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary-700 dark:text-primary-300"
        >
          {{ seriesLabel }}
        </span>
        <p class="mt-auto text-xs text-surface-600 dark:text-surface-400">{{ readInfo }}</p>
      </div>
    </div>

    <div class="grid gap-2" :class="canAskNextInSeries ? 'grid-cols-2' : 'grid-cols-1'">
      <Button
        label="Przeczytana"
        icon="pi pi-check"
        size="small"
        class="h-11 px-2"
        :loading="busy"
        @click="emit('markAsRead', userbook)"
      />
      <Button
        v-if="canAskNextInSeries"
        label="Co dalej?"
        icon="pi pi-sparkles"
        outlined
        size="small"
        class="h-11 px-2"
        title="Co dalej w cyklu? (asystent AI)"
        @click="emit('nextInSeries', userbook)"
      />
    </div>
    <Menu ref="menu" :model="menuItems" popup />
  </article>
</template>
