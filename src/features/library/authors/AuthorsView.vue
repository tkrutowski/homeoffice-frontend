<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import AddDialog from '@/components/AddDialog.vue';
  import AuthorList from '@/features/library/authors/AuthorList.vue';
  import AuthorDetail from '@/features/library/authors/AuthorDetail.vue';
  import type { Author } from '@/features/library/authors/types';
  import { useAuthorsListQuery } from '@/features/library/authors/queries/useAuthorsQueries';
  import {
    useCreateAuthorMutation,
    useDeleteAuthorMutation,
    useUpdateAuthorMutation,
  } from '@/features/library/authors/queries/useAuthorsMutations';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Autorzy: lista + wybrany autor (jak Cykle). Trasa `Authors` (`/library/authors`) = sama lista,
   * `AuthorDetail` (`/library/authors/:id`) = wybrany autor. Komputer: obie kolumny; telefon: lista albo
   * osobna strona autora z „←” (meta `mobileFormPage`). Lista cała z `GET /author` (z postępem).
   */
  const props = defineProps<{
    id?: string;
  }>();

  const router = useRouter();
  const toast = useToast();
  const isWide = useMediaQuery('(min-width: 768px)');

  const { data: authorsData, isLoading } = useAuthorsListQuery();
  const authors = computed<Author[]>(() => authorsData.value ?? []);

  const selectedId = computed(() => {
    const id = Number(props.id);
    return Number.isFinite(id) && id > 0 ? id : null;
  });
  const selected = computed(() => authors.value.find(author => author.id === selectedId.value) ?? null);
  const showList = computed(() => isWide.value || !selectedId.value);

  function back() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Authors' });
  }

  //
  // DODAWANIE / EDYCJA
  //
  const createAuthorMutation = useCreateAuthorMutation();
  const updateAuthorMutation = useUpdateAuthorMutation();
  const deleteAuthorMutation = useDeleteAuthorMutation();

  const showAuthorDialog = ref(false);
  const editingAuthor = ref<Author | null>(null);

  function addAuthor() {
    editingAuthor.value = null;
    showAuthorDialog.value = true;
  }
  function editAuthor(author: Author) {
    editingAuthor.value = { ...author };
    showAuthorDialog.value = true;
  }

  async function submitAuthor(lastName: string, firstName: string) {
    const editing = editingAuthor.value;
    if (!lastName.trim()) {
      toast.add({ severity: 'warn', summary: 'Uzupełnij', detail: 'Podaj nazwisko autora.', life: 3000 });
      return;
    }
    showAuthorDialog.value = false;
    const author: Author = { id: editing?.id ?? 0, lastName: lastName.trim(), firstName: firstName.trim() };
    const name = `${author.firstName} ${author.lastName}`.trim();
    try {
      if (editing) {
        await updateAuthorMutation.mutateAsync(author);
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: `Zaktualizowano autora: ${name}`,
          life: 3000,
        });
      } else {
        const created = await createAuthorMutation.mutateAsync(author);
        toast.add({ severity: 'success', summary: 'Potwierdzenie', detail: `Dodano autora: ${name}`, life: 3000 });
        if (created?.id) void router.push({ name: 'AuthorDetail', params: { id: created.id } });
      }
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(
          error,
          `Nie udało się ${editing ? 'zaktualizować' : 'dodać'} autora: ${name}`
        ),
        life: 5000,
      });
    }
  }

  //
  // USUWANIE
  //
  const authorToDelete = ref<Author | null>(null);
  const showDeleteDialog = computed({
    get: () => !!authorToDelete.value,
    set: value => {
      if (!value) authorToDelete.value = null;
    },
  });
  async function confirmDelete() {
    const author = authorToDelete.value;
    if (!author) return;
    const name = `${author.firstName} ${author.lastName}`.trim();
    try {
      await deleteAuthorMutation.mutateAsync(author.id);
      authorToDelete.value = null;
      toast.add({ severity: 'success', summary: 'Potwierdzenie', detail: `Usunięto autora: ${name}`, life: 3000 });
      void router.push({ name: 'Authors' });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(error, `Nie udało się usunąć autora: ${name}`),
        life: 5000,
      });
    }
  }
</script>

<template>
  <AddDialog
    v-model:visible="showAuthorDialog"
    :msg="editingAuthor ? 'Edytuj autora' : 'Nowy autor'"
    label1="Nazwisko"
    label2="Imię"
    :value1="editingAuthor?.lastName ?? ''"
    :value2="editingAuthor?.firstName ?? ''"
    @save="submitAuthor"
    @cancel="showAuthorDialog = false"
  />
  <Dialog
    v-model:visible="showDeleteDialog"
    modal
    header="Usunąć autora?"
    :draggable="false"
    :pt="{ root: { class: 'w-[calc(100vw-2rem)] max-w-md' } }"
  >
    <p class="text-surface-700 dark:text-surface-200">
      <strong class="text-surface-900 dark:text-surface-0">
        {{ authorToDelete?.firstName }} {{ authorToDelete?.lastName }}
      </strong>
      zniknie z biblioteki. Autora z książkami w katalogu nie da się usunąć.
    </p>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="authorToDelete = null" />
      <Button
        label="Usuń autora"
        icon="pi pi-trash"
        severity="danger"
        :loading="deleteAuthorMutation.isPending.value"
        @click="confirmDelete"
      />
    </template>
  </Dialog>

  <MainPageShell :scroll-default-slot="!isWide">
    <template #top>
      <TheMenuLibrary />
    </template>

    <div class="flex min-h-0 flex-1 md:grid md:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
      <aside
        v-if="showList"
        aria-label="Lista autorów"
        class="flex min-h-0 w-full flex-col md:border-r md:border-surface-200 md:bg-surface-50 dark:md:border-surface-800 dark:md:bg-surface-950"
      >
        <AuthorList :authors="authors" :loading="isLoading" :selected-id="selectedId" @add="addAuthor" />
      </aside>

      <main v-if="isWide || selectedId" class="min-h-0 w-full min-w-0 md:overflow-y-auto">
        <AuthorDetail
          v-if="selected"
          :key="selected.id"
          :author="selected"
          @back="back"
          @edit="editAuthor"
          @delete="authorToDelete = $event"
        />
        <p v-else-if="selectedId && isLoading" class="p-8 text-surface-600 dark:text-surface-400">Wczytywanie…</p>
        <p v-else-if="selectedId" class="p-8 text-surface-600 dark:text-surface-400">Nie znaleziono autora.</p>
        <div
          v-else
          class="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-surface-600 dark:text-surface-400"
        >
          <i class="pi pi-users text-3xl" aria-hidden="true" />
          <p>Wybierz autora z listy, aby zobaczyć jego książki.</p>
        </div>
      </main>
    </div>
  </MainPageShell>
</template>
