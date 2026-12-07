import type { AxiosError } from 'axios';
import { useFirmsStore } from '../stores/firms';
import { type Author, type Category } from '@/features/library/shelf/types';
import { OwnershipStatus, EditionType, ReadingStatus } from '@/features/library/shelf/types';
import moment from 'moment';
import type { FeeInstallment } from '@/features/finance/fees/types';
import type { Installment } from '@/features/finance/payments/types';
import type { LoanInstallment } from '@/features/finance/loans/types';
import { TranslationService } from '@/service/TranslationService.ts';
import { TransactionType, type TransactionCategoryType } from '@/features/finance/transactions/types';
import { CardType } from '@/features/finance/cards/types';
import { queryClient } from '@/config/queryClient';
import { libraryKeys } from '@/features/library/_shared/queryKeys';
import { fetchBookstores } from '@/features/library/bookstores/api/bookstoresApi';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import { fetchCards } from '@/features/finance/cards/api/cardsApi';
import {
  fetchTransactionCategories,
  fetchTransactionLabels,
} from '@/features/finance/transactions/api/transactionsApi';
import { deviceKeys } from '@/features/device/_shared/queryKeys';
import { fetchDevices, fetchDeviceTypes } from '@/features/device/devices/api/devicesApi';
import { fetchComputers } from '@/features/device/computers/api/computersApi';

