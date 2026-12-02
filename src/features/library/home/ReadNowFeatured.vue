<script setup lang="ts">
  import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
  import moment from 'moment';
  import noCover from '@/assets/images/no_cover.png';
  import type { UserBook } from '@/features/library/shelf/types';
  import { TranslationService } from '@/service/TranslationService';
  import { hasSupportedSeriesSource, isRealSeries } from '@/features/library/series/seriesSource';
  import SeriesCarouselInfoDialog from '@/features/library/series/SeriesCarouselInfoDialog.vue';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';

  /**
   * Tablica (od md): jedna czytana książka na pierwszym planie + miniatury pozostałych do przełączania.
   * Wybór to tylko stan lokalny. Akcje idą do `ReadNowActions` rodzica przez zdarzenia.
   */
  const props = defineProps<{
    userbooks: UserBook[];
    loading: boolean;
    /** Id pozycji, dla której trwa zapis „Przeczytana”. */
    markingId: number | null;
  }>();
  const emit = defineEmits<{
    (e: 'markAsRead', userbook: UserBook): void;
    (e: 'nextInSeries', userbook: UserBook): void;
    (e: 'edit', userbook: UserBook): void;
  }>();

  const { openBookDetails } = useBookDetails();

  const selectedId = ref<number | null>(null);
  const selected = computed<UserBook | null>(
    () => props.userbooks.find(ub => ub.id === selectedId.value) ?? props.userbooks[0] ?? null
  );
  const selectedIndex = computed(() => (selected.value ? props.userbooks.indexOf(selected.value) + 1 : 0));
  // Po „Przeczytana” książka znika z listy - wracamy do pierwszej.
  watch(
    () => props.userbooks,
    list => {
      if (!list.some(ub => ub.id === selectedId.value)) selectedId.value = null;
    }
  );

  const book = computed(() => selected.value?.book ?? null);
  const cover = computed(() => (book.value?.cover ? book.value.cover : noCover));
  const authors = computed(() => (book.value?.authors ?? []).map(a => `${a.firstName} ${a.lastName}`).join(', '));
  const series = computed(() => (isRealSeries(book.value?.series) ? book.value!.series : null));
  const canAskNextInSeries = computed(() => hasSupportedSeriesSource(series.value));
  const since = computed(() =>
    selected.value?.readFrom ? `od ${moment(selected.value.readFrom).format('DD.MM.YYYY')}` : null
  );
  const edition = computed(() =>
    selected.value ? TranslationService.translateEnum('EditionType', selected.value.editionType).toLowerCase() : ''
  );

  const showSeriesDialog = ref(false);
  const openDetails = () => {
    if (book.value) openBookDetails(book.value.id);
  };

  // Opis ucięty (brak miejsca) - dopiero wtedy zanik u dołu i „Pokaż całość” (karta książki).
  const descriptionRef = ref<HTMLElement | null>(null);
  const descriptionClamped = ref(false);
  function checkDescription() {
    const el = descriptionRef.value;
    descriptionClamped.value = !!el && el.scrollHeight > el.clientHeight + 1;
  }
  let resizeObserver: ResizeObserver | null = null;
  watch(descriptionRef, (el, previous) => {
    if (previous) resizeObserver?.unobserve(previous);
    if (el) resizeObserver?.observe(el);
    checkDescription();
  });
  watch(book, () => void nextTick(checkDescription));
  onMounted(() => {
    resizeObserver = new ResizeObserver(checkDescription);
    if (descriptionRef.value) resizeObserver.observe(descriptionRef.value);
  });
  onBeforeUnmount(() => resizeObserver?.disconnect());
</script>

