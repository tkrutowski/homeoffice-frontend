<script setup lang="ts">
  import { ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { Book } from '@/features/library/catalog/types';
  import { useDeleteBookMutation } from '@/features/library/catalog/queries/useBooksMutations';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Potwierdzenie i usunięcie książki z katalogu (lista książek, karta książki). Rodzic woła `ask(book)` przez ref;
   * okno pokazuje tytuł, więc wiadomo, która książka zniknie. Po sukcesie zdarzenie `deleted`.
   */
  const emit = defineEmits<{
    (e: 'deleted', bookId: number): void;
  }>();

  const toast = useToast();
  const { mutateAsync: deleteBook, isPending: deleting } = useDeleteBookMutation();

  const visible = ref(false);
  const book = ref<Pick<Book, 'id' | 'title'> | null>(null);

  function ask(target: Pick<Book, 'id' | 'title'>) {
    book.value = { id: target.id, title: target.title };
    visible.value = true;
  }

  async function confirm() {
    if (!book.value) return;
    const { id, title } = book.value;
    try {
      await deleteBook(id);
      visible.value = false;
      toast.add({ severity: 'success', summary: 'Potwierdzenie', detail: `Usunięto z katalogu: ${title}`, life: 3000 });
      emit('deleted', id);
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(error, `Nie udało się usunąć książki: ${title}`),
        life: 5000,
      });
    }
  }

  defineExpose({ ask });
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Usunąć z katalogu?"
    :draggable="false"
    :pt="{ root: { class: 'w-[calc(100vw-2rem)] max-w-md' } }"
  >
    <p class="text-surface-700 dark:text-surface-200">
      Książka <strong class="text-surface-900 dark:text-surface-0">„{{ book?.title }}”</strong> zniknie z katalogu. Tego
      nie da się cofnąć.
    </p>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="visible = false" />
      <Button label="Usuń z katalogu" icon="pi pi-trash" severity="danger" :loading="deleting" @click="confirm" />
    </template>
  </Dialog>
</template>
