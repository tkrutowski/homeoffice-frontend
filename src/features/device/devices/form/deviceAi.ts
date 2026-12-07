import moment from 'moment';
import type { Device } from '@/features/device/devices/types';
import type { ParsedDevice, ParsedDeviceFieldName } from '@/features/device/devices/api/deviceParseApi';
import type { ParamRow } from '@/features/device/devices/form/deviceParams';
import { UtilsService } from '@/service/UtilsService';

export type AiField = Exclude<ParsedDeviceFieldName, 'warrantyMonths'>;

export interface AiRow {
  id: string;
  /** Pole formularza albo `null` dla parametru. */
  field: AiField | null;
  label: string;
  /** Wartość do wstawienia (daty `YYYY-MM-DD`, kwota z kropką). */
  value: string;
  shown: string;
  /** Dzisiejsza wartość w formularzu (pusta = brak). */
  old: string;
  note: string;
  source: string;
  group: 'new' | 'changed' | 'same';
}

const LABELS: Record<AiField, string> = {
  name: 'Nazwa',
  deviceType: 'Rodzaj',
  firm: 'Sklep',
  purchaseDate: 'Data zakupu',
  purchaseAmount: 'Kwota',
  warrantyEndDate: 'Gwarancja do',
  insuranceEndDate: 'Ubezpieczenie do',
};

const showDate = (date: Date | string | null) => (date ? moment(date).format('DD.MM.YYYY') : '');
const showMoney = (value: number | string) => UtilsService.formatCurrency(value) ?? '';

function show(field: AiField, value: string): string {
  if (field === 'purchaseAmount') return showMoney(value);
  if (field.endsWith('Date')) return showDate(value);
  return value;
}

/** Data zakupu nowego urządzenia to tylko podpowiedź „dziś” - traktujemy ją jak puste pole. */
function current(device: Device, field: AiField, isNew: boolean): string {
  switch (field) {
    case 'name':
      return device.name.trim();
    case 'deviceType':
      return device.deviceType?.name ?? '';
    case 'firm':
      return device.firm?.name ?? '';
    case 'purchaseDate':
      return isNew ? '' : showDate(device.purchaseDate);
    case 'purchaseAmount':
      return device.purchaseAmount > 0 ? showMoney(device.purchaseAmount) : '';
    default:
      return showDate(device[field]);
  }
}

const groupOf = (old: string, shown: string): AiRow['group'] => {
  if (!old) return 'new';
  return UtilsService.matchKey(old) === UtilsService.matchKey(shown) ? 'same' : 'changed';
};

export function buildAiRows(
  parsed: ParsedDevice,
  device: Device,
  params: ParamRow[],
  isNew: boolean,
  known: { types: string[]; firms: string[] }
): AiRow[] {
  const read = new Map(parsed.fields.map(f => [f.field, f]));
  const rows: AiRow[] = [];

  const add = (field: AiField, value: string, source: string, note = '') => {
    const old = current(device, field, isNew);
    const shown = show(field, value);
    rows.push({
      id: field,
      field,
      label: LABELS[field],
      value,
      shown,
      old,
      note,
      source,
      group: groupOf(old, shown),
    });
  };

  for (const { field, value, source } of parsed.fields) {
    if (field === 'warrantyMonths') continue;
    let note = '';
    const list = field === 'deviceType' ? known.types : field === 'firm' ? known.firms : null;
    if (list) {
      const match = list.find(name => UtilsService.matchKey(name) === UtilsService.matchKey(value));
      note = match ? 'jest w bazie' : 'nowy w bazie';
      add(field, match ?? value, source, note);
    } else add(field, value, source);
  }

  // Sam okres gwarancji - liczymy datę od zakupu (odczytanego albo z formularza).
  const months = read.get('warrantyMonths');
  if (months && !read.has('warrantyEndDate')) {
    const base = read.get('purchaseDate')?.value ?? device.purchaseDate;
    if (base) {
      const end = moment(base).add(Number(months.value), 'months').format('YYYY-MM-DD');
      add('warrantyEndDate', end, months.source, `${months.value} mies. od zakupu`);
    }
  }

  const existing = new Map(params.map(p => [UtilsService.matchKey(p.key), p.value.trim()]));
  const seen = new Set<string>();
  for (const { name, value, source } of parsed.params) {
    const key = UtilsService.matchKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    const old = existing.get(key) ?? '';
    rows.push({
      id: `param:${key}`,
      field: null,
      label: name,
      value,
      shown: value,
      old,
      note: '',
      source,
      group: groupOf(old, value),
    });
  }
  return rows;
}
