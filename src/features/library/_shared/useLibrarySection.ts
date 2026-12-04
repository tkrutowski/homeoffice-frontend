import { computed } from 'vue';
import { useRoute, type RouteLocationRaw } from 'vue-router';

/** Sekcje Library - wspólne dla menu w przeglądarce (`TheMenuLibrary`) i dolnej nawigacji (`LibraryBottomNav`). */
export type LibrarySection = 'dashboard' | 'books' | 'shelf' | 'series' | 'authors' | 'bookstores' | 'statistics';

export interface LibrarySectionLink {
  section: LibrarySection;
  label: string;
  icon: string;
  to: RouteLocationRaw;
}

/** Kolejność jak w dolnej nawigacji na telefonie: cztery główne, potem to, co tam jest w „Więcej”. */
export const LIBRARY_SECTION_LINKS: LibrarySectionLink[] = [
  { section: 'dashboard', label: 'Tablica', icon: 'pi-th-large', to: { name: 'LibraryHome' } },
  { section: 'books', label: 'Książki', icon: 'pi-book', to: { name: 'Books' } },
  { section: 'shelf', label: 'Półka', icon: 'pi-bookmark', to: { name: 'UserBooksReadNow' } },
  { section: 'series', label: 'Cykle', icon: 'pi-clone', to: { name: 'Series' } },
  { section: 'authors', label: 'Autorzy', icon: 'pi-users', to: { name: 'Authors' } },
  { section: 'bookstores', label: 'Księgarnie', icon: 'pi-shop', to: { name: 'Bookstores' } },
  { section: 'statistics', label: 'Statystyki', icon: 'pi-chart-line', to: { name: 'Statistics' } },
];

export function useLibrarySection() {
  const route = useRoute();
  return computed<LibrarySection | null>(() => {
    const path = route.path;
    if (path.includes('/homelib')) return 'dashboard';
    if (path.includes('/library/book/shell')) return 'shelf';
    if (path.includes('/library/series') || path.includes('/library/book/series')) return 'series';
    // `/library/bookstores` też zaczyna się od `/library/book` - musi być sprawdzone wcześniej.
    if (path.includes('/library/bookstores')) return 'bookstores';
    if (path.includes('/library/book')) return 'books';
    if (path.includes('/library/authors')) return 'authors';
    if (path.includes('/library/statistics')) return 'statistics';
    return null;
  });
}
