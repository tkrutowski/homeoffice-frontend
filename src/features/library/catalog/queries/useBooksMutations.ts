import { useMutation, useQueryClient } from '@tanstack/vue-query';
import {
  createBook,
  createCategory,
  deleteBook,
  fetchBookFromUrl,
  updateBook,
} from '@/features/library/catalog/api/booksApi';
import { searchBookByImage, searchBookByText } from '@/features/library/catalog/api/bookSearchApi';
import { libraryKeys } from '@/features/library/_shared/queryKeys';
import type { Book, Category } from '@/features/library/catalog/types';

export function useCreateBookMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (book: Book) => createBook(book),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.books.all() });
      // Backend zdejmuje tom z „nowych” w cyklu (i znacznik cyklu), gdy książka trafia do katalogu.
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.all() });
    },
  });
}

export function useUpdateBookMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (book: Book) => updateBook(book),
    onSuccess: book => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.books.all() });
      void queryClient.invalidateQueries({ queryKey: libraryKeys.books.detail(book.id) });
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.all() });
    },
  });
}

export function useDeleteBookMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookId: number) => deleteBook(bookId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.books.all() });
    },
  });
}

export function useCreateCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (category: Category) => createCategory(category),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.categories.all() });
    },
  });
}

export function useFetchBookFromUrlMutation() {
  return useMutation({
    mutationFn: ({ url, ai = false }: { url: string; ai?: boolean }) => fetchBookFromUrl(url, ai),
  });
}

/**
 * Mutation, nie query: wyszukiwanie to jawna akcja użytkownika kosztująca wywołanie modelu AI,
 * więc nie trafia do cache i nie jest ponawiane przy remount/focus.
 */
export function useSearchBookByTextMutation() {
  return useMutation({
    mutationFn: (text: string) => searchBookByText(text),
    retry: false,
  });
}

/** Wyszukiwanie po zdjęciu okładki - jak wyżej: jedno zdjęcie = jedno płatne wywołanie AI. */
export function useSearchBookByImageMutation() {
  return useMutation({
    mutationFn: (image: Blob) => searchBookByImage(image),
    retry: false,
  });
}
