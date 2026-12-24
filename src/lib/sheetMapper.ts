import {
  BlisterEntry,
  ColumnMapping,
  MappingFieldKey,
  ReturnStatus,
  SuratJalanItem,
  SuratJalanRecord,
} from '../types';

export const DEFAULT_SPREADSHEET_ID = '1i4Yjccz6qmBcsjYtGwKRT1FvL0wokC4VexF_1TxMcpI';
export const DEFAULT_TARGET_GID = 1712260425;
export const DEFAULT_LOG_SHEET_NAME = 'Log_Surat_Jalan';

export const LOG_SHEET_HEADERS = [
  'No. Surat Jalan',
  'Tanggal Kirim',
  'Vendor',
  'Total Item',
  'Total Qty',
  'Staff Gudang Sentul',
  'Supir / Kurir',
  'No. Polisi',
  'Admin',
  'Catatan',
  'Detail Item (JSON)',
  'Waktu Dibuat',
];

export const MAPPING_FIELDS: Array<{
  key: MappingFieldKey;
  label: string;
  required?: boolean;
  keywords: string[];
}> = [
  {
    key: 'washDate',
    label: 'Tanggal Cuci Blister',
    keywords: ['tanggal cuci blister', 'tgl cuci blister', 'tanggal cuci', 'tgl cuci', 'cuci blister', 'cuci', 'wash'],
  },
  {
    key: 'tanggal',
    label: 'Tanggal',
    keywords: ['tanggal', 'tgl', 'date', 'waktu', 'input'],
  },
  {
    key: 'vendor',
    label: 'Vendor / Supplier',
    required: true,
    keywords: [
      'nama vendor',
      'nama supplier',
      'vendor',
      'supplier',
      'suplier',
      'pemasok',
      'pabrik',
      'pabrikan',
      'produsen',
      'rekanan',
      'manufaktur',
      'principal',
      'maker',
      'pt ',
      'asal',
    ],
  },
  {
    key: 'itemName',
    label: 'Nama Blister / Item',
    required: true,
    keywords: [
      'nama blister',
      'blister',
      'nama barang',
      'nama produk',
      'nama item',
      'item',
      'produk',
      'barang',
      'material',
      'jenis blister',
      'deskripsi',
      'description',
      'part',
    ],
  },
  {
    key: 'itemCode',
    label: 'Kode Item / SKU',
    keywords: ['kode', 'code', 'sku', 'part no', 'item code', 'no item'],
  },
  {
    key: 'qty',
    label: 'Qty Reject',
    required: true,
    keywords: ['qty reject', 'jumlah reject', 'qty', 'jumlah', 'jml', 'total', 'pcs', 'kuantitas', 'quantity'],
  },
  {
    key: 'reason',
    label: 'Alasan / Detail Reject',
    keywords: [
      'alasan reject',
      'detail reject',
      'jenis reject',
      'kategori reject',
      'alasan',
      'reason',
      'reject',
      'cacat',
      'defect',
      'detail',
      'kerusakan',
      'masalah',
      'problem',
      'kondisi',
      'kategori',
    ],
  },
  {
    key: 'batch',
    label: 'Nomor Lot',
    keywords: ['nomor lot', 'no lot', 'no. lot', 'lot', 'batch', 'wo', 'po', 'produksi'],
  },
  {
    key: 'notes',
    label: 'Catatan / Keterangan',
    keywords: ['catatan', 'keterangan', 'ket', 'note', 'remark', 'komentar'],
  },
  {
    key: 'pic',
    label: 'Staff Input',
    keywords: ['staff input', 'staff', 'pic', 'pelapor', 'operator', 'petugas', 'admin', 'oleh', 'checked by', 'diinput'],
  },
  {
    key: 'qtyReturned',
    label: 'Qty Sudah Retur',
    keywords: ['qty retur', 'sudah retur', 'qty kembali', 'qty kirim', 'terkirim', 'dikembalikan', 'returned'],
  },
  {
    key: 'status',
    label: 'Status Retur',
    keywords: ['status retur', 'status', 'progress', 'selesai', 'done', 'kondisi retur', 'tujuan', 'lokasi', 'posisi'],
  },
  {
    key: 'suratJalanNo',
    label: 'No. Surat Jalan',
    keywords: ['surat jalan', 'no sj', 'nomor sj', 'sj', 'no. sj', 'dokumen'],
  },
  {
    key: 'returnedDate',
    label: 'Tanggal Retur / Kirim SJ',
    keywords: ['tgl retur', 'tanggal retur', 'tgl kirim', 'tanggal kirim', 'returned date'],
  },
];