export const UtilsService = {
  /**
   * Telefon: klawiatura ekranowa wysuwa się tylko, gdy pole dostaje kursor w trakcie dotknięcia (user gesture).
   * Pole otwierane asynchronicznie (okno z animacją) by go nie dostało - wołaj synchronicznie w handlerze kliknięcia:
   * niewidoczne pole zastępcze bierze kursor od razu, a gdy właściwe pole go przejmie (`focusin`), zastępcze znika
   * i klawiatura zostaje. Bez przejęcia sprząta się po 3 s.
   */
  primeSoftKeyboard(): void {
    const proxy = document.createElement('input');
    proxy.type = 'text';
    proxy.setAttribute('aria-hidden', 'true');
    proxy.tabIndex = -1;
    // 16px - iOS nie przybliża strony przy focusie; poza ekranem wizualnie, ale nadal focusowalne.
    proxy.style.cssText =
      'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0';
    document.body.appendChild(proxy);
    proxy.focus();

    const cleanup = () => {
      document.removeEventListener('focusin', onFocusIn);
      window.clearTimeout(timer);
      proxy.remove();
    };
    const onFocusIn = (event: FocusEvent) => {
      if (event.target !== proxy) cleanup();
    };
    const timer = window.setTimeout(cleanup, 3000);
    document.addEventListener('focusin', onFocusIn);
  },

  /** Kwota w formacie polskim zawsze z sufiksem „zł” (Intl bywa niespójny między przeglądarkami / locale). */
  /** Klucz do porównywania nazw: bez wielkości liter, polskich znaków i spacji. */
  matchKey(value: string): string {
    return value
      .toLowerCase()
      .replace(/ł/g, 'l')
      .normalize('NFD')
      .replace(/[\u0300-\u036f\s]/g, '');
  },

  formatCurrency(value: number | string | undefined | null) {
    if (value === undefined || value === null) return undefined;
    const n = Number(value);
    if (Number.isNaN(n)) return undefined;
    const formatted = n.toLocaleString('pl-PL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${formatted} zł`;
  },

  /**
   * Dla adresów z Google (lh3.googleusercontent.com itp.) doklęja/podmienia sufiks rozmiaru
   * (`=s{size}-c`), żeby nie ciągnąć pełnej rozdzielczości do małej ikonki avatara.
   * Inne hosty zwraca bez zmian.
   */
  googleAvatarUrl(url: string | null | undefined, size = 80): string | null {
    if (!url) return null;
    try {
      if (!new URL(url).hostname.endsWith('googleusercontent.com')) return url;
    } catch {
      return url;
    }
    return `${url.replace(/=s\d+(-c)?$/, '')}=s${size}-c`;
  },

  formatDateToString(value: Date | string | undefined): string {
    // console.log('formatDateToString', value);
    if (value) {
      const date = moment(value).format('YYYY-MM-DD');
      return date === '0001-01-01' ? '' : date;
    }
    return '';
  },

  /** Data i czas z milisekundami, np. do tabeli logów: `2026-09-25 14:03:07.123`. */
  formatDateTimeMs(value: Date | string | undefined | null): string {
    return value ? moment(value).format('YYYY-MM-DD HH:mm:ss.SSS') : '';
  },

  /** Sam czas z milisekundami, np. do podglądu logów na żywo: `14:03:07.123`. */
  formatTimeMs(value: Date | string | undefined | null): string {
    return value ? moment(value).format('HH:mm:ss.SSS') : '';
  },

  /** Czas do zdarzenia jako `mm:ss` (poniżej godziny) lub `H:mm:ss`; wartości ujemne dają `0:00`. */
  formatCountdown(ms: number): string {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const ss = String(seconds).padStart(2, '0');
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${ss}` : `${minutes}:${ss}`;
  },

  /**
   * Maska numeru konta: ostatnie 4 znaki alfanumeryczne, reszta jako gwiazdki w grupach.
   * Pusty lub niepoprawny ciąg zwraca pusty string.
   */
  maskAccountNumber(account: string | null | undefined): string {
    if (account == null || account.trim() === '') return '';
    const digits = account.replace(/\s/g, '').replace(/[^0-9A-Za-z]/g, '');
    if (digits.length === 0) return '';
    const last = digits.slice(-4);
    return `**** **** ${last}`;
  },

  formatDate(value: Date | string | undefined): Date | undefined {
    if (value) {
      const date = moment(value).format('YYYY-MM-DD');
      return date === '0001-01-01' ? undefined : new Date(date);
    }
  },

  /** Liczba pełnych dni kalendarzowych po terminie spłaty (względem dziś). `null` gdy brak daty lub termin jeszcze nie minął. */
  daysPastDeadline(deadline: Date | string | null | undefined): number | null {
    if (deadline === null || deadline === undefined) return null;
    const end = moment(deadline).startOf('day');
    if (!end.isValid()) return null;
    const today = moment().startOf('day');
    const diff = today.diff(end, 'days');
    return diff > 0 ? diff : null;
  },

  /** Pełne dni kalendarzowe do terminu (włącznie z dziś = 0). `null` gdy brak daty lub termin już minął. */
  daysUntilDeadline(deadline: Date | string | null | undefined): number | null {
    if (deadline === null || deadline === undefined) return null;
    const end = moment(deadline).startOf('day');
    if (!end.isValid()) return null;
    const today = moment().startOf('day');
    const diff = end.diff(today, 'days');
    return diff >= 0 ? diff : null;
  },

  //zaznacza tekst po kliknięciu
  selectText(event: Event) {
    if (event.target && event.target instanceof HTMLInputElement) {
      event.target.select();
    }
  },

  getTypesForLibrary() {
    void queryClient.prefetchQuery({
      queryKey: libraryKeys.bookstores.list(),
      queryFn: fetchBookstores,
    });
  },

  getTypesForFinance() {
    void queryClient.prefetchQuery({
      queryKey: financeKeys.cards.list('ALL'),
      queryFn: () => fetchCards('ALL'),
    });
    void queryClient.prefetchQuery({
      queryKey: financeKeys.transactions.categories(),
      queryFn: fetchTransactionCategories,
    });
    void queryClient.prefetchQuery({
      queryKey: financeKeys.transactions.labels(),
      queryFn: fetchTransactionLabels,
    });

    const firmStore = useFirmsStore();
    if (firmStore.firms.length === 0) {
      firmStore.getFirmsFromDb();
    }
  },

  /** Względna data po polsku: „dzisiaj”, „3 dni temu”, „2 tygodnie temu”, starsze jako DD.MM.YYYY. */
  relativeDay(value: Date | string): string {
    // Intl zamiast `moment().fromNow()` - polskie dane językowe moment nie są wczytywane w aplikacji.
    const format = new Intl.RelativeTimeFormat('pl', { numeric: 'auto' });
    const days = moment().startOf('day').diff(moment(value).startOf('day'), 'days');
    if (days < 7) return format.format(-days, 'day');
    if (days < 60) return format.format(-Math.round(days / 7), 'week');
    return moment(value).format('DD.MM.YYYY');
  },

  /** Wartości z danych wstawiane do `v-html` (np. `msg` w `ConfirmationDialog`). */
  escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  getTypesForDevice() {
    void queryClient.prefetchQuery({
      queryKey: deviceKeys.devices.list(),
      queryFn: fetchDevices,
    });
    void queryClient.prefetchQuery({
      queryKey: deviceKeys.devices.types(),
      queryFn: fetchDeviceTypes,
    });
    void queryClient.prefetchQuery({
      queryKey: deviceKeys.computers.list(),
      queryFn: fetchComputers,
    });
  },
  displayAuthors(authors: Author[]) {
    return authors.map(author => author.lastName + ' ' + author.firstName).join(', ');
  },

  displayCategory(categories: Category[]) {
    return categories.map(category => category.name).join(', ');
  },

  findPatternInString(inputString: string, pattern: string, split: string) {
    // Dzielimy string na elementy według separatora ";;"
    const elements = inputString.split(split);

    // Filtrujemy elementy, które zawierają wzorzec (pattern)
    const matchedElements = elements.filter(element => element.includes(pattern));

    return matchedElements;
  },

  isLoanInstallment(installment: Installment): installment is LoanInstallment {
    return (installment as LoanInstallment).idLoan !== undefined;
  },

  isFeeInstallment(installment: Installment): installment is FeeInstallment {
    return (installment as FeeInstallment).idFee !== undefined;
  },

  getOwnershipStatusOption() {
    return Object.keys(OwnershipStatus)
      .filter(key => key !== 'ALL') // Usuwamy klucz ALL
      .map(key => ({
        label: TranslationService.translateEnum('OwnershipStatus', key), // klucz
        value: OwnershipStatus[key as keyof typeof OwnershipStatus], // wartość
      }));
  },
  getEditionTypeOption() {
    return Object.keys(EditionType)
      .filter(key => key !== 'ALL') // Usuwamy klucz ALL
      .map(key => ({
        label: TranslationService.translateEnum('EditionType', key), // klucz
        value: EditionType[key as keyof typeof EditionType], // wartość
      }));
  },
  getReadingStatusOption() {
    return Object.keys(ReadingStatus)
      .filter(key => key !== 'ALL') // Usuwamy klucz ALL
      .map(key => ({
        label: TranslationService.translateEnum('ReadingStatus', key), // klucz
        value: ReadingStatus[key as keyof typeof ReadingStatus], // wartość
      }));
  },

  /**
   * `details` z API może być Mapą lub zwykłym obiektem po deserializacji JSON.
   * Zwraca pary [klucz, wartość]; brak pola → pusta tablica.
   */
  getDeviceDetailEntries(details: Map<string, string> | Record<string, string> | null | undefined): [string, string][] {
    if (details == null) return [];
    if (details instanceof Map) {
      return Array.from(details.entries());
    }
    if (typeof details === 'object') {
      return Object.entries(details);
    }
    return [];
  },

  /** Czy urządzenie ma jawne, puste `details` (Map lub `{}`). Brak pola w odpowiedzi → false. */
  hasEmptyDeviceDetails(details: Map<string, string> | Record<string, string> | null | undefined): boolean {
    if (details == null) return false;
    return UtilsService.getDeviceDetailEntries(details).length === 0;
  },

  formatTransactionCategoryType(type: TransactionCategoryType): string {
    switch (type) {
      case 'INCOME':
        return 'Przychód';
      case 'EXPENSE':
        return 'Wydatek';
      default:
        return type;
    }
  },

  formatTransactionType(type: TransactionType | string | null | undefined): string {
    if (!type) return '—';
    return TranslationService.translateEnum('TransactionType', type);
  },

  /** Przychód / wydatek na podstawie typu operacji bankowej (gdy brak kategorii). */
  inferCategoryTypeFromTransactionType(
    type: TransactionType | string | null | undefined
  ): TransactionCategoryType | null {
    switch (type) {
      case TransactionType.TRANSFER_IN:
      case TransactionType.DEPOSIT:
        return 'INCOME';
      case TransactionType.TRANSFER_OUT:
      case TransactionType.WITHDRAWAL:
      case TransactionType.CARD_PAYMENT:
      case TransactionType.LOAN_PAYMENT:
        return 'EXPENSE';
      default:
        return null;
    }
  },

  /** Slug ikony PrimeIcons → klasa CSS, np. "shopping-cart" → "pi pi-shopping-cart". */
  toPrimeIconClass(iconSlug: string | null | undefined): string | undefined {
    if (!iconSlug?.trim()) return undefined;
    const slug = iconSlug.trim();
    if (slug.startsWith('pi ')) return slug;
    if (slug.startsWith('pi-')) return `pi ${slug}`;
    return `pi pi-${slug}`;
  },

  getCardTypeOption() {
    return Object.keys(CardType).map(key => ({
      label: TranslationService.translateEnum('CardType', key),
      value: CardType[key as keyof typeof CardType],
    }));
  },

  /** Komunikat z `response.data.message` błędu API (np. 409 Conflict z backendu); `fallback`, gdy go brak. */
  getApiErrorMessage(error: unknown, fallback: string): string {
    const data = (error as AxiosError | undefined)?.response?.data as { message?: string } | undefined;
    return data?.message ?? fallback;
  },

  /** Polska odmiana po liczbie: `pluralPl(1, 'książka', 'książki', 'książek')` → „książka”, 3 → „książki”, 5 / 12 / 25 → „książek”. */
  pluralPl(count: number, one: string, few: string, many: string): string {
    const abs = Math.abs(count);
    if (abs === 1) return one;
    const lastDigit = abs % 10;
    const lastTwo = abs % 100;
    return lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
  },

  /** Normalizacja koloru hex do #RRGGBB (uppercase). */
  normalizeHexColor(color: string | null | undefined): string | undefined {
    if (!color?.trim()) return undefined;
    let hex = color.trim();
    if (!hex.startsWith('#')) hex = `#${hex}`;
    if (/^#[0-9A-Fa-f]{3}$/.test(hex)) {
      hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return undefined;
    return hex.toUpperCase();
  },
};
