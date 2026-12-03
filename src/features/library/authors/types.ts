export interface Author {
  id: number;
  firstName: string;
  lastName: string;
  /** Tylko z `GET /author` (lista): książki autora w katalogu i mój postęp (liczone po książkach). */
  bookCount?: number | null;
  readCount?: number | null;
  readNowCount?: number | null;
}
