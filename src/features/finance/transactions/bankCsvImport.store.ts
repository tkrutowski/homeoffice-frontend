import { defineStore } from 'pinia';
import moment from 'moment';
import type { AxiosError } from 'axios';
import type {
  BankCsvImportResponse,
  BankCsvImportStatus,
  BankTransactionImportRow,
  ImportSaveSummary,
  PurchaseImportRow,
} from '@/features/finance/transactions/csvImportTypes';
import type { BankTransactionCreatePayload } from '@/features/finance/transactions/types';
import type { Purchase } from '@/features/finance/purchases/types';
import { PaymentStatus } from '@/features/finance/payments/types';
import { createTransaction } from '@/features/finance/transactions/api/transactionsApi';
import { fetchCsvImportJob, startCsvImportJob } from '@/features/finance/transactions/api/csvImportApi';
import { createPurchase } from '@/features/finance/purchases/api/purchasesApi';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import { queryClient } from '@/config/queryClient';
import {
  purchaseBlockingIssue,
  purchaseNeedsReview,
  transactionBlockingIssue,
  transactionNeedsReview,
} from '@/features/finance/transactions/import/importRows';

const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 10 * 60 * 1000;

const rowState = { review: false, selected: false, savedNow: false, saveError: null };

function mapTransactionRows(transactions: BankCsvImportResponse['transactions']): BankTransactionImportRow[] {
  return (transactions ?? []).map((t, index) => ({
    ...t,
    ...rowState,
    _rowKey: `tx-${index}-${t.transactionDate}-${t.amount}-${t.description?.slice(0, 20) ?? ''}`,
    transactionCategory: t.transactionCategory ?? null,
    transactionLabel: (t.transactionLabel ?? []).filter(l => l.name),
  }));
}

function mapPurchaseRows(purchases: BankCsvImportResponse['purchases']): PurchaseImportRow[] {
  return (purchases ?? []).map((p, index) => ({
    ...p,
    ...rowState,
    _rowKey: `pur-${index}-${p.purchaseDate}-${p.amount}-${p.name?.slice(0, 20) ?? ''}`,
  }));
}

function errorText(err: unknown): string {
  const axiosError = err as AxiosError<{ message?: string }>;
  return axiosError?.response?.data?.message ?? (err instanceof Error ? err.message : 'Nieznany błąd');
}

/**
 * Import wyciągu CSV (Millennium): zadanie w tle (wysłanie pliku + odpytywanie), wiersze transakcji i zakupów kartą
 * ze stanem dla strony importu (`ImportRowState`), zapis wiersz po wierszu - udane od razu `exists` + `savedNow`,
 * nieudane z `saveError` wracają do „Do sprawdzenia”. Ponowny zapis nie tworzy duplikatów (pomija `exists`).
 */
