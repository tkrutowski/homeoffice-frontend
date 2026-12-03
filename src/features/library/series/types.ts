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
