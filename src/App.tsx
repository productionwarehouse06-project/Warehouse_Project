import { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Menu, PlusCircle, AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import {
  AppView,
  BlisterEntry,
  ColumnMapping,
  ConfirmDialogState,
  MappingFieldKey,
  SpreadsheetMetadata,
  SuratJalanRecord,
  TabMappingConfig,
  VendorProfile,
} from './types';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/auth';
import {
  appendSheetRow,
  appendSheetRows,
  batchUpdateCells,
  createSheetTab,
  deleteSheetRow,
  ensureTrackingColumns,
  fetchSheetValues,
  fetchSpreadsheetMetadata,
  SheetsApiError,
} from './lib/sheetsApi';
import {
  autoDetectColumnMapping,
  DEFAULT_VENDORS,
  detectHeaderRowIndex,
  formatNumberId,
  formatSheetStatusForReturn,
  inferVendorFromSheetName,
  LOG_SHEET_HEADERS,
  parseBlisterEntries,
  parseSuratJalanLogRows,
  selectDefaultDataTabs,
} from './lib/sheetMapper';
import { getAllPhotoIds } from './lib/photoStore';
import {
  loadLocalSuratJalan,
  loadPreferences,
  loadVendorProfiles,
  saveLocalSuratJalan,
  savePreferences,
  saveVendorProfiles,
  StoredPreferences,
} from './lib/vendorStore';
import { GoogleSignInScreen } from './components/GoogleSignInScreen';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { InputRejectView, NewRejectInput } from './components/InputRejectView';
import { DataReturView } from './components/DataReturView';
import { SuratJalanView } from './components/SuratJalanView';
import { SettingsView } from './components/SettingsView';
import { ConfirmModal } from './components/ConfirmModal';
import { PrintSuratJalanModal } from './components/PrintSuratJalanModal';

interface LoadedTabData {
  sheetName: string;
  rawRows: string[][];
  headerRowIndex: number;
  mapping: ColumnMapping;
}

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Ringkasan Retur Blister',
  input: 'Input Reject Produksi',
  data: 'Data Detail Retur',
  'surat-jalan': 'Surat Jalan Retur',
  settings: 'Pengaturan & Pemetaan',
};

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [prefs, setPrefs] = useState<StoredPreferences>(() => loadPreferences());
  const [vendorProfiles, setVendorProfiles] = useState<Record<string, VendorProfile>>(() =>
    loadVendorProfiles()
  );
  const [localSJRecords, setLocalSJRecords] = useState<SuratJalanRecord[]>(() =>
    loadLocalSuratJalan()
  );

  const [metadata, setMetadata] = useState<SpreadsheetMetadata | null>(null);
  const [enabledSheets, setEnabledSheets] = useState<string[]>([]);
  const [loadedTabs, setLoadedTabs] = useState<Record<string, LoadedTabData>>({});
  const [settingsTabName, setSettingsTabName] = useState<string>('');
  const [sheetSJRecords, setSheetSJRecords] = useState<SuratJalanRecord[]>([]);
  const [photoIds, setPhotoIds] = useState<Set<string>>(new Set());

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [dataVendorFilter, setDataVendorFilter] = useState<string>('ALL');
  const [dataStatusFilter, setDataStatusFilter] = useState<'all' | 'pending' | 'partial' | 'returned'>('all');
  const [sjPrefillVendor, setSjPrefillVendor] = useState<string | undefined>(undefined);
  const [sjPrefillIds, setSjPrefillIds] = useState<string[] | undefined>(undefined);

  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [printRecord, setPrintRecord] = useState<SuratJalanRecord | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Refresh photo IDs from IndexedDB
  const refreshPhotoIds = useCallback(async () => {
    const ids = await getAllPhotoIds();
    setPhotoIds(ids);
  }, []);

  useEffect(() => {
    refreshPhotoIds();
  }, [refreshPhotoIds]);

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice('Sesi Google Anda berakhir. Silakan masuk kembali untuk mengakses spreadsheet.');
  }, []);

  // Load spreadsheet metadata + ALL enabled data tabs in parallel + Log_Surat_Jalan tab
  const loadSpreadsheet = useCallback(
    async (
      accessToken: string,
      targetPrefs: StoredPreferences,
      overrideEnabledSheets?: string[],
      forceAutoDetectTab?: string
    ) => {
      setIsLoadingData(true);
      setDataError(null);
      try {
        const meta = await fetchSpreadsheetMetadata(targetPrefs.spreadsheetId, accessToken);
        setMetadata(meta);

        const existingNonLogTitles = meta.sheets
          .filter(
            (s) =>
              s.title !== targetPrefs.logSheetName &&
              !s.title.toLowerCase().includes('pivot')
          )
          .map((s) => s.title);

        let chosenTabs: string[] = [];
        if (overrideEnabledSheets && overrideEnabledSheets.length > 0) {
          chosenTabs = overrideEnabledSheets.filter((name) =>
            existingNonLogTitles.includes(name)
          );
        } else if (targetPrefs.enabledSheets && targetPrefs.enabledSheets.length > 0) {
          chosenTabs = targetPrefs.enabledSheets.filter((name) =>
            existingNonLogTitles.includes(name)
          );
          // Also auto-include any newly discovered UNION/PCM/Blister/Retur data tab (skipping pivot tabs)
          const autoDetected = selectDefaultDataTabs(
            meta.sheets,
            targetPrefs.targetGid,
            targetPrefs.logSheetName
          );
          for (const autoName of autoDetected) {
            if (
              !chosenTabs.includes(autoName) &&
              (autoName.toLowerCase().includes('union') ||
                autoName.toLowerCase().includes('pcm') ||
                (autoName.toLowerCase().includes('retur') && !autoName.toLowerCase().includes('pivot')))
            ) {
              chosenTabs.push(autoName);
            }
          }
        }

        if (chosenTabs.length === 0) {
          chosenTabs = selectDefaultDataTabs(
            meta.sheets,
            targetPrefs.targetGid,
            targetPrefs.logSheetName
          );
        }

        if (chosenTabs.length === 0) {
          setDataError('Spreadsheet tidak memiliki tab lembar kerja.');
          setIsLoadingData(false);
          return;
        }

        setEnabledSheets(chosenTabs);

        // Fetch all enabled tabs in parallel
        const tabResults = await Promise.all(
          chosenTabs.map(async (tabTitle) => {
            const rows = await fetchSheetValues(
              targetPrefs.spreadsheetId,
              tabTitle,
              accessToken
            );
            return { tabTitle, rows };
          })
        );

        const nextTabConfigs: Record<string, TabMappingConfig> = {
          ...(targetPrefs.tabConfigs ?? {}),
        };
        const nextLoaded: Record<string, LoadedTabData> = {};

        for (const { tabTitle, rows } of tabResults) {
          const savedConfig = nextTabConfigs[tabTitle];
          const shouldAuto =
            forceAutoDetectTab === tabTitle ||
            forceAutoDetectTab === '__ALL__' ||
            !savedConfig;

          const legacySaved =
            !savedConfig &&
            targetPrefs.sheetName === tabTitle &&
            targetPrefs.headerRowIndex !== undefined &&
            targetPrefs.mapping &&
            Object.keys(targetPrefs.mapping).length > 0;

          const headerIdx = shouldAuto
            ? legacySaved
              ? targetPrefs.headerRowIndex!
              : detectHeaderRowIndex(rows)
            : savedConfig.headerRowIndex;

          const headerRow = rows[headerIdx] ?? [];
          const resolvedMapping = shouldAuto
            ? legacySaved
              ? targetPrefs.mapping!
              : autoDetectColumnMapping(headerRow)
            : savedConfig.mapping;

          nextTabConfigs[tabTitle] = {
            headerRowIndex: headerIdx,
            mapping: resolvedMapping,
          };

          nextLoaded[tabTitle] = {
            sheetName: tabTitle,
            rawRows: rows,
            headerRowIndex: headerIdx,
            mapping: resolvedMapping,
          };
        }

        setLoadedTabs(nextLoaded);
        setSettingsTabName((prev) =>
          prev && chosenTabs.includes(prev) ? prev : chosenTabs[0]
        );

        const updatedPrefs: StoredPreferences = {
          ...targetPrefs,
          enabledSheets: chosenTabs,
          tabConfigs: nextTabConfigs,
          sheetName: chosenTabs[0],
        };
        setPrefs(updatedPrefs);
        savePreferences(updatedPrefs);

        // Fetch Log_Surat_Jalan if tab exists
        const hasLogTab = meta.sheets.some((s) => s.title === targetPrefs.logSheetName);
        if (hasLogTab) {
          const logRows = await fetchSheetValues(
            targetPrefs.spreadsheetId,
            targetPrefs.logSheetName,
            accessToken,
            'A1:O2000'
          );
          setSheetSJRecords(parseSuratJalanLogRows(logRows));
        } else {
          setSheetSJRecords([]);
        }
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        const msg =
          err instanceof SheetsApiError && err.status === 403
            ? 'Akun Google ini tidak memiliki akses ke spreadsheet tersebut. Pastikan file sudah dibagikan ke email Anda atau ganti link spreadsheet di menu Pengaturan.'
            : err instanceof SheetsApiError && err.status === 404
            ? 'Spreadsheet tidak ditemukan. Periksa kembali link atau ID spreadsheet di menu Pengaturan.'
            : err instanceof Error
            ? err.message
            : 'Gagal memuat data Google Sheets.';
        setDataError(msg);
      } finally {
        setIsLoadingData(false);
      }
    },
    [handleUnauthorized]
  );

  // Initial fetch after sign-in
  useEffect(() => {
    if (token && !needsAuth) {
      loadSpreadsheet(token, prefs);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, needsAuth]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setToken(res.accessToken);
      setNeedsAuth(false);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthNotice(
          'Jendela masuk Google ditutup sebelum selesai. Klik tombol "Sign in with Google" lagi untuk melanjutkan.'
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthNotice(
          'Pop-up masuk Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthNotice(
          'Domain aplikasi ini belum diizinkan untuk login Google. Hubungi admin atau buka aplikasi dari tautan preview yang terdaftar.'
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthNotice(
          'Koneksi jaringan terputus saat mencoba masuk. Periksa internet Anda lalu coba lagi.'
        );
      } else {
        console.error('Login error:', err);
        setAuthNotice(
          'Gagal masuk dengan Google. Pastikan pop-up diizinkan lalu coba kembali.'
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setMetadata(null);
    setLoadedTabs({});
    setEnabledSheets([]);
  };

  // Combine entries across ALL enabled tabs (PCM + Retur Blister Union + others)
  const { entries, tabRowCounts } = useMemo(() => {
    const combined: BlisterEntry[] = [];
    const counts: Record<string, number> = {};

    for (const tabName of enabledSheets) {
      const tab = loadedTabs[tabName];
      if (!tab || tab.rawRows.length === 0) {
        counts[tabName] = 0;
        continue;
      }
      const parsed = parseBlisterEntries(
        tab.rawRows,
        tab.headerRowIndex,
        tab.mapping,
        photoIds,
        tabName
      );
      counts[tabName] = parsed.length;
      combined.push(...parsed);
    }

    return { entries: combined, tabRowCounts: counts };
  }, [enabledSheets, loadedTabs, photoIds]);

  const activeSettingsTab = loadedTabs[settingsTabName] ?? loadedTabs[enabledSheets[0]];

  const allSuratJalanRecords = useMemo(() => {
    const sheetNos = new Set(sheetSJRecords.map((r) => r.nomorSJ));
    const merged = [
      ...sheetSJRecords,
      ...localSJRecords.filter((r) => !sheetNos.has(r.nomorSJ)),
    ];
    return merged.sort((a, b) => (b.createdAt || b.tanggal).localeCompare(a.createdAt || a.tanggal));
  }, [sheetSJRecords, localSJRecords]);

  const detectedVendors = useMemo(() => {
    const set = new Set<string>(DEFAULT_VENDORS);
    for (const e of entries) {
      if (e.vendor && e.vendor !== 'Belum Ditentukan') set.add(e.vendor);
    }
    return Array.from(set);
  }, [entries]);

  const pendingRowCount = useMemo(
    () => entries.filter((e) => e.qtyRemaining > 0).length,
    [entries]
  );

  const hasMissingRequiredMapping = useMemo(() => {
    return enabledSheets.some((tabName) => {
      const tab = loadedTabs[tabName];
      if (!tab || tab.rawRows.length === 0) return false;
      const m = tab.mapping;
      const vendorKnownFromTab = Boolean(inferVendorFromSheetName(tabName));
      return (
        (!vendorKnownFromTab && m.vendor === undefined && m.status === undefined) ||
        (m.itemName === undefined && m.batch === undefined) ||
        m.qty === undefined
      );
    });
  }, [enabledSheets, loadedTabs]);

  const logSheetExists = Boolean(
    metadata?.sheets.some((s) => s.title === prefs.logSheetName)
  );

  // Pick the best target tab for a given vendor (e.g. UNION -> "REKAP BLISTER UNION", PCM -> "REKAP BLISTER RETUR")
  const resolveTargetTabForVendor = (vendor: string): string | undefined => {
    const vl = vendor.toLowerCase();
    if (vl.includes('union')) {
      const unionTab = enabledSheets.find((name) => name.toLowerCase().includes('union'));
      if (unionTab) return unionTab;
    }
    if (vl.includes('pcm')) {
      const pcmTab = enabledSheets.find((name) => name.toLowerCase().includes('pcm'));
      if (pcmTab) return pcmTab;
      const nonUnionRetur = enabledSheets.find(
        (name) =>
          !name.toLowerCase().includes('union') &&
          !name.toLowerCase().includes('pivot') &&
          name.toLowerCase().includes('retur')
      );
      if (nonUnionRetur) return nonUnionRetur;
    }
    return enabledSheets[0];
  };

  // Helper to persist per-tab mapping changes
  const updateTabMappingConfig = (
    tabName: string,
    headerIdx: number,
    nextMapping: ColumnMapping
  ) => {
    setLoadedTabs((prev) => {
      const cur = prev[tabName];
      if (!cur) return prev;
      return {
        ...prev,
        [tabName]: { ...cur, headerRowIndex: headerIdx, mapping: nextMapping },
      };
    });

    const nextTabConfigs = {
      ...(prefs.tabConfigs ?? {}),
      [tabName]: { headerRowIndex: headerIdx, mapping: nextMapping },
    };
    const nextPrefs = { ...prefs, tabConfigs: nextTabConfigs };
    setPrefs(nextPrefs);
    savePreferences(nextPrefs);
  };

  // Action: submit new reject rows (one row per active reason) routed to matching vendor tab
  const handleSubmitReject = (input: NewRejectInput) => {
    if (!token) return;
    if (input.items.length === 0) return;
    const targetTabName = resolveTargetTabForVendor(input.vendor);
    if (!targetTabName) return;
    const targetTab = loadedTabs[targetTabName];
    if (!targetTab) return;

    const totalQty = input.items.reduce((acc, item) => acc + item.qty, 0);
    const reasonSummary = input.items
      .map((item) => `${item.reason}: ${formatNumberId(item.qty)}`)
      .join(', ');

    setConfirmState({
      isOpen: true,
      title: 'Simpan Data Reject ke Google Sheets?',
      description: `${input.items.length} baris reject baru akan ditambahkan sekaligus ke tab "${targetTabName}".`,
      details: [
        `Vendor: ${input.vendor}`,
        `Nomor Lot: ${input.batch}`,
        `Tanggal Dibawa ke Sentul: ${input.tanggal}`,
        `Tanggal Cuci Blister: ${input.washDate || '-'}`,
        `Rincian (${input.items.length} baris): ${reasonSummary}`,
        `Total Qty Reject: ${formatNumberId(totalQty)}`,
        `Status awal: BELUM DIRETUR`,
        `Staff Input: ${input.pic || '-'}`,
      ],
      confirmLabel:
        input.items.length > 1
          ? `Ya, Tambahkan ${input.items.length} Baris`
          : 'Ya, Tambahkan ke Sheet',
      onConfirm: async () => {
        try {
          let tabMap = { ...targetTab.mapping };
          const headers = targetTab.rawRows[targetTab.headerRowIndex] ?? [];
          let nextColIdx = headers.length;
          const colsToCreate: Array<{ colIndex: number; label: string }> = [];

          if (tabMap.tanggal === undefined) {
            tabMap.tanggal = nextColIdx;
            colsToCreate.push({ colIndex: nextColIdx, label: 'Tanggal' });
            nextColIdx += 1;
          }
          if (input.washDate && tabMap.washDate === undefined) {
            tabMap.washDate = nextColIdx;
            colsToCreate.push({ colIndex: nextColIdx, label: 'Tanggal Cuci Blister' });
            nextColIdx += 1;
          }

          if (colsToCreate.length > 0) {
            await ensureTrackingColumns(
              prefs.spreadsheetId,
              targetTabName,
              targetTab.headerRowIndex + 1,
              colsToCreate,
              token
            );
            updateTabMappingConfig(targetTabName, targetTab.headerRowIndex, tabMap);
          }

          const headerLen = headers.length;
          const maxMappedIdx = Math.max(
            headerLen - 1,
            ...Object.values(tabMap).filter((v): v is number => v !== undefined),
            0
          );

          const rowsToAppend: (string | number)[][] = input.items.map((item) => {
            const rowValues: (string | number)[] = new Array(maxMappedIdx + 1).fill('');

            const put = (key: MappingFieldKey, val: string | number) => {
              const idx = tabMap[key];
              if (idx !== undefined && idx >= 0) {
                rowValues[idx] = val;
              }
            };

            put('tanggal', input.tanggal);
            if (input.washDate) {
              put('washDate', input.washDate);
            }
            put('vendor', input.vendor);
            // Write Nomor Lot to batch column; if sheet only maps itemName instead of batch, write there so data is never lost
            if (tabMap.batch !== undefined) {
              put('batch', input.batch);
            } else if (tabMap.itemName !== undefined) {
              put('itemName', input.batch);
            }
            put('qty', item.qty);
            put('reason', item.reason);
            put('notes', input.notes);
            put('pic', input.pic);
            put('qtyReturned', 0);
            put('status', 'BELUM DIRETUR');

            return rowValues;
          });

          await appendSheetRows(
            prefs.spreadsheetId,
            targetTabName,
            rowsToAppend,
            token
          );

          showToast(
            'success',
            `${input.items.length} detail alasan reject Lot ${input.batch} (total ${formatNumberId(totalQty)}) ditambahkan ke tab "${targetTabName}".`
          );
          await loadSpreadsheet(token, prefs, enabledSheets);
          setActiveView('dashboard');
        } catch (err) {
          if (err instanceof SheetsApiError && err.status === 401) {
            handleUnauthorized();
            return;
          }
          showToast(
            'error',
            err instanceof Error ? err.message : 'Gagal menyimpan data ke Google Sheets.'
          );
        }
      },
    });
  };

  // Helper to ensure tracking columns exist on a specific tab
  const addMissingTrackingColumnsForTab = async (tabName: string): Promise<ColumnMapping> => {
    const tab = loadedTabs[tabName];
    if (!token || !tab) return {};

    const needed: Array<{ key: MappingFieldKey; label: string }> = [
      { key: 'tanggal', label: 'Tanggal' },
      { key: 'qtyReturned', label: 'Qty Sudah Retur' },
      { key: 'status', label: 'Status Retur' },
      { key: 'suratJalanNo', label: 'No. Surat Jalan' },
      { key: 'returnedDate', label: 'Tanggal Retur' },
    ];

    const headers = tab.rawRows[tab.headerRowIndex] ?? [];
    let nextColIdx = headers.length;
    const toAdd: Array<{ colIndex: number; label: string }> = [];
    const nextMapping: ColumnMapping = { ...tab.mapping };

    for (const col of needed) {
      if (nextMapping[col.key] === undefined) {
        nextMapping[col.key] = nextColIdx;
        toAdd.push({ colIndex: nextColIdx, label: col.label });
        nextColIdx += 1;
      }
    }

    if (toAdd.length > 0) {
      await ensureTrackingColumns(
        prefs.spreadsheetId,
        tabName,
        tab.headerRowIndex + 1,
        toAdd,
        token
      );
      updateTabMappingConfig(tabName, tab.headerRowIndex, nextMapping);
    }

    return nextMapping;
  };

  // Action: issue Surat Jalan (updates each item inside its exact source tab + logs SJ)
  const handleIssueSuratJalan = (record: SuratJalanRecord) => {
    if (!token || enabledSheets.length === 0) return;

    const affectedTabs = Array.from(
      new Set(
        record.items
          .map((item) => item.sheetName)
          .filter((name): name is string => Boolean(name))
      )
    );
    const doneStatusLabel = formatSheetStatusForReturn(record.vendor, true);

    const details = [
      `No. Surat Jalan: ${record.nomorSJ}`,
      `Vendor: ${record.vendor}`,
      `Jumlah barang: ${record.totalItems} baris (${formatNumberId(record.totalQty)} total)`,
      `Status yang diselesaikan diubah menjadi "${doneStatusLabel}" (retur sebagian tetap "Ke Sentul" dengan Qty Sudah Retur).`,
      `Memperbarui baris pada tab: ${affectedTabs.map((t) => `"${t}"`).join(', ')}.`,
      logSheetExists
        ? `Menyimpan riwayat ke tab "${prefs.logSheetName}".`
        : `Tab "${prefs.logSheetName}" akan dibuat otomatis untuk menyimpan riwayat surat jalan.`,
    ];

    setConfirmState({
      isOpen: true,
      title: 'Simpan & Terbitkan Surat Jalan?',
      description:
        'Tindakan ini akan memperbarui status retur pada baris yang dipilih di Google Sheets dan mencatat dokumen surat jalan baru.',
      details,
      confirmLabel: 'Simpan & Cetak',
      onConfirm: async () => {
        try {
          // Ensure tracking columns exist on every affected tab
          const activeMappings: Record<string, ColumnMapping> = {};
          for (const tName of affectedTabs) {
            activeMappings[tName] = await addMissingTrackingColumnsForTab(tName);
          }

          const entryMap = new Map(entries.map((e) => [e.id, e]));
          const updates: Array<{
            sheetName: string;
            rowNumber: number;
            colIndex: number;
            value: string | number;
          }> = [];

          for (const item of record.items) {
            const orig = entryMap.get(item.entryId);
            if (!orig) continue;
            const tabMap = activeMappings[orig.sheetName] ?? loadedTabs[orig.sheetName]?.mapping ?? {};

            const newReturned = Math.min(orig.qty, orig.qtyReturned + item.qtySent);
            const newStatus = formatSheetStatusForReturn(
              orig.vendor,
              newReturned >= orig.qty
            );
            const mergedSJ = orig.suratJalanNo
              ? orig.suratJalanNo.includes(record.nomorSJ)
                ? orig.suratJalanNo
                : `${orig.suratJalanNo}, ${record.nomorSJ}`
              : record.nomorSJ;

            if (tabMap.qtyReturned !== undefined) {
              updates.push({
                sheetName: orig.sheetName,
                rowNumber: orig.rowNumber,
                colIndex: tabMap.qtyReturned,
                value: newReturned,
              });
            }
            if (tabMap.status !== undefined) {
              updates.push({
                sheetName: orig.sheetName,
                rowNumber: orig.rowNumber,
                colIndex: tabMap.status,
                value: newStatus,
              });
            }
            if (tabMap.suratJalanNo !== undefined) {
              updates.push({
                sheetName: orig.sheetName,
                rowNumber: orig.rowNumber,
                colIndex: tabMap.suratJalanNo,
                value: mergedSJ,
              });
            }
            if (tabMap.returnedDate !== undefined) {
              updates.push({
                sheetName: orig.sheetName,
                rowNumber: orig.rowNumber,
                colIndex: tabMap.returnedDate,
                value: record.tanggal,
              });
            }
          }

          await batchUpdateCells(prefs.spreadsheetId, updates, token);

          if (!logSheetExists) {
            await createSheetTab(
              prefs.spreadsheetId,
              prefs.logSheetName,
              LOG_SHEET_HEADERS,
              token
            );
          }

          await appendSheetRow(
            prefs.spreadsheetId,
            prefs.logSheetName,
            [
              record.nomorSJ,
              record.tanggal,
              record.vendor,
              record.totalItems,
              record.totalQty,
              record.staffSentul,
              record.driverOrCourier,
              record.vehiclePlate,
              record.adminName,
              record.notes,
              JSON.stringify(record.items),
              record.createdAt,
              record.poRef ?? '',
              record.signatureColumns ?? 2,
              record.recipientName ?? '',
            ],
            token
          );

          const nextLocal = [record, ...localSJRecords.filter((r) => r.nomorSJ !== record.nomorSJ)];
          setLocalSJRecords(nextLocal);
          saveLocalSuratJalan(nextLocal);

          setSjPrefillIds(undefined);
          showToast('success', `Surat jalan ${record.nomorSJ} tersimpan dan status retur diperbarui.`);
          setPrintRecord(record);
          await loadSpreadsheet(token, prefs, enabledSheets);
        } catch (err) {
          if (err instanceof SheetsApiError && err.status === 401) {
            handleUnauthorized();
            return;
          }
          showToast(
            'error',
            err instanceof Error ? err.message : 'Gagal memperbarui Google Sheets.'
          );
        }
      },
    });
  };

  // Action: cancel / undo Surat Jalan (reverts linked rows back to "Ke Sentul" / Perlu Diretur)
  const handleCancelSuratJalan = (record: SuratJalanRecord) => {
    if (!token) return;

    const entryMap = new Map(entries.map((e) => [e.id, e]));
    const matchedCount = record.items.filter((it) => {
      if (entryMap.has(it.entryId)) return true;
      if (it.sheetName && it.rowNumber > 0) {
        return entries.some(
          (e) => e.sheetName === it.sheetName && e.rowNumber === it.rowNumber
        );
      }
      return false;
    }).length;

    setConfirmState({
      isOpen: true,
      title: `Batalkan Surat Jalan ${record.nomorSJ}?`,
      description:
        'Tindakan ini akan mengembalikan status barang yang terkait menjadi "BELUM DIRETUR" di Google Sheets dan menghapus catatan surat jalan ini dari riwayat.',
      variant: 'danger',
      details: [
        `No. Surat Jalan: ${record.nomorSJ}`,
        `Vendor / Penerima: ${record.recipientName || record.vendor}`,
        `Total Qty: ${formatNumberId(record.totalQty)} (${record.totalItems} baris)`,
        `Baris di spreadsheet yang akan dikembalikan: ${matchedCount} baris`,
      ],
      confirmLabel: 'Ya, Batalkan & Kembalikan Data',
      onConfirm: async () => {
        try {
          const updates: Array<{
            sheetName: string;
            rowNumber: number;
            colIndex: number;
            value: string | number;
          }> = [];

          for (const item of record.items) {
            const orig =
              entryMap.get(item.entryId) ??
              (item.sheetName && item.rowNumber > 0
                ? entries.find(
                    (e) => e.sheetName === item.sheetName && e.rowNumber === item.rowNumber
                  )
                : undefined);

            if (!orig) continue;
            const tabMap = loadedTabs[orig.sheetName]?.mapping ?? {};
            const newReturned = Math.max(0, orig.qtyReturned - item.qtySent);
            const newStatus =
              newReturned >= orig.qty
                ? formatSheetStatusForReturn(orig.vendor, true)
                : 'BELUM DIRETUR';

            // Remove only this cancelled SJ number from comma-separated list
            const remainingSJs = orig.suratJalanNo
              ? orig.suratJalanNo
                  .split(',')
                  .map((s) => s.trim())
                  .filter((s) => s && s !== record.nomorSJ)
                  .join(', ')
              : '';

            if (tabMap.qtyReturned !== undefined) {
              updates.push({
                sheetName: orig.sheetName,
                rowNumber: orig.rowNumber,
                colIndex: tabMap.qtyReturned,
                value: newReturned,
              });
            }
            if (tabMap.status !== undefined) {
              updates.push({
                sheetName: orig.sheetName,
                rowNumber: orig.rowNumber,
                colIndex: tabMap.status,
                value: newStatus,
              });
            }
            if (tabMap.suratJalanNo !== undefined) {
              updates.push({
                sheetName: orig.sheetName,
                rowNumber: orig.rowNumber,
                colIndex: tabMap.suratJalanNo,
                value: remainingSJs,
              });
            }
            if (tabMap.returnedDate !== undefined && newReturned <= 0) {
              updates.push({
                sheetName: orig.sheetName,
                rowNumber: orig.rowNumber,
                colIndex: tabMap.returnedDate,
                value: '',
              });
            }
          }

          if (updates.length > 0) {
            await batchUpdateCells(prefs.spreadsheetId, updates, token);
          }

          // Cleanly delete matching row from Log_Surat_Jalan if present
          const logSheetMeta = metadata?.sheets.find(
            (s) => s.title === prefs.logSheetName
          );
          if (logSheetMeta) {
            const logColA = await fetchSheetValues(
              prefs.spreadsheetId,
              prefs.logSheetName,
              token,
              'A1:A2000'
            );
            let targetRowNum: number | undefined;
            for (let i = logColA.length - 1; i >= 1; i--) {
              if (String(logColA[i]?.[0] ?? '').trim() === record.nomorSJ.trim()) {
                targetRowNum = i + 1;
                break;
              }
            }
            if (targetRowNum) {
              await deleteSheetRow(
                prefs.spreadsheetId,
                logSheetMeta.sheetId,
                targetRowNum,
                token
              );
            }
          }

          const nextLocal = localSJRecords.filter((r) => r.nomorSJ !== record.nomorSJ);
          setLocalSJRecords(nextLocal);
          saveLocalSuratJalan(nextLocal);

          if (printRecord?.nomorSJ === record.nomorSJ) {
            setPrintRecord(null);
          }

          showToast(
            'success',
            `Surat jalan ${record.nomorSJ} dibatalkan. Data barang kembali berstatus BELUM DIRETUR.`
          );
          await loadSpreadsheet(token, prefs, enabledSheets);
        } catch (err) {
          if (err instanceof SheetsApiError && err.status === 401) {
            handleUnauthorized();
            return;
          }
          showToast(
            'error',
            err instanceof Error ? err.message : 'Gagal membatalkan surat jalan.'
          );
        }
      },
    });
  };

  // Action: create tracking columns on the currently selected Settings tab
  const handleSetupTrackingColumns = () => {
    if (!token || !activeSettingsTab) return;
    const targetName = activeSettingsTab.sheetName;
    setConfirmState({
      isOpen: true,
      title: 'Tambahkan Kolom Tanggal & Pelacakan?',
      description: `Akan menambahkan kolom "Tanggal", "Qty Sudah Retur", "Status Retur", "No. Surat Jalan", dan "Tanggal Retur" yang belum ada pada baris header tab "${targetName}".`,
      confirmLabel: 'Tambahkan Kolom',
      onConfirm: async () => {
        try {
          await addMissingTrackingColumnsForTab(targetName);
          await loadSpreadsheet(token, prefs, enabledSheets);
          showToast('success', `Kolom tanggal & pelacakan retur ditambahkan ke "${targetName}".`);
        } catch (err) {
          if (err instanceof SheetsApiError && err.status === 401) {
            handleUnauthorized();
            return;
          }
          showToast('error', err instanceof Error ? err.message : 'Gagal menambahkan kolom.');
        }
      },
    });
  };

  // Action: create Log_Surat_Jalan tab from Settings
  const handleCreateLogSheet = () => {
    if (!token) return;
    setConfirmState({
      isOpen: true,
      title: `Buat Tab "${prefs.logSheetName}"?`,
      description:
        'Akan menambahkan tab baru di Google Spreadsheet Anda untuk menyimpan riwayat semua surat jalan retur yang diterbitkan.',
      confirmLabel: 'Buat Tab',
      onConfirm: async () => {
        try {
          await createSheetTab(
            prefs.spreadsheetId,
            prefs.logSheetName,
            LOG_SHEET_HEADERS,
            token
          );
          await loadSpreadsheet(token, prefs, enabledSheets);
          showToast('success', `Tab "${prefs.logSheetName}" berhasil dibuat.`);
        } catch (err) {
          if (err instanceof SheetsApiError && err.status === 401) {
            handleUnauthorized();
            return;
          }
          showToast('error', err instanceof Error ? err.message : 'Gagal membuat tab riwayat.');
        }
      },
    });
  };

  const handleToggleEnabledSheet = (tabName: string) => {
    const isCurrentlyOn = enabledSheets.includes(tabName);
    if (isCurrentlyOn && enabledSheets.length <= 1) {
      showToast('error', 'Minimal 1 tab data harus tetap aktif.');
      return;
    }
    const nextTabs = isCurrentlyOn
      ? enabledSheets.filter((t) => t !== tabName)
      : [...enabledSheets, tabName];

    const nextPrefs = { ...prefs, enabledSheets: nextTabs };
    setPrefs(nextPrefs);
    savePreferences(nextPrefs);
    if (token) {
      loadSpreadsheet(token, nextPrefs, nextTabs);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600">Memeriksa sesi Google...</p>
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <GoogleSignInScreen
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          if (v === 'surat-jalan' && !sjPrefillVendor) {
            setSjPrefillIds(undefined);
          }
        }}
        userEmail={user?.email ?? ''}
        userName={user?.displayName ?? ''}
        spreadsheetTitle={metadata?.title ?? prefs.spreadsheetId}
        pendingCount={pendingRowCount}
        isLoading={isLoadingData}
        onRefresh={() => token && loadSpreadsheet(token, prefs, enabledSheets)}
        onSignOut={handleSignOut}
        isMobileOpen={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col no-print">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeView !== 'input' && (
              <button
                type="button"
                onClick={() => setActiveView('input')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Input Reject</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto space-y-5">
          {toast && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{toast.message}</span>
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="opacity-70 hover:opacity-100"
                aria-label="Tutup pesan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {dataError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-red-900">
                  Gagal memuat spreadsheet
                </h2>
                <p className="text-xs text-red-800 leading-relaxed">{dataError}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveView('settings')}
                  className="px-3.5 py-2 text-xs font-medium bg-white border border-red-300 text-red-900 rounded-lg hover:bg-red-50 whitespace-nowrap"
                >
                  Ubah Pengaturan
                </button>
                <button
                  type="button"
                  onClick={() => token && loadSpreadsheet(token, prefs, enabledSheets)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-red-700 text-white rounded-lg hover:bg-red-800 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Coba Lagi</span>
                </button>
              </div>
            </div>
          )}

          {isLoadingData && Object.keys(loadedTabs).length === 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeView === 'dashboard' && (
                <DashboardView
                  entries={entries}
                  suratJalanRecords={allSuratJalanRecords}
                  hasMissingRequiredMapping={hasMissingRequiredMapping}
                  onCreateSuratJalanForVendor={(v) => {
                    setSjPrefillVendor(v);
                    setSjPrefillIds(undefined);
                    setActiveView('surat-jalan');
                  }}
                  onGoToInput={() => setActiveView('input')}
                  onFilterDataByVendor={(v, status) => {
                    setDataVendorFilter(v);
                    setDataStatusFilter(status ?? 'all');
                    setActiveView('data');
                  }}
                  onGoToSettings={() => setActiveView('settings')}
                />
              )}

              {activeView === 'input' && (
                <InputRejectView
                  entries={entries}
                  defaultPic={user?.displayName ?? ''}
                  onSubmitReject={handleSubmitReject}
                  onGoToSuratJalan={(v) => {
                    setSjPrefillVendor(v);
                    setSjPrefillIds(undefined);
                    setActiveView('surat-jalan');
                  }}
                />
              )}

              {activeView === 'data' && (
                <DataReturView
                  entries={entries}
                  initialVendorFilter={dataVendorFilter}
                  initialStatusFilter={dataStatusFilter}
                  onCreateSuratJalanFromSelection={(vendor, ids) => {
                    setSjPrefillVendor(vendor);
                    setSjPrefillIds(ids);
                    setActiveView('surat-jalan');
                  }}
                  onPhotosChanged={refreshPhotoIds}
                />
              )}

              {activeView === 'surat-jalan' && (
                <SuratJalanView
                  entries={entries}
                  records={allSuratJalanRecords}
                  initialVendor={sjPrefillVendor}
                  initialSelectedEntryIds={sjPrefillIds}
                  defaultStaffSentul={prefs.defaultStaffSentul}
                  defaultAdminName={user?.displayName ?? ''}
                  onIssueSuratJalan={handleIssueSuratJalan}
                  onCancelSuratJalan={handleCancelSuratJalan}
                  onOpenPrintPreview={(rec) => setPrintRecord(rec)}
                />
              )}

              {activeView === 'settings' && (
                <SettingsView
                  metadata={metadata}
                  spreadsheetId={prefs.spreadsheetId}
                  enabledSheets={enabledSheets}
                  tabRowCounts={tabRowCounts}
                  sheetName={activeSettingsTab?.sheetName ?? ''}
                  headerRowIndex={activeSettingsTab?.headerRowIndex ?? 0}
                  rawRows={activeSettingsTab?.rawRows ?? []}
                  mapping={activeSettingsTab?.mapping ?? {}}
                  logSheetExists={logSheetExists}
                  logSheetName={prefs.logSheetName}
                  companyName={prefs.companyName}
                  warehouseLocation={prefs.warehouseLocation}
                  defaultStaffSentul={prefs.defaultStaffSentul}
                  detectedVendors={detectedVendors}
                  vendorProfiles={vendorProfiles}
                  onChangeSpreadsheet={(newId, gid) => {
                    const nextPrefs: StoredPreferences = {
                      ...prefs,
                      spreadsheetId: newId,
                      targetGid: gid ?? prefs.targetGid,
                      enabledSheets: undefined,
                      tabConfigs: {},
                      sheetName: undefined,
                      headerRowIndex: undefined,
                      mapping: undefined,
                    };
                    setPrefs(nextPrefs);
                    savePreferences(nextPrefs);
                    if (token) loadSpreadsheet(token, nextPrefs, undefined, '__ALL__');
                  }}
                  onToggleEnabledSheet={handleToggleEnabledSheet}
                  onSelectSheetTab={(tabName) => {
                    setSettingsTabName(tabName);
                  }}
                  onChangeHeaderRow={(idx) => {
                    if (!activeSettingsTab) return;
                    const nextMap = autoDetectColumnMapping(activeSettingsTab.rawRows[idx] ?? []);
                    updateTabMappingConfig(activeSettingsTab.sheetName, idx, nextMap);
                  }}
                  onChangeMapping={(nextMap) => {
                    if (!activeSettingsTab) return;
                    updateTabMappingConfig(
                      activeSettingsTab.sheetName,
                      activeSettingsTab.headerRowIndex,
                      nextMap
                    );
                  }}
                  onAutoDetectMapping={() => {
                    if (!activeSettingsTab) return;
                    const idx = detectHeaderRowIndex(activeSettingsTab.rawRows);
                    const nextMap = autoDetectColumnMapping(activeSettingsTab.rawRows[idx] ?? []);
                    updateTabMappingConfig(activeSettingsTab.sheetName, idx, nextMap);
                    showToast(
                      'success',
                      `Pemetaan kolom tab "${activeSettingsTab.sheetName}" dideteksi ulang otomatis.`
                    );
                  }}
                  onSetupTrackingColumns={handleSetupTrackingColumns}
                  onCreateLogSheet={handleCreateLogSheet}
                  onSaveGeneralSettings={(companyName, warehouseLocation, staffSentul) => {
                    const nextPrefs = {
                      ...prefs,
                      companyName,
                      warehouseLocation,
                      defaultStaffSentul: staffSentul,
                    };
                    setPrefs(nextPrefs);
                    savePreferences(nextPrefs);
                  }}
                  onSaveVendorProfile={(profile) => {
                    const next = { ...vendorProfiles, [profile.name]: profile };
                    setVendorProfiles(next);
                    saveVendorProfiles(next);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />

      <PrintSuratJalanModal
        record={printRecord}
        companyName={prefs.companyName}
        warehouseLocation={prefs.warehouseLocation}
        vendorProfile={printRecord ? vendorProfiles[printRecord.vendor] : undefined}
        onCancelSuratJalan={handleCancelSuratJalan}
        onClose={() => setPrintRecord(null)}
      />
    </div>
  );
}
