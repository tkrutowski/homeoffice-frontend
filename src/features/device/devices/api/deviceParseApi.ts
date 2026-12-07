import httpCommon from '@/config/http-common';

export type ParsedDeviceFieldName =
  | 'name'
  | 'deviceType'
  | 'firm'
  | 'purchaseDate'
  | 'purchaseAmount'
  | 'warrantyEndDate'
  | 'warrantyMonths'
  | 'insuranceEndDate';

/** Propozycja odczytana przez AI: daty `YYYY-MM-DD`, kwota z kropką. */
export interface ParsedDevice {
  isDevice: boolean;
  fields: { field: ParsedDeviceFieldName; value: string; source: string }[];
  params: { name: string; value: string; source: string }[];
  notes: string[];
}

export interface DeviceParseSource {
  files: File[];
  text: string;
  /** Nazwy parametrów urządzenia - model użyje tych samych dla tych samych cech. */
  paramNames: string[];
}

export async function parseDevice({ files, text, paramNames }: DeviceParseSource): Promise<ParsedDevice> {
  const form = new FormData();
  files.forEach(file => form.append('files', file, file.name));
  if (text.trim()) form.append('text', text);
  if (paramNames.length) form.append('paramNames', paramNames.join('\n'));
  const response = await httpCommon.post<ParsedDevice>('/v1/devices/parse', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 5 * 60 * 1000,
  });
  return response.data;
}
