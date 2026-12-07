/** Wiersz edytowanego parametru; `id` tylko dla Vue (kolejność i klucze listy). */
export interface ParamRow {
  id: number;
  key: string;
  value: string;
}

let sequence = 0;
export const paramRow = (key = '', value = ''): ParamRow => ({ id: ++sequence, key, value });

/** Linie „klucz: wartość” albo rozdzielone tabulatorem (tabela skopiowana ze strony sklepu). */
export function parseParamList(text: string): ParamRow[] {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .flatMap(line => {
      const match = line.match(/^([^\t]+)\t+(.*)$/) ?? line.match(/^([^:]+):\s*(.*)$/);
      return match ? [paramRow(match[1].trim(), match[2].trim())] : [];
    });
}

/** Nazwy parametrów, które występują więcej niż raz (zapis do mapy zgubiłby wartości). */
export function duplicateParamKeys(rows: ParamRow[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const { key } of rows) {
    const name = key.trim();
    if (!name) continue;
    if (seen.has(name)) duplicates.add(name);
    seen.add(name);
  }
  return [...duplicates];
}

/** Puste wiersze (bez nazwy) są pomijane. */
export const paramsToMap = (rows: ParamRow[]) =>
  new Map(rows.filter(r => r.key.trim()).map(r => [r.key.trim(), r.value.trim()]));