export function extractSpreadsheetInfo(input: string): {
  spreadsheetId: string;
  gid?: number;
} {
  const trimmed = input.trim();
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  const gidMatch = trimmed.match(/[?#&]gid=(\d+)/);

  return {
    spreadsheetId: idMatch ? idMatch[1] : trimmed,
    gid: gidMatch ? parseInt(gidMatch[1], 10) : undefined,
  };
}

export function detectHeaderRowIndex(rows: string[][]): number {
  const maxCheck = Math.min(rows.length, 15);
  const allKeywords = MAPPING_FIELDS.flatMap((f) => f.keywords);

  let bestIndex = 0;
  let bestScore = -1;

  for (let i = 0; i < maxCheck; i++) {
    const row = rows[i] ?? [];
    const nonEmpty = row.filter((cell) => String(cell ?? '').trim().length > 0);
    if (nonEmpty.length < 2) continue;

    let score = 0;
    for (const rawCell of row) {
      const cell = String(rawCell ?? '').toLowerCase().trim();
      if (!cell) continue;
      if (cell.length > 40) continue; // headers are usually concise
      if (allKeywords.some((kw) => cell.includes(kw))) {
        score += 3;
      }
      if (/^[a-zA-Z\s./()_-]+$/.test(cell)) {
        score += 0.5;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return bestIndex;
}

export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const usedIndices = new Set<number>();

  const normalizedHeaders = headers.map((h) => String(h ?? '').toLowerCase().trim());

  // Priority pass: match more specific tracking fields first so they don't get stolen by generic ones
  const order: MappingFieldKey[] = [
    'qtyReturned',
    'suratJalanNo',
    'returnedDate',
    'status',
    'vendor',
    'itemCode',
    'itemName',
    'qty',
    'reason',
    'tanggal',
    'batch',
    'notes',
    'pic',
  ];

  for (const fieldKey of order) {
    const fieldDef = MAPPING_FIELDS.find((f) => f.key === fieldKey);
    if (!fieldDef) continue;

    let bestCol = -1;
    let bestScore = 0;

    for (let colIdx = 0; colIdx < normalizedHeaders.length; colIdx++) {
      if (usedIndices.has(colIdx)) continue;
      const header = normalizedHeaders[colIdx];
      if (!header) continue;

      for (let kwIdx = 0; kwIdx < fieldDef.keywords.length; kwIdx++) {
        const kw = fieldDef.keywords[kwIdx];
        if (header === kw) {
          const s = 100 - kwIdx;
          if (s > bestScore) {
            bestScore = s;
            bestCol = colIdx;
          }
        } else if (header.includes(kw)) {
          // avoid matching "qty retur" as "qty" or "no sj" as "nama"
          const s = 50 - kwIdx;
          if (s > bestScore) {
            bestScore = s;
            bestCol = colIdx;
          }
        }
      }
    }

    if (bestCol !== -1) {
      mapping[fieldKey] = bestCol;
      usedIndices.add(bestCol);
    }
  }

  return mapping;
}

export function parseIndonesianNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const raw = String(value ?? '').trim();
  if (!raw) return 0;

  // Strip non-numeric except digits, dot, comma, minus
  const cleaned = raw.replace(/[^0-9.,-]/g, '');
  if (!cleaned) return 0;

  // Heuristic for Indonesian thousands separator: "1.250" -> 1250
  if (/^\-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  }
  // English thousands separator: "1,250.5"
  if (/^\-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    return parseFloat(cleaned.replace(/,/g, '')) || 0;
  }
  // Single comma decimal: "12,5"
  if (cleaned.includes(',') && !cleaned.includes('.')) {
    return parseFloat(cleaned.replace(',', '.')) || 0;
  }

  return parseFloat(cleaned) || 0;
}

export const DEFAULT_VENDORS = ['PCM', 'UNION'] as const;

export function inferVendorFromSheetName(sheetName: string): string {
  const lower = sheetName.toLowerCase();
  if (lower.includes('union')) return 'UNION';
  if (lower.includes('pcm')) return 'PCM';
  return '';
}

export const FINAL_DATA_TABS = ['REKAP BLISTER PCM', 'REKAP BLISTER UNION'] as const;

export function selectDefaultDataTabs(
  tabs: Array<{ sheetId: number; title: string }>,
  targetGid: number,
  logSheetName: string
): string[] {
  const nonLog = tabs.filter(
    (t) =>
      t.title !== logSheetName && !t.title.toLowerCase().includes('pivot')
  );
  const selected = new Set<string>();

  // First prioritize the 2 exact final tabs: REKAP BLISTER PCM & REKAP BLISTER UNION
  for (const exactName of FINAL_DATA_TABS) {
    const match = nonLog.find(
      (t) => t.title.trim().toLowerCase() === exactName.toLowerCase()
    );
    if (match) selected.add(match.title);
  }

  // Fallback for older naming conventions if exact tabs aren't found
  if (selected.size < 2) {
    const gidMatch = nonLog.find((t) => t.sheetId === targetGid);
    if (gidMatch) selected.add(gidMatch.title);

    for (const t of nonLog) {
      const lower = t.title.toLowerCase();
      if (lower.includes('grafik') || lower.includes('chart') || lower.includes('dashboard')) {
        continue;
      }
      if (
        lower.includes('union') ||
        lower.includes('pcm') ||
        lower.includes('blister') ||
        lower.includes('retur')
      ) {
        selected.add(t.title);
      }
    }
  }

  if (selected.size === 0 && nonLog[0]) {
    selected.add(nonLog[0].title);
  }

  return Array.from(selected);
}

export function normalizeVendorName(
  rawVendor: string,
  rawStatus = '',
  rawRow: string[] = [],
  sheetName = ''
): string {
  const v = rawVendor.trim();
  const vl = v.toLowerCase();
  const sl = rawStatus.toLowerCase();

  // 1. Direct match from Vendor column
  if (vl.includes('pcm')) return 'PCM';
  if (vl.includes('union')) return 'UNION';

  // 2. Match from Status column (e.g. "Retur PCM" / "Retur Union") even if Vendor cell is filler like "-"
  if (sl.includes('pcm')) return 'PCM';
  if (sl.includes('union')) return 'UNION';

  const isEmptyOrPlaceholder =
    !v || v === '-' || v === '--' || vl === 'n/a' || vl === 'na' || vl === 'null';

  // 3. Infer from tab/sheet name (e.g. "Retur Blister Union" -> UNION)
  const fromTab = inferVendorFromSheetName(sheetName);
  if (isEmptyOrPlaceholder && fromTab) {
    return fromTab;
  }

  // 4. Scan row cells for explicit standalone word "PCM" or "UNION" if vendor is still missing
  if (isEmptyOrPlaceholder && rawRow.length > 0) {
    const joined = rawRow.map((c) => String(c ?? '')).join(' ').toLowerCase();
    const hasPcm = /\bpcm\b/.test(joined);
    const hasUnion = /\bunion\b/.test(joined);
    if (hasUnion && !hasPcm) return 'UNION';
    if (hasPcm && !hasUnion) return 'PCM';
  }

  if (isEmptyOrPlaceholder) return 'Belum Ditentukan';
  return v;
}

export function formatSheetStatusForReturn(vendor: string, isComplete: boolean): string {
  if (!isComplete) return 'Ke Sentul';
  const lower = vendor.trim().toLowerCase();
  if (lower.includes('pcm')) return 'Retur PCM';
  if (lower.includes('union')) return 'Retur Union';
  return `Retur ${vendor.trim()}`;
}

export function normalizeStatus(
  rawStatus: string,
  qty: number,
  qtyReturned: number
): { status: ReturnStatus; qtyReturned: number; qtyRemaining: number } {
  const lower = rawStatus.toLowerCase().trim();
  const effectiveReturned = Math.max(0, Math.min(qty, qtyReturned));

  const isExplicitPending =
    lower.includes('ke sentul') ||
    lower.includes('sentul') ||
    lower.includes('belum') ||
    lower.includes('perlu') ||
    lower.includes('pending');

  const isExplicitVendorReturn =
    !isExplicitPending &&
    (lower.includes('retur pcm') ||
      lower.includes('retur union') ||
      /^retur\s+\S+/.test(lower) ||
      lower.includes('sudah') ||
      lower.includes('selesai') ||
      lower.includes('done') ||
      lower.includes('closed') ||
      lower.includes('terkirim') ||
      lower.includes('lunas') ||
      lower === 'retur' ||
      lower === 'ya' ||
      lower === 'yes' ||
      lower === 'ok');

  if (qty > 0 && effectiveReturned >= qty) {
    return { status: 'Sudah Diretur', qtyReturned: qty, qtyRemaining: 0 };
  }

  if (effectiveReturned > 0 && effectiveReturned < qty) {
    return {
      status: 'Retur Sebagian',
      qtyReturned: effectiveReturned,
      qtyRemaining: qty - effectiveReturned,
    };
  }

  if (isExplicitVendorReturn && qty > 0 && effectiveReturned === 0) {
    return { status: 'Sudah Diretur', qtyReturned: qty, qtyRemaining: 0 };
  }

  return {
    status: 'Perlu Diretur',
    qtyReturned: effectiveReturned,
    qtyRemaining: Math.max(0, qty - effectiveReturned),
  };
}

export function parseBlisterEntries(
  rows: string[][],
  headerRowIndex: number,
  mapping: ColumnMapping,
  photoIds: Set<string> = new Set(),
  sheetName = 'Sheet1'
): BlisterEntry[] {
  const entries: BlisterEntry[] = [];
  const startRow = headerRowIndex + 1;

  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const hasAnyValue = row.some((c) => String(c ?? '').trim().length > 0);
    if (!hasAnyValue) continue;

    const get = (key: MappingFieldKey) => {
      const idx = mapping[key];
      if (idx === undefined || idx < 0) return '';
      return String(row[idx] ?? '').trim();
    };

    const rawVendor = get('vendor');
    const rawStatus = get('status');
    const vendor = normalizeVendorName(rawVendor, rawStatus, row, sheetName);
    const itemName = get('itemName');
    const itemCode = get('itemCode');
    const batch = get('batch');
    const qtyRaw = get('qty');
    const qty = parseIndonesianNumber(qtyRaw);
    const reason = get('reason');
    const tanggal = get('tanggal');
    const notes = get('notes');

    // Skip subtotal / grand total rows that pivot exports sometimes include
    const combinedLabel = `${rawVendor} ${itemName} ${tanggal} ${reason}`.toLowerCase();
    if (
      combinedLabel.includes('grand total') ||
      /^total\b/.test(rawVendor.toLowerCase().trim()) ||
      /^total\b/.test(itemName.toLowerCase().trim())
    ) {
      continue;
    }

    // Require at least an item name, code, batch/lot, or positive qty to be treated as data row
    if (!itemName && !itemCode && !batch && qty <= 0) continue;

    const rawQtyReturned = parseIndonesianNumber(get('qtyReturned'));
    const suratJalanNo = get('suratJalanNo');

    // If explicit status column is blank, check notes/keterangan for "Ke Sentul" / "Retur PCM" / "Retur Union"
    const lowerNotes = notes.toLowerCase();
    const statusFromNotes =
      lowerNotes.includes('ke sentul') ||
      lowerNotes.includes('retur pcm') ||
      lowerNotes.includes('retur union')
        ? notes
        : '';

    // If suratJalanNo exists and no explicit qtyReturned or status, infer returned
    const effectiveStatusText =
      rawStatus || statusFromNotes || (suratJalanNo && rawQtyReturned === 0 ? 'sudah' : '');

    const normalized = normalizeStatus(effectiveStatusText, qty, rawQtyReturned);
    const rowNumber = i + 1;
    const id = `${sheetName}::row-${rowNumber}`;

    entries.push({
      id,
      sheetName,
      rowNumber,
      tanggal: tanggal || '-',
      washDate: get('washDate'),
      vendor,
      itemName: itemName || batch || itemCode || '(Tanpa Nomor Lot)',
      itemCode,
      qty,
      qtyReturned: normalized.qtyReturned,
      qtyRemaining: normalized.qtyRemaining,
      reason: reason || '-',
      batch,
      notes,
      pic: get('pic'),
      status: normalized.status,
      suratJalanNo,
      returnedDate: get('returnedDate'),
      rawRow: row,
      hasLocalPhoto: photoIds.has(id) || photoIds.has(`row-${rowNumber}`),
    });
  }

  return entries;
}

export function parseSuratJalanLogRows(rows: string[][]): SuratJalanRecord[] {
  if (rows.length <= 1) return [];
  const records: SuratJalanRecord[] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const nomorSJ = String(r[0] ?? '').trim();
    if (!nomorSJ) continue;

    let items: SuratJalanItem[] = [];
    const rawJson = String(r[10] ?? '').trim();
    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson);
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        items = [];
      }
    }

    const rawSigCols = parseInt(String(r[13] ?? '').trim(), 10);

    records.push({
      id: `sj-sheet-${i + 1}`,
      nomorSJ,
      tanggal: String(r[1] ?? '').trim(),
      vendor: String(r[2] ?? '').trim(),
      totalItems: parseIndonesianNumber(r[3]),
      totalQty: parseIndonesianNumber(r[4]),
      staffSentul: String(r[5] ?? '').trim(),
      driverOrCourier: String(r[6] ?? '').trim(),
      vehiclePlate: String(r[7] ?? '').trim(),
      adminName: String(r[8] ?? '').trim(),
      notes: String(r[9] ?? '').trim(),
      items,
      createdAt: String(r[11] ?? '').trim(),
      poRef: String(r[12] ?? '').trim() || undefined,
      signatureColumns: rawSigCols === 3 ? 3 : 2,
      recipientName: String(r[14] ?? '').trim() || undefined,
      sheetRowNumber: i + 1,
      source: 'sheet',
    });
  }

  return records.reverse();
}