export const useBankCsvImportStore = defineStore('bankCsvImport', {
  state: () => ({
    status: 'idle' as BankCsvImportStatus,
    jobId: null as string | null,
    fileName: null as string | null,
    importResult: null as BankCsvImportResponse | null,
    transactionRows: [] as BankTransactionImportRow[],
    purchaseRows: [] as PurchaseImportRow[],
    /** `prepareReview` wykonane (wymaga firm i kart - wołane przez stronę po ich wczytaniu). */
    reviewPrepared: false,
    errorMessage: null as string | null,
    savingTransactions: false,
    savingPurchases: false,
    lastTransactionSaveSummary: null as ImportSaveSummary | null,
    lastPurchaseSaveSummary: null as ImportSaveSummary | null,
    _pollTimer: null as ReturnType<typeof setTimeout> | null,
    _pollStartedAt: 0,
  }),

  getters: {
    isBusy: state => state.status === 'uploading' || state.status === 'polling',
    isReady: state => state.status === 'ready',
  },

  actions: {
    clearImport() {
      if (this._pollTimer) {
        clearTimeout(this._pollTimer);
        this._pollTimer = null;
      }
      this.status = 'idle';
      this.jobId = null;
      this.fileName = null;
      this.importResult = null;
      this.transactionRows = [];
      this.purchaseRows = [];
      this.reviewPrepared = false;
      this.errorMessage = null;
      this.lastTransactionSaveSummary = null;
      this.lastPurchaseSaveSummary = null;
    },

    applyImportResult(result: BankCsvImportResponse) {
      this.importResult = result;
      this.transactionRows = mapTransactionRows(result.transactions);
      this.purchaseRows = mapPurchaseRows(result.purchases);
      this.reviewPrepared = false;
      this.status = 'ready';
    },

    /**
     * Raz po wczytaniu: nowe wiersze wymagające uwagi (bez kategorii / firma „Inne” / bez karty) trafiają do
     * „Do sprawdzenia”, pozostałe nowe są od razu zaznaczone do zapisu.
     */
    prepareReview(otherFirmId: number | null, cardIds: number[]) {
      if (this.reviewPrepared) return;
      for (const row of this.transactionRows) {
        if (row.exists) continue;
        row.review = transactionNeedsReview(row, otherFirmId);
        row.selected = !row.review;
      }
      for (const row of this.purchaseRows) {
        if (row.exists) continue;
        row.review = purchaseNeedsReview(row, otherFirmId, cardIds);
        row.selected = !row.review;
      }
      this.reviewPrepared = true;
    },

    /** „Dalej” w karcie do sprawdzenia: wiersz przechodzi do „Gotowe do zapisu” (zaznaczony). */
    confirmRow(row: BankTransactionImportRow | PurchaseImportRow) {
      row.review = false;
      row.selected = true;
    },

    /** „Pomiń - nie importuj”: wiersz przechodzi do „Gotowe” odznaczony (można go zaznaczyć z powrotem). */
    skipRow(row: BankTransactionImportRow | PurchaseImportRow) {
      row.review = false;
      row.selected = false;
      row.saveError = null;
    },

    async startImport(file: File) {
      if (this.isBusy) return;

      this.clearImport();
      this.status = 'uploading';
      this.fileName = file.name;

      try {
        const jobId = await startCsvImportJob(file);
        this.jobId = jobId;
        this.status = 'polling';
        this._pollStartedAt = Date.now();
        await this.pollUntilReady(jobId);
      } catch {
        this.status = 'error';
        this.errorMessage = this.errorMessage ?? 'Nie udało się wysłać pliku CSV.';
        throw new Error(this.errorMessage);
      }
    },

    async pollUntilReady(jobId: string): Promise<void> {
      if (Date.now() - this._pollStartedAt > POLL_TIMEOUT_MS) {
        this.status = 'error';
        this.errorMessage = 'Przekroczono czas oczekiwania na wynik importu.';
        throw new Error(this.errorMessage);
      }

      try {
        const result = await fetchCsvImportJob(jobId);

        if (result.status === 'pending') {
          await new Promise<void>(resolve => {
            this._pollTimer = setTimeout(() => {
              this._pollTimer = null;
              resolve();
            }, POLL_INTERVAL_MS);
          });
          return this.pollUntilReady(jobId);
        }

        this.applyImportResult(result.data);
        void queryClient.invalidateQueries({ queryKey: financeKeys.csvImport.all() });
      } catch {
        this.status = 'error';
        this.errorMessage = 'Błąd podczas pobierania wyniku importu.';
        throw new Error(this.errorMessage);
      }
    },

    /** Zapis transakcji: domyślnie zaznaczone z „Gotowe”, albo podane wiersze („Ponów”). */
    async saveTransactions(only?: BankTransactionImportRow[]): Promise<ImportSaveSummary> {
      const rows = (only ?? this.transactionRows.filter(r => r.selected && !r.review)).filter(r => !r.exists);
      const summary: ImportSaveSummary = { saved: 0, failed: 0, errors: [] };
      if (rows.length === 0) return summary;

      this.savingTransactions = true;
      try {
        for (const row of rows) {
          const blocking = transactionBlockingIssue(row);
          if (blocking) {
            row.saveError = blocking;
            row.review = true;
            summary.failed += 1;
            summary.errors.push(blocking);
            continue;
          }
          const payload: BankTransactionCreatePayload = {
            idFirm: row.idFirm,
            idUser: row.idUser,
            description: row.description ?? '',
            transactionDate: moment(row.transactionDate).format('YYYY-MM-DD'),
            amount: String(row.amount),
            transactionCategory: row.transactionCategory!,
            transactionLabel: row.transactionLabel ?? [],
            purchaseId: null,
          };
          try {
            await createTransaction(payload);
            Object.assign(row, { exists: true, savedNow: true, selected: false, review: false, saveError: null });
            summary.saved += 1;
          } catch (err) {
            const msg = errorText(err);
            Object.assign(row, { saveError: msg, review: true });
            summary.failed += 1;
            summary.errors.push(msg);
          }
        }
      } finally {
        this.savingTransactions = false;
        this.lastTransactionSaveSummary = summary;
        void queryClient.invalidateQueries({ queryKey: financeKeys.transactions.all() });
      }
      return summary;
    },

    /** Zapis zakupów kartą: domyślnie zaznaczone z „Gotowe”, albo podane wiersze („Ponów”). */
    async savePurchases(cardIds: number[], only?: PurchaseImportRow[]): Promise<ImportSaveSummary> {
      const rows = (only ?? this.purchaseRows.filter(r => r.selected && !r.review)).filter(r => !r.exists);
      const summary: ImportSaveSummary = { saved: 0, failed: 0, errors: [] };
      if (rows.length === 0) return summary;

      this.savingPurchases = true;
      try {
        for (const row of rows) {
          const blocking = purchaseBlockingIssue(row, cardIds);
          if (blocking) {
            row.saveError = blocking;
            row.review = true;
            summary.failed += 1;
            summary.errors.push(blocking);
            continue;
          }
          const purchase: Purchase = {
            id: 0,
            idCard: row.idCard,
            idFirm: row.idFirm,
            idUser: row.idUser,
            name: row.name,
            purchaseDate: moment(row.purchaseDate).toDate(),
            amount: Number(row.amount),
            // Termin płatności wylicza backend na podstawie karty i daty zakupu.
            paymentDeadline: null,
            paymentDate: null,
            paymentStatus: PaymentStatus.TO_PAY,
            otherInfo: row.otherInfo ?? '',
            idLoan: null,
            idLoanInstallment: null,
            idFeeInstallment: null,
          };
          try {
            await createPurchase(purchase);
            Object.assign(row, { exists: true, savedNow: true, selected: false, review: false, saveError: null });
            summary.saved += 1;
          } catch (err) {
            const msg = errorText(err);
            Object.assign(row, { saveError: msg, review: true });
            summary.failed += 1;
            summary.errors.push(msg);
          }
        }
      } finally {
        this.savingPurchases = false;
        this.lastPurchaseSaveSummary = summary;
        void queryClient.invalidateQueries({ queryKey: financeKeys.purchases.all() });
      }
      return summary;
    },
  },
});
