<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { MenuItem } from 'primevue/menuitem';
  import noCover from '@/assets/images/no_cover.png';
  import type { Book } from '@/features/library/catalog/types';
  import { ReadingStatus } from '@/features/library/shelf/types';
  import { isRealSeries } from '@/features/library/series/seriesSource';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import { BOOK_ROW_GRID } from '@/features/library/catalog/useBooksCatalog';

  /**
   * Wiersz „Spisu książek”. Okładka i tytuł otwierają kartę książki.
   * Komputer: kolumny (tytuł + autor, cykl, kategoria, akcje: półka / edycja / „⋮” z usunięciem).
   * Telefon (`compact`): cały wiersz otwiera kartę, po prawej „＋ na półkę” albo status na półce.
   */
  const props = defineProps<{
    book: Book;
    compact?: boolean;
  }>();
  const emit = defineEmits<{
    (e: 'add-to-shelf', book: Book): void;
    (e: 'edit', book: Book): void;
    (e: 'delete', book: Book): void;
  }>();

  const { openBookDetails } = useBookDetails();
  const openDetails = () => openBookDetails(props.book.id);

  const authors = computed(() => props.book.authors.map(a => `${a.firstName} ${a.lastName}`.trim()).join(', '));
  const seriesLabel = computed(() => {
    if (!isRealSeries(props.book.series)) return '';
    const title = props.book.series!.title;
    return props.book.bookInSeriesNo ? `${title} #${props.book.bookInSeriesNo}` : title;
  });
  const categories = computed(() => props.book.categories.map(c => c.name).join(', '));

  type ShelfBadge = { label: string; icon: string; class: string };
  const SHELF_BADGES: Partial<Record<ReadingStatus, ShelfBadge>> = {
    [ReadingStatus.READ_NOW]: {
      label: 'Czytam',
      icon: 'pi pi-book',
      class: 'border-primary text-primary-700 dark:text-primary-300',
    },
    [ReadingStatus.NOT_READ]: {
      label: 'W poczekalni',
      icon: 'pi pi-clock',
      class: 'border-surface-300 text-surface-700 dark:border-surface-600 dark:text-surface-200',
    },
    [ReadingStatus.READ]: {
      label: 'Przeczytana',
      icon: 'pi pi-check',
      class: 'border-green-600/40 text-green-700 dark:border-green-400/40 dark:text-green-400',
    },
  };
  const shelfBadge = computed(() => (props.book.shelfStatus ? (SHELF_BADGES[props.book.shelfStatus] ?? null) : null));

  const menu = ref();
  const menuItems: MenuItem[] = [
    { label: 'Usuń z katalogu', icon: 'pi pi-trash', command: () => emit('delete', props.book) },
  ];
</script>

<template>
  <!-- TELEFON -->
  <div
    v-if="compact"
    class="flex items-center gap-3 border-b border-surface-200 py-2.5 pl-4 pr-2 dark:border-surface-800"
  >
    <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" @click="openDetails">
      <img
        :src="book.cover || noCover"
        alt=""
        loading="lazy"
        class="h-18 w-12 shrink-0 rounded-md border border-surface-200 object-cover dark:border-surface-700"
      />
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="line-clamp-2 font-semibold leading-snug text-surface-900 dark:text-surface-0">
          {{ book.title }}
        </span>
        <span class="truncate text-sm text-surface-600 dark:text-surface-400">{{ authors }}</span>
        <span v-if="seriesLabel" class="truncate text-xs text-primary-700 dark:text-primary-300">
          {{ seriesLabel }}
        </span>
      </span>
    </button>
    <button
      v-if="shelfBadge"
      type="button"
      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
      :class="shelfBadge.class"
      :aria-label="`Na półce: ${shelfBadge.label}`"
      :title="shelfBadge.label"
      @click="openDetails"
    >
      <i :class="shelfBadge.icon" aria-hidden="true" />
    </button>
    <Button
      v-else
      icon="pi pi-plus"
      text
      rounded
      class="h-11 w-11 shrink-0"
      aria-label="Dodaj na półkę"
      @click="emit('add-to-shelf', book)"
    />
  </div>

  <!-- KOMPUTER -->
  <div
    v-else
    role="row"
    :class="BOOK_ROW_GRID"
    class="border-t border-surface-200 px-4 py-2.5 transition-colors hover:bg-surface-50 dark:border-surface-800 dark:hover:bg-surface-900"
  >
    <button type="button" class="self-start" :aria-label="`Karta książki: ${book.title}`" @click="openDetails">
      <img
        :src="book.cover || noCover"
        alt=""
        loading="lazy"
        class="h-16.5 w-11 rounded-md border border-surface-200 object-cover dark:border-surface-700"
      />
    </button>
    <div role="cell" class="flex min-w-0 flex-col gap-0.5">
      <button
        type="button"
        class="line-clamp-2 text-left font-semibold text-surface-900 hover:underline dark:text-surface-0"
        @click="openDetails"
      >
        {{ book.title }}
      </button>
      <span class="truncate text-sm text-surface-600 dark:text-surface-400">{{ authors }}</span>
    </div>
    <span role="cell" class="line-clamp-2 text-sm text-surface-700 dark:text-surface-300">
      {{ seriesLabel || '—' }}
    </span>
    <span role="cell" class="hidden min-w-0 lg:block">
      <span
        v-if="categories"
        class="inline-block max-w-full truncate rounded-full bg-surface-100 px-2.5 py-0.5 text-xs text-surface-700 dark:bg-surface-800 dark:text-surface-200"
      >
        {{ categories }}
      </span>
    </span>
    <div role="cell" class="flex items-center justify-end gap-1.5">
      <button
        v-if="shelfBadge"
        type="button"
        class="inline-flex h-9 w-36 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-semibold"
        :class="shelfBadge.class"
        :title="`Na półce: ${shelfBadge.label} - pokaż kartę książki`"
        @click="openDetails"
      >
        <i :class="shelfBadge.icon" class="text-xs" aria-hidden="true" />
        {{ shelfBadge.label }}
      </button>
      <Button
        v-else
        label="Na półkę"
        icon="pi pi-plus"
        outlined
        size="small"
        class="h-9 w-36"
        @click="emit('add-to-shelf', book)"
      />
      <Button
        icon="pi pi-pencil"
        outlined
        severity="secondary"
        class="h-9 w-9"
        aria-label="Edytuj w katalogu"
        title="Edytuj w katalogu"
        @click="emit('edit', book)"
      />
      <Button
        icon="pi pi-ellipsis-v"
        outlined
        severity="secondary"
        class="h-9 w-9"
        aria-label="Więcej akcji"
        aria-haspopup="true"
        @click="menu?.toggle($event)"
      />
      <Menu ref="menu" :model="menuItems" popup />
    </div>
  </div>
</template>
