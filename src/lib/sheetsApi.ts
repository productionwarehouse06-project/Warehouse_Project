import { SpreadsheetMetadata } from '../types';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function requestSheets<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Gagal mengakses Google Sheets (HTTP ${res.status})`;
    try {
      const data = await res.json();
      if (data?.error?.message) {
        message = data.error.message;
      }
    } catch {
      // ignore JSON parse error
    }
    throw new SheetsApiError(message, res.status);
  }

  return (await res.json()) as T;
}

export function columnIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

function quoteSheetName(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  token: string
): Promise<SpreadsheetMetadata> {
  const url = `${SHEETS_BASE}/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets.properties(sheetId,title,gridProperties)`;

  const data = await requestSheets<{
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(url, token);

  return {
    spreadsheetId,
    title: data.properties?.title ?? 'Spreadsheet Retur Blister',
    sheets: (data.sheets ?? []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? 'Sheet1',
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function fetchSheetValues(
  spreadsheetId: string,
  sheetName: string,
  token: string,
  rangeSuffix = 'A1:AZ5000'
): Promise<string[][]> {
  const range = `${quoteSheetName(sheetName)}!${rangeSuffix}`;
  const url = `${SHEETS_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`;

  const data = await requestSheets<{ values?: string[][] }>(url, token);
  return data.values ?? [];
}

export async function appendSheetRows(
  spreadsheetId: string,
  sheetName: string,
  rows: (string | number)[][],
  token: string
): Promise<{ updatedRange?: string; rowNumber?: number }> {
  if (rows.length === 0) return {};
  const range = `${quoteSheetName(sheetName)}!A1`;
  const url = `${SHEETS_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const data = await requestSheets<{
    updates?: { updatedRange?: string };
  }>(url, token, {
    method: 'POST',
    body: JSON.stringify({
      values: rows,
    }),
  });

  const updatedRange = data.updates?.updatedRange;
  let rowNumber: number | undefined;
  if (updatedRange) {
    const match = updatedRange.match(/![A-Z]+(\d+)(?::[A-Z]+\d+)?$/);
    if (match) {
      rowNumber = parseInt(match[1], 10);
    }
  }
  return { updatedRange, rowNumber };
}

export async function appendSheetRow(
  spreadsheetId: string,
  sheetName: string,
  values: (string | number)[],
  token: string
): Promise<{ updatedRange?: string; rowNumber?: number }> {
  return appendSheetRows(spreadsheetId, sheetName, [values], token);
}

export async function batchUpdateCells(
  spreadsheetId: string,
  updates: Array<{ sheetName: string; rowNumber: number; colIndex: number; value: string | number }>,
  token: string
): Promise<void> {
  if (updates.length === 0) return;
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`;

  const data = updates.map((u) => {
    const colLetter = columnIndexToLetter(u.colIndex);
    return {
      range: `${quoteSheetName(u.sheetName)}!${colLetter}${u.rowNumber}`,
      values: [[u.value]],
    };
  });

  await requestSheets(url, token, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data,
    }),
  });
}

export async function createSheetTab(
  spreadsheetId: string,
  title: string,
  headers: string[],
  token: string
): Promise<void> {
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`;
  await requestSheets(url, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          addSheet: {
            properties: {
              title,
              gridProperties: {
                frozenRowCount: 1,
                rowCount: 1000,
                columnCount: Math.max(headers.length + 2, 12),
              },
            },
          },
        },
      ],
    }),
  });

  if (headers.length > 0) {
    const endCol = columnIndexToLetter(headers.length - 1);
    const range = `${quoteSheetName(title)}!A1:${endCol}1`;
    await requestSheets(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        range
      )}?valueInputOption=USER_ENTERED`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [headers] }),
      }
    );
  }
}

export async function ensureTrackingColumns(
  spreadsheetId: string,
  sheetName: string,
  headerRowNumber: number, // 1-indexed
  columnsToAdd: Array<{ colIndex: number; label: string }>,
  token: string
): Promise<void> {
  if (columnsToAdd.length === 0) return;
  await batchUpdateCells(
    spreadsheetId,
    columnsToAdd.map((col) => ({
      sheetName,
      rowNumber: headerRowNumber,
      colIndex: col.colIndex,
      value: col.label,
    })),
    token
  );
}

export async function deleteSheetRow(
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number, // 1-indexed
  token: string
): Promise<void> {
  if (rowNumber <= 1) return; // Never delete header row
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`;
  await requestSheets(url, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowNumber - 1,
              endIndex: rowNumber,
            },
          },
        },
      ],
    }),
  });
}
