<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { MenuItem } from 'primevue/menuitem';
  import noCover from '@/assets/images/no_cover.png';
  import { OwnershipStatus, type UserBook } from '@/features/library/shelf/types';
  import { TranslationService } from '@/service/TranslationService';
  import { isRealSeries } from '@/features/library/series/seriesSource';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';

  /** Pozycja w Poczekalni: okładka, tytuł, autor, cykl, wydanie / własność, „Zacznij czytać” i menu „⋮”. */
  const props = defineProps<{
    userbook: UserBook;
    /** Trwa zapis „Zacznij czytać”. */
    busy?: boolean;
  }>();
  const emit = defineEmits<{
    (e: 'start', userbook: UserBook): void;
    (e: 'edit', userbook: UserBook): void;
    (e: 'delete', userbook: UserBook): void;
  }>();

  const book = computed(() => props.userbook.book);
  const authors = computed(() => (book.value?.authors ?? []).map(a => `${a.firstName} ${a.lastName}`).join(', '));
  const seriesLabel = computed(() => {
    const series = book.value?.series;
    if (!isRealSeries(series)) return null;
    return book.value?.bookInSeriesNo ? `${series.title} #${book.value.bookInSeriesNo}` : series.title;
  });
  const wanted = computed(() => props.userbook.ownershipStatus === OwnershipStatus.WANT);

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
    class="flex gap-3.5 rounded-2xl border border-surface-200 bg-surface-0 p-3 dark:border-surface-700 dark:bg-surface-900"
  >
    <button
      type="button"
      class="shrink-0 self-start"
      :aria-label="`Karta książki: ${book?.title}`"
      @click="openDetails"
    >
      <img
        :src="book?.cover || noCover"
        alt=""
        class="h-24 w-16 rounded-md border border-surface-200 object-cover dark:border-surface-700"
      />
    </button>
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <div class="flex items-start gap-1">
        <h3 class="line-clamp-2 min-w-0 flex-1 font-semibold leading-snug text-surface-900 dark:text-surface-0">
          <button type="button" class="text-left hover:underline" @click="openDetails">{{ book?.title }}</button>
        </h3>
        <Button
          icon="pi pi-ellipsis-v"
          text
          rounded
          severity="secondary"
          class="-mr-1.5 -mt-1.5 h-9 w-9 shrink-0"
          aria-label="Więcej akcji"
          aria-haspopup="true"
          @click="menu?.toggle($event)"
        />
      </div>
      <p class="truncate text-sm text-surface-600 dark:text-surface-400">
        {{ authors
        }}<template v-if="seriesLabel">
          · <span class="text-primary-700 dark:text-primary-300">{{ seriesLabel }}</span></template
        >
      </p>
      <div class="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
        <span
          class="rounded-full bg-surface-100 px-2 py-0.5 text-xs text-surface-700 dark:bg-surface-800 dark:text-surface-200"
        >
          {{ TranslationService.translateEnum('EditionType', userbook.editionType).toLowerCase() }}
        </span>
        <span
          class="rounded-full px-2 py-0.5 text-xs"
          :class="
            wanted
              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
              : 'bg-surface-100 text-surface-700 dark:bg-surface-800 dark:text-surface-200'
          "
        >
          {{ TranslationService.translateEnum('OwnershipStatus', userbook.ownershipStatus) }}
        </span>
        <Button
          label="Zacznij czytać"
          icon="pi pi-play"
          outlined
          size="small"
          class="ml-auto"
          :loading="busy"
          @click="emit('start', userbook)"
        />
      </div>
    </div>
    <Menu ref="menu" :model="menuItems" popup />
  </article>
</template>
