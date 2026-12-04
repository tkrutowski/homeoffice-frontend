<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { MenuItem } from 'primevue/menuitem';
  import { useToast } from 'primevue/usetoast';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import BookstoreDialog from '@/features/library/bookstores/BookstoreDialog.vue';
  import type { Bookstore } from '@/features/library/bookstores/types';
  import { useBookstoresQuery } from '@/features/library/bookstores/queries/useBookstoresQueries';
  import {
    useCreateBookstoreMutation,
    useDeleteBookstoreMutation,
    useUpdateBookstoreMutation,
  } from '@/features/library/bookstores/queries/useBookstoresMutations';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Księgarnie: karty (telefon: lista) posortowane wg liczby przeczytanych, z udziałem w przeczytanych
   * i liczbą pozycji czekających na półce (`readCount` / `shelfCount` z `GET /bookstore`).
   */
  const toast = useToast();
  const { data: bookstoresData, isLoading } = useBookstoresQuery();

  const collator = new Intl.Collator('pl', { sensitivity: 'base' });
  const bookstores = computed<Bookstore[]>(() =>
    [...(bookstoresData.value ?? [])].sort(
      (a, b) => (b.readCount ?? 0) - (a.readCount ?? 0) || collator.compare(a.name, b.name)
    )
  );
  const totalRead = computed(() => bookstores.value.reduce((sum, store) => sum + (store.readCount ?? 0), 0));
  const subtitle = computed(() => {
    const count = bookstores.value.length;
    const parts = [`${count} ${UtilsService.pluralPl(count, 'księgarnia', 'księgarnie', 'księgarni')}`];
    if (totalRead.value) {
      parts.push(
        `łącznie ${totalRead.value} ${UtilsService.pluralPl(totalRead.value, 'przeczytana książka', 'przeczytane książki', 'przeczytanych książek')}`
      );
    }
    return parts.join(' · ');
  });
  const share = (store: Bookstore) =>
    totalRead.value ? Math.round(((store.readCount ?? 0) / totalRead.value) * 100) : 0;

  const hostOf = (url: string) => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  };
  const initials = (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .map(word => word.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase();
  /** Stały kolor znaczka z nazwy (te same księgarnie mają zawsze ten sam kolor). */
  const BADGE_COLORS = [
    'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
    'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
    'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200',
    'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
    'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  ];
  const badgeClass = (name: string) =>
    BADGE_COLORS[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % BADGE_COLORS.length];
  const readLabel = (count: number) => UtilsService.pluralPl(count, 'przeczytana', 'przeczytane', 'przeczytanych');

  //
  // DODAWANIE / EDYCJA / USUWANIE
  //
  const createMutation = useCreateBookstoreMutation();
  const updateMutation = useUpdateBookstoreMutation();
  const deleteMutation = useDeleteBookstoreMutation();

  const showDialog = ref(false);
  const editing = ref<Bookstore | null>(null);
  const saving = computed(() => createMutation.isPending.value || updateMutation.isPending.value);

  function addBookstore() {
    editing.value = null;
    showDialog.value = true;
  }
  function editBookstore(store: Bookstore) {
    editing.value = store;
    showDialog.value = true;
  }

  async function saveBookstore(store: Bookstore) {
    try {
      if (store.id) await updateMutation.mutateAsync(store);
      else await createMutation.mutateAsync(store);
      showDialog.value = false;
      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: `${store.id ? 'Zaktualizowano' : 'Dodano'} księgarnię: ${store.name}`,
        life: 3000,
      });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(error, `Nie udało się zapisać księgarni: ${store.name}`),
        life: 5000,
      });
    }
  }

  const toDelete = ref<Bookstore | null>(null);
  const showDeleteDialog = computed({
    get: () => !!toDelete.value,
    set: value => {
      if (!value) toDelete.value = null;
    },
  });
  function askDelete(store: Bookstore) {
    showDialog.value = false;
    toDelete.value = store;
  }
  async function confirmDelete() {
    const store = toDelete.value;
    if (!store) return;
    try {
      await deleteMutation.mutateAsync(store.id);
      toDelete.value = null;
      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: `Usunięto księgarnię: ${store.name}`,
        life: 3000,
      });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Nie usunięto',
        detail: UtilsService.getApiErrorMessage(error, `Nie udało się usunąć księgarni: ${store.name}`),
        life: 6000,
      });
    }
  }

  const menu = ref();
  const menuTarget = ref<Bookstore | null>(null);
  const menuItems = computed<MenuItem[]>(() => [
    { label: 'Edytuj', icon: 'pi pi-pencil', command: () => menuTarget.value && editBookstore(menuTarget.value) },
    { separator: true },
    { label: 'Usuń', icon: 'pi pi-trash', command: () => menuTarget.value && askDelete(menuTarget.value) },
  ]);
  function openMenu(event: Event, store: Bookstore) {
    menuTarget.value = store;
    menu.value?.toggle(event);
  }
</script>

