import { ColumnMapping, SuratJalanRecord, TabMappingConfig, VendorProfile } from '../types';
import { DEFAULT_LOG_SHEET_NAME, DEFAULT_SPREADSHEET_ID, DEFAULT_TARGET_GID } from './sheetMapper';

const PREFS_KEY = 'retur-blister-prefs-v2';
const VENDORS_KEY = 'retur-blister-vendors-v1';
const LOCAL_SJ_KEY = 'retur-blister-local-sj-v1';

export interface StoredPreferences {
  spreadsheetId: string;
  targetGid: number;
  sheetName?: string;
  headerRowIndex?: number;
  mapping?: ColumnMapping;
  enabledSheets?: string[];
  tabConfigs?: Record<string, TabMappingConfig>;
  logSheetName: string;
  companyName: string;
  warehouseLocation: string;
  defaultStaffSentul: string;
}

export function loadPreferences(): StoredPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
      return {
        spreadsheetId: parsed.spreadsheetId || DEFAULT_SPREADSHEET_ID,
        targetGid: parsed.targetGid ?? DEFAULT_TARGET_GID,
        sheetName: parsed.sheetName,
        headerRowIndex: parsed.headerRowIndex,
        mapping: parsed.mapping,
        enabledSheets: parsed.enabledSheets,
        tabConfigs: parsed.tabConfigs ?? {},
        logSheetName: parsed.logSheetName || DEFAULT_LOG_SHEET_NAME,
        companyName: parsed.companyName || 'Divisi Gudang & Produksi',
        warehouseLocation: parsed.warehouseLocation || 'Gudang Sentul',
        defaultStaffSentul: parsed.defaultStaffSentul || '',
      };
    }
  } catch {
    // ignore storage errors
  }

  return {
    spreadsheetId: DEFAULT_SPREADSHEET_ID,
    targetGid: DEFAULT_TARGET_GID,
    tabConfigs: {},
    logSheetName: DEFAULT_LOG_SHEET_NAME,
    companyName: 'Divisi Gudang & Produksi',
    warehouseLocation: 'Gudang Sentul',
    defaultStaffSentul: '',
  };
}

export function savePreferences(prefs: StoredPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function loadVendorProfiles(): Record<string, VendorProfile> {
  try {
    const raw = localStorage.getItem(VENDORS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, VendorProfile>;
  } catch {
    // ignore
  }
  return {};
}

export function saveVendorProfiles(profiles: Record<string, VendorProfile>): void {
  try {
    localStorage.setItem(VENDORS_KEY, JSON.stringify(profiles));
  } catch {
    // ignore
  }
}

export function loadLocalSuratJalan(): SuratJalanRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SJ_KEY);
    if (raw) return JSON.parse(raw) as SuratJalanRecord[];
  } catch {
    // ignore
  }
  return [];
}

export function saveLocalSuratJalan(records: SuratJalanRecord[]): void {
  try {
    localStorage.setItem(LOCAL_SJ_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}
