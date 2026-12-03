<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { MenuItem } from 'primevue/menuitem';
  import type { Author } from '@/features/library/authors/types';

  /**
   * Lista autorów (cała, filtrowana w przeglądarce): wyszukiwanie, filtry Wszyscy / Czytani / Bez książek,
   * sortowanie A–Z albo wg liczby książek, nagłówki z literą przy A–Z. Wiersz to link do `/library/authors/:id`.
   */
  const props = defineProps<{
    authors: Author[];
    loading: boolean;
    selectedId: number | null;
  }>();
  const emit = defineEmits<{
    (e: 'add'): void;
  }>();

  type Filter = 'all' | 'read' | 'empty';
  type Sort = 'name' | 'books';
  const filter = ref<Filter>('all');
  const sort = ref<Sort>('name');
  const search = ref('');

  const counts = computed(() => ({
    all: props.authors.length,
    read: props.authors.filter(a => (a.readCount ?? 0) > 0 || (a.readNowCount ?? 0) > 0).length,
    empty: props.authors.filter(a => !a.bookCount).length,
  }));
  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'Wszyscy' },
    { value: 'read', label: 'Czytani' },
    { value: 'empty', label: 'Bez książek' },
  ];
  const sortOptions: { value: Sort; label: string; short: string }[] = [
    { value: 'name', label: 'Alfabetycznie (A–Z)', short: 'A–Z' },
    { value: 'books', label: 'Najwięcej książek', short: 'Liczba' },
  ];
  const sortLabel = computed(() => sortOptions.find(option => option.value === sort.value)!.short);
  const sortMenu = ref();
  const sortMenuItems = computed<MenuItem[]>(() =>
    sortOptions.map(option => ({
      label: option.label,
      icon: sort.value === option.value ? 'pi pi-check' : 'pi pi-fw',
      command: () => (sort.value = option.value),
    }))
  );

  const collator = new Intl.Collator('pl', { sensitivity: 'base' });
  const fullName = (a: Author) => `${a.firstName} ${a.lastName}`.trim();
  const letterOf = (a: Author) => (a.lastName || a.firstName || '?').trim().charAt(0).toLocaleUpperCase('pl');

  const visible = computed(() => {
    const term = search.value.trim().toLowerCase();
    const list = props.authors
      .filter(a => filter.value !== 'read' || (a.readCount ?? 0) > 0 || (a.readNowCount ?? 0) > 0)
      .filter(a => filter.value !== 'empty' || !a.bookCount)
      .filter(
        a =>
          !term ||
          fullName(a).toLowerCase().includes(term) ||
          `${a.lastName} ${a.firstName}`.toLowerCase().includes(term)
      );
    const byName = (a: Author, b: Author) =>
      collator.compare(a.lastName, b.lastName) || collator.compare(a.firstName, b.firstName);
    return sort.value === 'books'
      ? [...list].sort((a, b) => (b.bookCount ?? 0) - (a.bookCount ?? 0) || byName(a, b))
      : [...list].sort(byName);
  });

  /** Litera nad pierwszym autorem z nowym inicjałem nazwiska (tylko przy A–Z). */
  const showLetter = (index: number) =>
    sort.value === 'name' && (index === 0 || letterOf(visible.value[index - 1]) !== letterOf(visible.value[index]));

  const percent = (a: Author) => (a.bookCount ? Math.round(((a.readCount ?? 0) / a.bookCount) * 100) : 0);
  const initials = (a: Author) => `${a.firstName?.charAt(0) ?? ''}${a.lastName?.charAt(0) ?? ''}`.toUpperCase();

  const chipClass = (active: boolean) =>
    active
      ? 'border-surface-400 bg-surface-200 text-surface-900 dark:border-surface-500 dark:bg-surface-700 dark:text-surface-0'
      : 'border-surface-300 text-surface-600 hover:border-surface-400 dark:border-surface-700 dark:text-surface-400';
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="flex flex-col gap-3 px-4 pb-3 pt-4 md:px-5 md:pt-5">
      <div class="hidden items-center gap-2 md:flex">
        <h1 class="flex-1 text-2xl font-bold text-surface-900 dark:text-surface-0">
          Autorzy <span class="text-base font-medium text-surface-500">{{ counts.all }}</span>
        </h1>
        <Button label="Nowy autor" icon="pi pi-plus" outlined size="small" @click="emit('add')" />
      </div>
      <div class="flex gap-2">
        <IconField class="min-w-0 flex-1">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="search"
            type="search"
            placeholder="Szukaj autora…"
            aria-label="Szukaj autora"
            class="h-11 md:h-10"
            fluid
          />
        </IconField>
        <Button
          icon="pi pi-sort-alt"
          :label="sortLabel"
          text
          severity="secondary"
          class="h-11 shrink-0 px-2.5 md:h-10"
          :aria-label="`Sortowanie: ${sortLabel}`"
          aria-haspopup="true"
          @click="sortMenu?.toggle($event)"
        />
        <Menu ref="sortMenu" :model="sortMenuItems" popup />
        <Button
          icon="pi pi-plus"
          outlined
          class="h-11 w-11 shrink-0 md:hidden"
          aria-label="Nowy autor"
          @click="emit('add')"
        />
      </div>
      <div
        class="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
        role="group"
        aria-label="Filtr autorów"
      >
        <button
          v-for="option in filters"
          :key="option.value"
          type="button"
          class="h-8 shrink-0 rounded-full border px-3 text-sm transition-colors"
          :class="chipClass(filter === option.value)"
          :aria-pressed="filter === option.value"
          @click="filter = option.value"
        >
          {{ option.label }}
          <span :class="option.value === 'empty' && counts.empty ? 'text-amber-600 dark:text-amber-400' : 'opacity-70'">
            {{ counts[option.value] }}
          </span>
        </button>
      </div>
    </div>

    <p v-if="loading && !authors.length" class="px-5 py-4 text-surface-600 dark:text-surface-400">Wczytywanie…</p>
    <p v-else-if="!visible.length" class="px-5 py-4 text-surface-600 dark:text-surface-400">
      Nic nie pasuje do wyszukiwania.
    </p>
    <nav v-else aria-label="Autorzy" class="min-h-0 flex-1 overflow-y-auto">
      <template v-for="(author, index) in visible" :key="author.id">
        <p
          v-if="showLetter(index)"
          class="px-4 pb-1 pt-3 text-xs font-bold tracking-widest text-surface-500 md:px-5 dark:text-surface-400"
          aria-hidden="true"
        >
          {{ letterOf(author) }}
        </p>
        <router-link
          :to="{ name: 'AuthorDetail', params: { id: author.id } }"
          :aria-current="author.id === selectedId ? 'page' : undefined"
          class="flex items-center gap-3 border-l-[3px] border-t border-surface-200 py-2.5 pl-3.5 pr-3 transition-colors hover:bg-surface-50 md:pl-4.5 dark:border-surface-800 dark:hover:bg-surface-900"
          :class="
            author.id === selectedId ? 'border-l-primary bg-primary-50 dark:bg-primary-950/40' : 'border-l-transparent'
          "
        >
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-200 text-xs font-bold text-surface-700 dark:bg-surface-800 dark:text-surface-200"
            aria-hidden="true"
          >
            {{ initials(author) }}
          </span>
          <span class="flex min-w-0 flex-1 flex-col gap-1.5">
            <span class="truncate font-semibold text-surface-900 dark:text-surface-0">
              <span class="font-normal text-surface-600 dark:text-surface-400">{{ author.firstName }}</span>
              {{ author.lastName }}
            </span>
            <span
              v-if="author.bookCount"
              class="flex items-center gap-2.5 text-xs text-surface-600 dark:text-surface-400"
            >
              <span class="h-1 flex-1 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-800">
                <span class="block h-full rounded-full bg-primary" :style="{ width: `${percent(author)}%` }" />
              </span>
              {{ author.readCount ?? 0 }} z {{ author.bookCount }}
            </span>
            <span v-else class="text-xs text-amber-700 dark:text-amber-400">brak książek w katalogu</span>
          </span>
          <i class="pi pi-chevron-right text-xs text-surface-400 md:hidden" aria-hidden="true" />
        </router-link>
      </template>
    </nav>
  </div>
</template>
