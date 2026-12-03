<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { MenuItem } from 'primevue/menuitem';
  import type { Author } from '@/features/library/authors/types';
  import type { Book } from '@/features/library/catalog/types';
  import { useBooksByAuthorQuery } from '@/features/library/catalog/queries/useBooksQueries';
  import BookStatusGrid from '@/features/library/catalog/BookStatusGrid.vue';
  import LibraryAskDialog from '@/features/library/home/LibraryAskDialog.vue';
  import { isRealSeries } from '@/features/library/series/seriesSource';
  import { compareVolumeNo, volumeState } from '@/features/library/series/seriesVolumes';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Wybrany autor: nagłówek z liczbami, „Co jeszcze napisał?” (gotowe zdanie w „Zapytaj bibliotekę”,
   * bez automatycznej wysyłki), „⋮” edycja / usunięcie, książki pogrupowane wg cykli + pojedyncze.
   * Telefon: przyklejony nagłówek „←” (strona `/library/authors/:id` bez dolnej nawigacji).
   */
  const props = defineProps<{
    author: Author;
  }>();
  const emit = defineEmits<{
    (e: 'back'): void;
    (e: 'edit', author: Author): void;
    (e: 'delete', author: Author): void;
  }>();

  const authorId = computed(() => props.author.id);
  const { data: booksData, isLoading } = useBooksByAuthorQuery(authorId);
  const books = computed<Book[]>(() => booksData.value ?? []);

  const fullName = computed(() => `${props.author.firstName} ${props.author.lastName}`.trim());
  const initials = computed(() =>
    `${props.author.firstName?.charAt(0) ?? ''}${props.author.lastName?.charAt(0) ?? ''}`.toUpperCase()
  );

  interface Group {
    key: string;
    seriesId: number | null;
    title: string;
    books: Book[];
    read: number;
  }
  const collator = new Intl.Collator('pl', { sensitivity: 'base' });
  const groups = computed<Group[]>(() => {
    const bySeries = new Map<number, Group>();
    const single: Book[] = [];
    for (const book of books.value) {
      if (!isRealSeries(book.series)) {
        single.push(book);
        continue;
      }
      const series = book.series!;
      const group = bySeries.get(series.id) ?? {
        key: `s${series.id}`,
        seriesId: series.id,
        title: series.title,
        books: [],
        read: 0,
      };
      group.books.push(book);
      bySeries.set(series.id, group);
    }
    const result = [...bySeries.values()].sort((a, b) => collator.compare(a.title, b.title));
    result.forEach(group =>
      group.books.sort(
        (a, b) => compareVolumeNo(a.bookInSeriesNo, b.bookInSeriesNo) || collator.compare(a.title, b.title)
      )
    );
    if (single.length) {
      result.push({
        key: 'single',
        seriesId: null,
        title: result.length ? 'Pojedyncze książki' : 'Książki',
        books: single.sort((a, b) => collator.compare(a.title, b.title)),
        read: 0,
      });
    }
    result.forEach(group => (group.read = group.books.filter(book => volumeState(book) === 'read').length));
    return result;
  });

  const summary = computed(() => {
    const total = books.value.length;
    const read = books.value.filter(book => volumeState(book) === 'read').length;
    const reading = books.value.filter(book => volumeState(book) === 'reading').length;
    const seriesCount = groups.value.filter(group => group.seriesId).length;
    const parts = [`${total} ${UtilsService.pluralPl(total, 'książka', 'książki', 'książek')} w katalogu`];
    if (read) parts.push(`przeczytane ${read}`);
    if (reading) parts.push(`czytasz ${reading}`);
    if (seriesCount) parts.push(`${seriesCount} ${UtilsService.pluralPl(seriesCount, 'cykl', 'cykle', 'cykli')}`);
    return parts.join(' · ');
  });

  const askDialog = ref<InstanceType<typeof LibraryAskDialog> | null>(null);
  const askAboutAuthor = () => askDialog.value?.openWithDraft(`znajdź książki autora ${fullName.value}`);

  const moreMenu = ref();
  const moreMenuItems = computed<MenuItem[]>(() => [
    { label: 'Edytuj autora', icon: 'pi pi-pencil', command: () => emit('edit', props.author) },
    { separator: true },
    { label: 'Usuń autora', icon: 'pi pi-trash', command: () => emit('delete', props.author) },
  ]);
</script>

<template>
  <LibraryAskDialog ref="askDialog" />
  <Menu ref="moreMenu" :model="moreMenuItems" popup />

  <!-- TELEFON: nagłówek strony autora -->
  <header
    class="sticky top-0 z-10 flex h-14 items-center gap-0.5 border-b border-surface-200 bg-surface-0 pl-2 pr-1 md:hidden dark:border-surface-800 dark:bg-surface-900"
  >
    <Button
      icon="pi pi-arrow-left"
      text
      rounded
      severity="secondary"
      class="h-11 w-11"
      aria-label="Wstecz"
      @click="emit('back')"
    />
    <h1 class="min-w-0 flex-1 truncate text-[17px] font-semibold text-surface-900 dark:text-surface-0">
      {{ fullName }}
    </h1>
    <Button
      icon="pi pi-ellipsis-v"
      text
      rounded
      severity="secondary"
      class="h-11 w-11"
      aria-label="Więcej akcji"
      aria-haspopup="true"
      @click="moreMenu?.toggle($event)"
    />
  </header>

  <div class="flex flex-col gap-6 px-4 py-4 md:px-9 md:py-7">
    <div class="flex flex-wrap items-center gap-3 md:flex-nowrap md:gap-4">
      <span
        class="hidden h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xl font-bold text-primary-800 md:flex dark:bg-primary-950 dark:text-primary-200"
        aria-hidden="true"
      >
        {{ initials }}
      </span>
      <div class="flex min-w-0 flex-1 basis-full flex-col gap-1 md:basis-auto">
        <h2 class="hidden text-3xl font-bold text-surface-900 md:block dark:text-surface-0">{{ fullName }}</h2>
        <p class="text-sm text-surface-600 dark:text-surface-400">{{ summary }}</p>
      </div>
      <Button
        label="Co jeszcze napisał?"
        icon="pi pi-sparkles"
        outlined
        size="small"
        class="md:h-10"
        title="Zapytaj asystenta o książki autora spoza biblioteki"
        @click="askAboutAuthor"
      />
      <Button
        icon="pi pi-ellipsis-v"
        outlined
        severity="secondary"
        class="hidden md:inline-flex"
        aria-label="Więcej akcji"
        aria-haspopup="true"
        @click="moreMenu?.toggle($event)"
      />
    </div>

    <p v-if="isLoading" class="text-surface-600 dark:text-surface-400">Wczytywanie książek…</p>
    <p v-else-if="!books.length" class="text-surface-600 dark:text-surface-400">
      W katalogu nie ma książek tego autora.
    </p>

    <section v-for="group in groups" :key="group.key" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h3 class="text-[17px] font-bold text-surface-900 dark:text-surface-0">{{ group.title }}</h3>
        <span class="text-sm text-surface-600 dark:text-surface-400">
          {{ group.books.length }} · przeczytane {{ group.read }}
        </span>
        <router-link
          v-if="group.seriesId"
          :to="{ name: 'SeriesDetail', params: { id: group.seriesId } }"
          class="text-sm font-semibold text-primary hover:underline"
        >
          Strona cyklu →
        </router-link>
      </div>
      <BookStatusGrid :books="group.books" :show-volume="!!group.seriesId" />
    </section>
  </div>
</template>