export function formatNumberId(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateId(value: string): string {
  if (!value || value === '-') return '-';
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [y, m, d] = value.slice(0, 10).split('-');
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];
    const mi = parseInt(m, 10) - 1;
    if (mi >= 0 && mi < 12) {
      return `${parseInt(d, 10)} ${months[mi]} ${y}`;
    }
  }
  return value;
}

export function formatFullDateId(value: string): string {
  if (!value || value === '-') return '-';
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [y, m, d] = value.slice(0, 10).split('-');
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    const mi = parseInt(m, 10) - 1;
    if (mi >= 0 && mi < 12) {
      return `${parseInt(d, 10)} ${months[mi]} ${y}`;
    }
  }
  return value;
}

export function generateNextSuratJalanNumber(
  existingRecords: SuratJalanRecord[],
  dateIso = getTodayIsoDate()
): string {
  const safeIso = /^\d{4}-\d{2}-\d{2}/.test(dateIso) ? dateIso : getTodayIsoDate();
  const year = safeIso.slice(0, 4);
  const month = safeIso.slice(5, 7);
  const suffix = `/${month}/OLT/R/${year}`;
  let maxSeq = 0;

  for (const rec of existingRecords) {
    const no = rec.nomorSJ.trim();
    if (no.endsWith(suffix)) {
      const seqStr = no.slice(0, no.length - suffix.length);
      const num = parseInt(seqStr, 10);
      if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
    }
  }

  return `${String(maxSeq + 1).padStart(3, '0')}${suffix}`;
}
