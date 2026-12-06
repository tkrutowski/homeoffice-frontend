import type {
  TransactionCategoryDto,
  TransactionLabelDto,
  TransactionType,
} from '@/features/finance/transactions/types';

export interface AsyncTaskStartResponse {
  jobId: string;
}

export interface BankTransactionImportDto {
  idFirm: number;
  idUser: number;
  description: string;
  transactionDate: string;
  amount: string;
  transactionType: TransactionType;
  transactionLabel: TransactionLabelDto[];
  transactionCategory?: TransactionCategoryDto | null;
  exists: boolean;
  balance: string;
}

export interface PurchaseImportDto {
  idCard: number;
  idFirm: number;
  idUser: number;
  name: string;
  purchaseDate: string;
  amount: string;
  otherInfo: string;
  exists: boolean;
}

export interface BankCsvImportResponse {
  totalProcessed: number;
  transactionCount: number;
  purchaseCount: number;
  duplicateCount: number;
  transactions: BankTransactionImportDto[];
  purchases: PurchaseImportDto[];
  errors: string[];
}

/** Stan wiersza na stronie importu (poza danymi z backendu). */
export interface ImportRowState {
  _rowKey: string;
  /** W „Do sprawdzenia” - ustalane raz po wczytaniu (`prepareReview`), „Dalej” / „Pomiń” zdejmuje. */
  review: boolean;
  /** Zaznaczony do zapisu. */
  selected: boolean;
  /** Zapisany w tym imporcie (`exists` = też true). */
  savedNow: boolean;
  /** Powód nieudanego zapisu - wiersz wraca do „Do sprawdzenia” jako niezapisany. */
  saveError: string | null;
}

export interface BankTransactionImportRow extends BankTransactionImportDto, ImportRowState {
  transactionCategory: TransactionCategoryDto | null;
}

export interface PurchaseImportRow extends PurchaseImportDto, ImportRowState {}

export type BankCsvImportStatus = 'idle' | 'uploading' | 'polling' | 'ready' | 'error';

export interface ImportSaveSummary {
  saved: number;
  failed: number;
  errors: string[];
}