<template>
  <section
    aria-label="Teraz czytam"
    class="flex flex-col gap-5 overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 p-6 lg:h-full dark:border-surface-700 dark:bg-surface-900"
  >
    <SeriesCarouselInfoDialog v-if="series" v-model:visible="showSeriesDialog" :series="series" />

    <div v-if="loading && !selected" class="flex items-center gap-3 text-surface-600 dark:text-surface-400">
      <i class="pi pi-spin pi-spinner" aria-hidden="true" /> Wczytywanie…
    </div>

    <div v-else-if="!selected" class="flex flex-col items-start gap-3 py-6">
      <h2 class="text-xl font-bold text-surface-900 dark:text-surface-0">Nic teraz nie czytasz</h2>
      <p class="text-surface-600 dark:text-surface-400">Wybierz coś z poczekalni albo zapytaj bibliotekę.</p>
      <router-link :to="{ name: 'UserBooksToRead' }" class="font-semibold text-primary">Poczekalnia →</router-link>
    </div>

    <template v-else>
      <div class="flex gap-7 lg:min-h-0 lg:shrink">
        <button type="button" class="shrink-0" :aria-label="`Karta książki: ${book?.title}`" @click="openDetails">
          <img
            :src="cover"
            alt=""
            class="h-62 w-41 rounded-xl border border-surface-200 object-cover shadow-md lg:h-82.5 lg:w-55 dark:border-surface-700"
          />
        </button>
        <!--
          Tablet: kolumna tekstu ma wysokość okładki (opis ucięty). Od lg: co najmniej wysokość okładki, a opis rośnie
          do pełnej długości, dopóki strona mieści się w oknie (wysokość wiersza liczy LibraryHomeView) - potem ucięty.
          Tytuł max 2 linie, etykiety w jednym wierszu, przyciski w jednym rzędzie.
        -->
        <div class="flex h-62 min-w-0 flex-1 flex-col gap-2.5 overflow-hidden lg:h-auto lg:min-h-82.5">
          <span class="shrink-0 text-xs font-semibold uppercase tracking-widest text-surface-600 dark:text-surface-400">
            Teraz czytam · {{ selectedIndex }} z {{ userbooks.length }}
          </span>
          <h2
            class="line-clamp-2 shrink-0 text-2xl font-bold leading-tight text-surface-900 lg:text-[2rem] dark:text-surface-0"
          >
            <button type="button" class="text-left hover:underline" :title="book?.title" @click="openDetails">
              {{ book?.title }}
            </button>
          </h2>
          <p class="shrink-0 truncate text-lg text-surface-700 dark:text-surface-200">{{ authors }}</p>
          <div class="flex min-w-0 shrink-0 gap-2">
            <button
              v-if="series"
              type="button"
              class="flex min-w-0 items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-sm font-semibold text-primary-700 hover:bg-primary/25 dark:text-primary-300"
              :title="`Tomy cyklu ${series.title}`"
              @click="showSeriesDialog = true"
            >
              <span class="truncate">
                {{ series.title }}<template v-if="book?.bookInSeriesNo"> #{{ book.bookInSeriesNo }}</template>
              </span>
              <i class="pi pi-angle-right shrink-0 text-xs" aria-hidden="true" />
            </button>
            <span
              class="shrink-0 rounded-full bg-surface-100 px-2.5 py-1 text-sm text-surface-700 dark:bg-surface-800 dark:text-surface-200"
            >
              {{ edition }}
            </span>
            <span
              v-if="since"
              class="shrink-0 rounded-full bg-surface-100 px-2.5 py-1 text-sm text-surface-700 dark:bg-surface-800 dark:text-surface-200"
            >
              {{ since }}
            </span>
          </div>
          <p
            v-if="book?.description"
            ref="descriptionRef"
            class="mt-1 min-h-0 max-w-2xl shrink overflow-hidden whitespace-pre-line text-[15px] leading-relaxed text-surface-600 dark:text-surface-400"
            :class="{ '[mask-image:linear-gradient(to_bottom,black_70%,transparent)]': descriptionClamped }"
          >
            {{ book.description }}
          </p>
          <button
            v-if="descriptionClamped"
            type="button"
            class="shrink-0 self-start text-sm font-semibold text-primary hover:underline"
            @click="openDetails"
          >
            Pokaż całość →
          </button>
          <div class="mt-auto flex shrink-0 gap-2.5 pt-1">
            <Button
              label="Przeczytana"
              icon="pi pi-check"
              :loading="markingId === selected.id"
              @click="emit('markAsRead', selected)"
            />
            <Button
              v-if="canAskNextInSeries"
              label="Co dalej w cyklu?"
              icon="pi pi-sparkles"
              outlined
              @click="emit('nextInSeries', selected)"
            />
            <Button
              icon="pi pi-pencil"
              outlined
              severity="secondary"
              aria-label="Edytuj pozycję na półce"
              title="Edytuj"
              @click="emit('edit', selected)"
            />
          </div>
        </div>
      </div>

      <div
        v-if="userbooks.length > 1"
        class="grid gap-3 border-t border-surface-200 pt-5 dark:border-surface-700"
        :style="{ gridTemplateColumns: `repeat(${Math.min(userbooks.length, 4)}, minmax(0, 1fr))` }"
        role="group"
        aria-label="Pozostałe czytane książki"
      >
        <button
          v-for="ub in userbooks"
          :key="ub.id"
          type="button"
          class="flex min-w-0 items-center gap-2.5 rounded-xl border bg-surface-50 p-1.5 pr-3 text-left transition-colors dark:bg-surface-950"
          :class="
            ub.id === selected.id
              ? 'border-primary ring-1 ring-primary'
              : 'border-surface-200 hover:border-surface-400 dark:border-surface-700 dark:hover:border-surface-500'
          "
          :aria-pressed="ub.id === selected.id"
          @click="selectedId = ub.id"
        >
          <img :src="ub.book?.cover || noCover" alt="" class="h-13.5 w-9 shrink-0 rounded object-cover" />
          <span class="flex min-w-0 flex-col">
            <span class="truncate text-sm font-semibold text-surface-900 dark:text-surface-0">{{
              ub.book?.title
            }}</span>
            <span class="text-xs text-surface-600 dark:text-surface-400">
              {{ TranslationService.translateEnum('EditionType', ub.editionType).toLowerCase() }}
            </span>
          </span>
        </button>
      </div>
    </template>
  </section>
</template>
