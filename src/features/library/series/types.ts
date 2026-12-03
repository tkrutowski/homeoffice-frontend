/** Tom cyklu ze źródła, którego nie ma w katalogu (`GET /series/{id}/new-volumes`). */
export interface SeriesNewVolume {
  id: number;
  /** Host źródła, np. lubimyczytac.pl. */
  source: string;
  /** Strona książki - import przez `bookImportLocation`. */
  url: string;
  title: string;
  /** Tekst („9.5”) - nie parsować. */
  bookInSeriesNo: string | null;
  cover: string | null;
  authors: string | null;
  foundAt: string;
}

export interface Series {
  id: number;
  title: string;
  description: string;
  url: string;
  checkDate: Date | null;
  hasNewBooks: boolean;
  /** Tylko z `GET /series` (lista): książki cyklu w katalogu i mój postęp (liczone po książkach). */
  bookCount?: number | null;
  readCount?: number | null;
  readNowCount?: number | null;
}
