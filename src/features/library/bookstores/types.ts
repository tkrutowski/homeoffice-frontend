export interface Bookstore {
  id: number;
  name: string;
  url: string;
  /** Tylko z `GET /bookstore` (lista): moje pozycje stąd - przeczytane i czekające na półce. */
  readCount?: number | null;
  shelfCount?: number | null;
}
