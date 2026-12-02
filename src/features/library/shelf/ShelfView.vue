<script setup lang="ts">
  import { computed, onBeforeUnmount, ref, watch } from 'vue';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ReadNowActions from '@/features/library/shelf/ReadNowActions.vue';
  import ReadNowCard from '@/features/library/shelf/ReadNowCard.vue';
  import ShelfToReadTab from '@/features/library/shelf/ShelfToReadTab.vue';
  import ShelfReadTab from '@/features/library/shelf/ShelfReadTab.vue';
  import noCover from '@/assets/images/no_cover.png';
  import { ReadingStatus, type UserBook } from '@/features/library/shelf/types';
  import {
    useUserbooksByStatusAndYearQuery,
    useUserbooksByStatusQuery,
    useUserbooksSearchQuery,
  } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { TranslationService } from '@/service/TranslationService';
  import { UtilsService } from '@/service/UtilsService';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';

  /**
   * „Moja półka” - jedna strona z zakładkami Czytam / Poczekalnia / Przeczytane. Zakładki to linki do dotychczasowych
   * tras (`UserBooksReadNow` / `UserBooksToRead` / `UserBooksRead`, prop `tab` z routera), więc „wstecz” i zakładki
   * przeglądarki działają. Wyszukiwanie (min. 3 znaki) przeszukuje całą półkę i zastępuje treść zakładki.
   */
  export type ShelfTab = 'read_now' | 'to_read' | 'read';
  defineProps<{ tab: ShelfTab }>();

  UtilsService.getTypesForLibrary();

  const { data: readNowData, isLoading: loadingReadNow } = useUserbooksByStatusQuery(ReadingStatus.READ_NOW);
  const { data: toReadData, isLoading: loadingToRead } = useUserbooksByStatusQuery(ReadingStatus.NOT_READ);
  // Licznik „Przeczytane” = bieżący rok (ten sam klucz co tablica i zakładka przy domyślnym roku).
  const { data: readThisYearData } = useUserbooksByStatusAndYearQuery(ReadingStatus.READ, new Date().getFullYear());

  const readNow = computed<UserBook[]>(() => readNowData.value ?? []);
  const toRead = computed<UserBook[]>(() => toReadData.value ?? []);

  const tabs = computed(() => [
    { tab: 'read_now' as const, label: 'Czytam', count: readNow.value.length, to: { name: 'UserBooksReadNow' } },
    { tab: 'to_read' as const, label: 'Poczekalnia', count: toRead.value.length, to: { name: 'UserBooksToRead' } },
    {
      tab: 'read' as const,
      label: 'Przeczytane',
      count: readThisYearData.value?.length ?? 0,
      to: { name: 'UserBooksRead' },
    },
  ]);

  //
  // WYSZUKIWANIE NA CAŁEJ PÓŁCE
  //
  const searchText = ref('');
  const debouncedSearch = ref('');
  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  watch(searchText, value => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => (debouncedSearch.value = value.trim()), 300);
  });
  onBeforeUnmount(() => {
    if (searchTimer) clearTimeout(searchTimer);
  });
  const searchActive = computed(() => debouncedSearch.value.length >= 3);
  const { data: searchData, isFetching: searching } = useUserbooksSearchQuery(debouncedSearch, searchActive);
  const searchResults = computed<UserBook[]>(() => searchData.value ?? []);

  const { openBookDetails } = useBookDetails();
  const authorsOf = (ub: UserBook) => (ub.book?.authors ?? []).map(a => `${a.firstName} ${a.lastName}`).join(', ');
  function statusClass(status: ReadingStatus): string {
    if (status === ReadingStatus.READ_NOW) return 'bg-primary text-primary-contrast';
    if (status === ReadingStatus.READ) return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300';
    return 'bg-surface-200 text-surface-800 dark:bg-surface-700 dark:text-surface-100';
  }

  const actions = ref<InstanceType<typeof ReadNowActions> | null>(null);

  const tabClass = (active: boolean) =>
    active
      ? 'border-b-primary text-primary font-semibold'
      : 'border-b-transparent text-surface-700 font-medium hover:text-surface-900 dark:text-surface-300 dark:hover:text-surface-0';
</script>

