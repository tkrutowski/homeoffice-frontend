<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import moment from 'moment';
  import noCover from '@/assets/images/no_cover.png';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { useBookstoresQuery } from '@/features/library/bookstores/queries/useBookstoresQueries';
  import { useUserbooksByBookstoreQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { ReadingStatus, type UserBook } from '@/features/library/shelf/types';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import { TranslationService } from '@/service/TranslationService';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Książki z jednej księgarni (`/library/bookstores/:id`): moje pozycje stąd (`GET /userbook/bookstore/{id}`),
   * filtr Na półce (Poczekalnia + Czytam) / Przeczytane (wg roku zakończenia) / Wszystkie.
   * Okładka otwiera kartę książki. Telefon: nagłówek „←” bez dolnej nawigacji (meta `mobileFormPage`).
   */
  const props = defineProps<{
    id: string;
  }>();

  const router = useRouter();
  const { openBookDetails } = useBookDetails();

  const bookstoreId = computed(() => Number(props.id) || 0);
  const { data: bookstoresData } = useBookstoresQuery();
  const bookstore = computed(() => (bookstoresData.value ?? []).find(store => store.id === bookstoreId.value) ?? null);
  const { data: userbooksData, isLoading } = useUserbooksByBookstoreQuery(bookstoreId);
  const userbooks = computed<UserBook[]>(() => userbooksData.value ?? []);

  const isRead = (ub: UserBook) => ub.readingStatus === ReadingStatus.READ;
  const waiting = computed(() => userbooks.value.filter(ub => !isRead(ub)));
  const read = computed(() => userbooks.value.filter(isRead));

  type Filter = 'shelf' | 'read' | 'all';
  const filter = ref<Filter>('all');
  const filters = computed<{ value: Filter; label: string; count: number }[]>(() => [
    { value: 'shelf', label: 'Na półce', count: waiting.value.length },
    { value: 'read', label: 'Przeczytane', count: read.value.length },
    { value: 'all', label: 'Wszystkie', count: userbooks.value.length },
  ]);

  const collator = new Intl.Collator('pl', { sensitivity: 'base' });
  const titleOf = (ub: UserBook) => ub.book?.title ?? '';
  const time = (date: Date | null) => (date ? new Date(date).getTime() : 0);

  /** Grupy do pokazania: przeczytane wg roku zakończenia (najnowsze pierwsze), na półce jedną grupą. */
  const groups = computed<{ key: string; title: string | null; items: UserBook[] }[]>(() => {
    const result: { key: string; title: string | null; items: UserBook[] }[] = [];
    if (filter.value !== 'read' && waiting.value.length) {
      result.push({
        key: 'shelf',
        title: filter.value === 'all' ? 'Na półce' : null,
        items: [...waiting.value].sort((a, b) => collator.compare(titleOf(a), titleOf(b))),
      });
    }
    if (filter.value !== 'shelf') {
      const byYear = new Map<string, UserBook[]>();
      for (const ub of [...read.value].sort((a, b) => time(b.readTo) - time(a.readTo))) {
        const year = ub.readTo ? String(new Date(ub.readTo).getFullYear()) : 'Bez daty zakończenia';
        byYear.set(year, [...(byYear.get(year) ?? []), ub]);
      }
      byYear.forEach((items, year) => result.push({ key: `y${year}`, title: year, items }));
    }
    return result;
  });

  const authors = (ub: UserBook) => (ub.book?.authors ?? []).map(a => `${a.firstName} ${a.lastName}`.trim()).join(', ');
  const detailLine = (ub: UserBook) => {
    const edition = TranslationService.translateEnum('EditionType', ub.editionType).toLowerCase();
    if (isRead(ub)) return ub.readTo ? `${edition} · ${moment(ub.readTo).format('DD.MM.YYYY')}` : edition;
    return `${edition} · ${TranslationService.translateEnum('ReadingStatus', ub.readingStatus).toLowerCase()}`;
  };

  const hostOf = (url: string) => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  };
  const summary = computed(() => {
    const parts = [
      `${read.value.length} ${UtilsService.pluralPl(read.value.length, 'przeczytana', 'przeczytane', 'przeczytanych')}`,
    ];
    if (waiting.value.length) parts.push(`na półce ${waiting.value.length}`);
    return parts.join(' · ');
  });

  function back() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Bookstores' });
  }

  const chipClass = (active: boolean) =>
    active
      ? 'border-surface-400 bg-surface-200 text-surface-900 dark:border-surface-500 dark:bg-surface-700 dark:text-surface-0'
      : 'border-surface-300 text-surface-600 hover:border-surface-400 dark:border-surface-700 dark:text-surface-400';