<template>
  <BookstoreDialog
    v-model:visible="showDialog"
    :bookstore="editing"
    :saving="saving"
    deletable
    @save="saveBookstore"
    @delete="askDelete"
  />
  <Dialog
    v-model:visible="showDeleteDialog"
    modal
    header="Usunąć księgarnię?"
    :draggable="false"
    :pt="{ root: { class: 'w-[calc(100vw-2rem)] max-w-md' } }"
  >
    <p class="text-surface-700 dark:text-surface-200">
      Księgarnia <strong class="text-surface-900 dark:text-surface-0">„{{ toDelete?.name }}”</strong> zniknie z listy.
      Nie da się jej usunąć, jeśli jest przypisana do pozycji na półce.
    </p>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="toDelete = null" />
      <Button
        label="Usuń księgarnię"
        icon="pi pi-trash"
        severity="danger"
        :loading="deleteMutation.isPending.value"
        @click="confirmDelete"
      />
    </template>
  </Dialog>
  <Menu ref="menu" :model="menuItems" popup />

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <div class="mx-auto flex w-full max-w-280 flex-col gap-4 py-4 md:gap-5 md:px-8 md:py-7">
      <div class="flex items-center gap-3 px-4 md:px-0">
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 class="text-[1.375rem] font-bold leading-tight text-surface-900 md:text-[1.75rem] dark:text-surface-0">
            Księgarnie
          </h1>
          <p class="text-sm text-surface-600 dark:text-surface-400">{{ subtitle }}</p>
        </div>
        <Button
          label="Nowa księgarnia"
          icon="pi pi-plus"
          outlined
          class="hidden md:inline-flex"
          @click="addBookstore"
        />
        <Button
          icon="pi pi-plus"
          outlined
          class="h-11 w-11 md:hidden"
          aria-label="Nowa księgarnia"
          @click="addBookstore"
        />
      </div>

      <p v-if="isLoading" class="px-4 text-surface-600 md:px-0 dark:text-surface-400">Wczytywanie…</p>
      <p v-else-if="!bookstores.length" class="px-4 text-surface-600 md:px-0 dark:text-surface-400">
        Nie ma jeszcze żadnej księgarni.
      </p>

      <ul v-else class="flex flex-col md:grid md:grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] md:gap-3.5">
        <li
          v-for="store in bookstores"
          :key="store.id"
          class="relative flex items-center gap-3 border-t border-surface-200 py-3 pl-4 pr-2 transition-colors hover:bg-surface-50 md:flex-col md:items-stretch md:gap-3 md:rounded-2xl md:border md:bg-surface-0 md:p-4 md:hover:border-surface-300 dark:border-surface-800 dark:hover:bg-surface-900 md:dark:bg-surface-900 md:dark:hover:border-surface-600"
        >
          <div class="flex min-w-0 flex-1 items-center gap-3 md:flex-none">
            <span
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold md:h-11 md:w-11"
              :class="badgeClass(store.name)"
              aria-hidden="true"
            >
              {{ initials(store.name) }}
            </span>
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="flex items-baseline gap-2">
                <!-- Cała karta prowadzi do książek z księgarni (rozciągnięty link); link do strony i „⋮” są nad nim. -->
                <router-link
                  :to="{ name: 'BookstoreDetail', params: { id: store.id } }"
                  class="min-w-0 flex-1 truncate font-semibold text-surface-900 after:absolute after:inset-0 after:content-[''] md:text-base dark:text-surface-0"
                >
                  {{ store.name }}
                </router-link>
                <span class="shrink-0 text-sm text-surface-700 md:hidden dark:text-surface-200">
                  <b>{{ store.readCount ?? 0 }}</b> {{ readLabel(store.readCount ?? 0) }}
                </span>
              </span>
              <a
                v-if="store.url"
                :href="store.url"
                target="_blank"
                rel="noopener noreferrer"
                class="relative z-10 self-start truncate text-sm text-primary hover:underline"
              >
                {{ hostOf(store.url) }} <i class="pi pi-external-link text-[10px]" aria-hidden="true" />
              </a>
              <span v-else class="text-sm text-surface-500 dark:text-surface-400">bez adresu</span>
              <!-- Telefon: pasek udziału + półka w jednej linii pod nazwą -->
              <span class="mt-1 flex items-center gap-2 text-xs text-surface-600 md:hidden dark:text-surface-400">
                <span class="h-1 flex-1 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-800">
                  <span class="block h-full rounded-full bg-primary" :style="{ width: `${share(store)}%` }" />
                </span>
                na półce {{ store.shelfCount ?? 0 }}
              </span>
            </div>
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              class="relative z-10 h-11 w-11 shrink-0 md:h-9 md:w-9"
              :aria-label="`Więcej akcji: ${store.name}`"
              aria-haspopup="true"
              @click="openMenu($event, store)"
            />
          </div>

          <!-- Komputer: liczby -->
          <div class="hidden flex-col gap-1.5 md:flex">
            <div class="flex items-baseline gap-1.5 text-sm text-surface-600 dark:text-surface-400">
              <span class="text-2xl font-bold text-surface-900 dark:text-surface-0">{{ store.readCount ?? 0 }}</span>
              {{ readLabel(store.readCount ?? 0) }}
              <span class="ml-auto">{{ share(store) }}%</span>
            </div>
            <span class="h-1.5 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-800">
              <span class="block h-full rounded-full bg-primary" :style="{ width: `${share(store)}%` }" />
            </span>
          </div>
          <span
            class="hidden self-start rounded-full bg-surface-100 px-2.5 py-0.5 text-xs text-surface-700 md:inline-block dark:bg-surface-800 dark:text-surface-200"
          >
            na półce {{ store.shelfCount ?? 0 }}
          </span>
        </li>
      </ul>
    </div>
  </MainPageShell>
</template>