<template>
  <ReadNowActions ref="actions" />

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <div class="mx-auto flex w-full max-w-330 flex-col gap-4 pb-8 md:gap-5 md:px-8 md:pt-7">
      <div class="hidden items-center gap-4 md:flex">
        <h1 class="flex-1 text-[1.75rem] font-bold text-surface-900 dark:text-surface-0">Moja półka</h1>
      </div>

      <!-- Zakładki: na telefonie przyklejone pod paskiem modułu, na pełną szerokość. -->
      <div
        class="flex flex-col-reverse gap-3 border-b border-surface-200 bg-surface-0 md:flex-row md:items-end md:bg-transparent dark:border-surface-700 dark:bg-surface-900 md:dark:bg-transparent"
      >
        <nav role="tablist" aria-label="Moja półka" class="grid grid-cols-3 md:flex md:gap-1">
          <router-link
            v-for="item in tabs"
            :key="item.tab"
            :to="item.to"
            role="tab"
            :aria-selected="tab === item.tab && !searchActive"
            class="flex h-12 items-center justify-center gap-2 border-y-[3px] border-t-transparent px-2 text-sm whitespace-nowrap transition-colors md:px-4 md:text-[15px]"
            :class="tabClass(tab === item.tab && !searchActive)"
          >
            {{ item.label }}
            <span
              class="rounded-full px-1.5 text-xs md:px-2"
              :class="
                tab === item.tab && !searchActive
                  ? 'bg-primary text-primary-contrast'
                  : 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400'
              "
              >{{ item.count }}</span
            >
          </router-link>
        </nav>
        <IconField class="mx-4 mt-3 md:mx-0 md:mb-2 md:ml-auto md:mt-0 md:w-86">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="searchText"
            type="search"
            placeholder="Szukaj na całej półce: tytuł, autor…"
            aria-label="Szukaj na całej półce"
            class="w-full"
          />
        </IconField>
      </div>

      <div class="px-4 md:px-0">
        <!-- WYNIKI WYSZUKIWANIA -->
        <section v-if="searchActive" aria-live="polite" class="flex flex-col gap-3">
          <p class="text-sm text-surface-600 dark:text-surface-400">
            <template v-if="searching">Szukam…</template>
            <template v-else>Znaleziono {{ searchResults.length }} na całej półce</template>
          </p>
          <div class="grid grid-cols-1 gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(22rem,1fr))]">
            <button
              v-for="ub in searchResults"
              :key="ub.id"
              type="button"
              class="flex items-center gap-3 rounded-xl border border-surface-200 bg-surface-0 p-2.5 text-left hover:border-surface-400 dark:border-surface-700 dark:bg-surface-900 dark:hover:border-surface-500"
              @click="ub.book && openBookDetails(ub.book.id)"
            >
              <img :src="ub.book?.cover || noCover" alt="" class="h-16 w-11 shrink-0 rounded object-cover" />
              <span class="flex min-w-0 flex-1 flex-col gap-1">
                <span class="truncate font-semibold text-surface-900 dark:text-surface-0">{{ ub.book?.title }}</span>
                <span class="truncate text-sm text-surface-600 dark:text-surface-400">{{ authorsOf(ub) }}</span>
              </span>
              <span
                class="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold"
                :class="statusClass(ub.readingStatus)"
              >
                {{ TranslationService.translateEnum('ReadingStatus', ub.readingStatus) }}
              </span>
            </button>
          </div>
        </section>

        <!-- CZYTAM -->
        <template v-else-if="tab === 'read_now'">
          <p v-if="loadingReadNow" class="text-surface-600 dark:text-surface-400">Wczytywanie…</p>
          <p v-else-if="readNow.length === 0" class="py-8 text-center text-surface-600 dark:text-surface-400">
            Nic teraz nie czytasz. Wybierz coś z poczekalni.
          </p>
          <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-[repeat(auto-fill,minmax(21rem,1fr))]">
            <ReadNowCard
              v-for="ub in readNow"
              :key="ub.id"
              :userbook="ub"
              fluid
              :busy="actions?.markingId === ub.id"
              @mark-as-read="actions?.markAsRead($event)"
              @next-in-series="actions?.askNextInSeries($event)"
              @edit="actions?.edit($event)"
              @delete="actions?.confirmDelete($event)"
            />
          </div>
        </template>

        <!-- POCZEKALNIA -->
        <ShelfToReadTab
          v-else-if="tab === 'to_read'"
          :userbooks="toRead"
          :loading="loadingToRead"
          :starting-id="actions?.startingId ?? null"
          @start="actions?.startReading($event)"
          @edit="actions?.edit($event)"
          @delete="actions?.confirmDelete($event)"
        />

        <!-- PRZECZYTANE -->
        <ShelfReadTab v-else />
      </div>
    </div>
  </MainPageShell>
</template>