</script>

<template>
  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
      <!-- Telefon: nagłówek strony księgarni -->
      <header
        class="flex h-14 items-center gap-1 border-b border-surface-200 bg-surface-0 px-2 md:hidden dark:border-surface-800 dark:bg-surface-900"
      >
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11"
          aria-label="Wstecz"
          @click="back"
        />
        <h1 class="min-w-0 flex-1 truncate text-[17px] font-semibold text-surface-900 dark:text-surface-0">
          {{ bookstore?.name ?? 'Księgarnia' }}
        </h1>
      </header>
    </template>

    <div class="mx-auto flex w-full max-w-280 flex-col gap-5 px-4 py-4 md:px-8 md:py-7">
      <div class="flex flex-col gap-1">
        <router-link
          :to="{ name: 'Bookstores' }"
          class="hidden self-start text-sm font-semibold text-primary hover:underline md:inline"
        >
          <i class="pi pi-arrow-left mr-1 text-xs" aria-hidden="true" />Księgarnie
        </router-link>
        <h2 class="hidden text-[1.75rem] font-bold leading-tight text-surface-900 md:block dark:text-surface-0">
          {{ bookstore?.name ?? 'Księgarnia' }}
        </h2>
        <p class="flex flex-wrap items-center gap-x-2 text-sm text-surface-600 dark:text-surface-400">
          <a
            v-if="bookstore?.url"
            :href="bookstore.url"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary hover:underline"
          >
            {{ hostOf(bookstore.url) }} <i class="pi pi-external-link text-[10px]" aria-hidden="true" />
          </a>
          <span v-if="bookstore?.url" aria-hidden="true">·</span>
          <span>{{ summary }}</span>
        </p>
      </div>

      <div
        class="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0"
        role="group"
        aria-label="Filtr"
      >
        <button
          v-for="option in filters"
          :key="option.value"
          type="button"
          class="h-9 shrink-0 rounded-full border px-3 text-sm transition-colors"
          :class="chipClass(filter === option.value)"
          :aria-pressed="filter === option.value"
          @click="filter = option.value"
        >
          {{ option.label }} <span class="opacity-70">{{ option.count }}</span>
        </button>
      </div>

      <p v-if="isLoading" class="text-surface-600 dark:text-surface-400">Wczytywanie…</p>
      <p v-else-if="!groups.length" class="py-6 text-center text-surface-600 dark:text-surface-400">
        {{ userbooks.length ? 'Nic w tym filtrze.' : 'Nie masz jeszcze książek z tej księgarni.' }}
      </p>

      <section v-for="group in groups" :key="group.key" class="flex flex-col gap-3">
        <h3 v-if="group.title" class="flex items-baseline gap-2 font-bold text-surface-900 dark:text-surface-0">
          {{ group.title }}
          <span class="text-sm font-medium text-surface-500 dark:text-surface-400">{{ group.items.length }}</span>
        </h3>
        <ul
          class="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 md:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] md:gap-x-4"
        >
          <li v-for="ub in group.items" :key="ub.id">
            <button
              type="button"
              class="flex w-full flex-col gap-1 text-left"
              :aria-label="`Karta książki: ${titleOf(ub)}`"
              @click="ub.book && openBookDetails(ub.book.id)"
            >
              <img
                :src="ub.book?.cover || noCover"
                alt=""
                loading="lazy"
                class="aspect-[2/3] w-full rounded-lg border border-surface-200 object-cover dark:border-surface-700"
              />
              <span class="line-clamp-2 text-sm font-semibold leading-snug text-surface-900 dark:text-surface-0">
                {{ titleOf(ub) }}
              </span>
              <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{ authors(ub) }}</span>
              <span class="text-xs text-surface-500 dark:text-surface-400">{{ detailLine(ub) }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </MainPageShell>
</template>
