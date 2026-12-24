export type AppView = 'dashboard' | 'input' | 'data' | 'surat-jalan' | 'settings';

export type ReturnStatus = 'Perlu Diretur' | 'Retur Sebagian' | 'Sudah Diretur';

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheets: SheetTabInfo[];
}

export type MappingFieldKey =
  | 'tanggal'
  | 'washDate'
  | 'vendor'
  | 'itemName'
  | 'itemCode'
  | 'qty'
  | 'reason'
  | 'batch'
  | 'notes'
  | 'pic'
  | 'qtyReturned'
  | 'status'
  | 'suratJalanNo'
  | 'returnedDate';

export type ColumnMapping = Partial<Record<MappingFieldKey, number>>;

export interface TabMappingConfig {
  headerRowIndex: number;
  mapping: ColumnMapping;
}

export interface SheetConfig {
  spreadsheetId: string;
  targetGid: number;
  sheetName: string;
  headerRowIndex: number; // 0-indexed within fetched values array
  mapping: ColumnMapping;
  logSheetName: string;
}

export interface BlisterEntry {
  id: string;
  sheetName: string;
  rowNumber: number; // 1-indexed spreadsheet row number
  tanggal: string;
  washDate?: string;
  vendor: string;
  itemName: string;
  itemCode: string;
  qty: number;
  qtyReturned: number;
  qtyRemaining: number;
  reason: string;
  batch: string;
  notes: string;
  pic: string;
  status: ReturnStatus;
  suratJalanNo: string;
  returnedDate: string;
  rawRow: string[];
  hasLocalPhoto?: boolean;
}

export interface SuratJalanItem {
  entryId: string;
  sheetName?: string;
  rowNumber: number;
  tanggalReject: string;
  itemName: string;
  itemCode: string;
  reason: string;
  batch: string;
  qtyOriginal: number;
  qtySent: number;
  unit?: string;
  notes?: string;
  attachmentDetails?: string;
}

export interface SuratJalanRecord {
  id: string;
  nomorSJ: string;
  tanggal: string;
  vendor: string;
  recipientName?: string;
  poRef?: string;
  signatureColumns?: 2 | 3;
  driverOrCourier: string;
  vehiclePlate: string;
  staffSentul: string;
  adminName: string;
  notes: string;
  totalQty: number;
  totalItems: number;
  items: SuratJalanItem[];
  createdAt: string;
  source: 'sheet' | 'local';
  sheetRowNumber?: number;
}

export interface VendorProfile {
  name: string;
  address: string;
  picName: string;
  phone: string;
}

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'danger';
  onConfirm: () => Promise<void> | void;
}
