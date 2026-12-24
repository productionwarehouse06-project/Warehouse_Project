import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Download,
  FileText,
  Image as ImageIcon,
  X,
  Camera,
  Trash2,
} from 'lucide-react';
import { BlisterEntry } from '../types';
import { DEFAULT_VENDORS, formatDateId, formatNumberId } from '../lib/sheetMapper';
import {
  compressImageFile,
  deleteEntryPhoto,
  getEntryPhoto,
  saveEntryPhoto,
  StoredPhoto,
} from '../lib/photoStore';

interface DataReturViewProps {
  entries: BlisterEntry[];
  initialVendorFilter?: string;
  initialStatusFilter?: 'all' | 'pending' | 'partial' | 'returned';
  onCreateSuratJalanFromSelection: (vendor: string, entryIds: string[]) => void;
  onPhotosChanged: () => void;
}

type StatusFilter = 'all' | 'pending' | 'partial' | 'returned';

export function DataReturView({
  entries,
  initialVendorFilter = 'ALL',
  initialStatusFilter = 'all',
  onCreateSuratJalanFromSelection,
  onPhotosChanged,
}: DataReturViewProps) {
  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState(initialVendorFilter);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatusFilter);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [dateSort, setDateSort] = useState<'none' | 'desc' | 'asc'>('none');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeEntry, setActiveEntry] = useState<BlisterEntry | null>(null);
  const [activePhoto, setActivePhoto] = useState<StoredPhoto | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVendorFilter(initialVendorFilter);
  }, [initialVendorFilter]);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    if (!activeEntry) {
      setActivePhoto(null);
      return;
    }
    let cancelled = false;
    setPhotoLoading(true);
    getEntryPhoto(activeEntry.id)
      .then((p) => {
        if (!cancelled) setActivePhoto(p);
      })
      .finally(() => {
        if (!cancelled) setPhotoLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeEntry]);

  const vendors = useMemo(() => {
    const set = new Set<string>(DEFAULT_VENDORS);
    for (const e of entries) set.add(e.vendor);
    return Array.from(set);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (vendorFilter !== 'ALL' && e.vendor !== vendorFilter) return false;
      if (statusFilter === 'pending' && e.qtyRemaining <= 0) return false;
      if (statusFilter === 'partial' && e.status !== 'Retur Sebagian') return false;
      if (statusFilter === 'returned' && e.status !== 'Sudah Diretur') return false;

      if (dateFrom || dateTo) {
        const entryIso = /^\d{4}-\d{2}-\d{2}/.test(e.tanggal) ? e.tanggal.slice(0, 10) : '';
        if (!entryIso) return false;
        if (dateFrom && entryIso < dateFrom) return false;
        if (dateTo && entryIso > dateTo) return false;
      }

      if (q) {
        const hay = `${e.itemName} ${e.itemCode} ${e.vendor} ${e.reason} ${e.batch} ${e.suratJalanNo} ${e.notes} ${e.pic} ${e.tanggal}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (dateSort !== 'none') {
      return [...list].sort((a, b) => {
        const da = a.tanggal && a.tanggal !== '-' ? a.tanggal : '';
        const db = b.tanggal && b.tanggal !== '-' ? b.tanggal : '';
        if (da === db) return 0;
        if (!da) return 1;
        if (!db) return -1;
        return dateSort === 'desc' ? db.localeCompare(da) : da.localeCompare(db);
      });
    }

    return list;
  }, [entries, search, vendorFilter, statusFilter, dateFrom, dateTo, dateSort]);

  const summary = useMemo(() => {
    return filteredEntries.reduce(
      (acc, e) => {
        acc.qty += e.qty;
        acc.returned += e.qtyReturned;
        acc.remaining += e.qtyRemaining;
        return acc;
      },
      { qty: 0, returned: 0, remaining: 0 }
    );
  }, [filteredEntries]);

  const selectedEntries = useMemo(() => {
    return entries.filter((e) => selectedIds.has(e.id));
  }, [entries, selectedIds]);

  const selectedVendor = selectedEntries[0]?.vendor ?? null;

  const toggleSelect = (entry: BlisterEntry) => {
    setSelectionError(null);
    if (entry.qtyRemaining <= 0) return;

    const next = new Set(selectedIds);
    if (next.has(entry.id)) {
      next.delete(entry.id);
      setSelectedIds(next);
      return;
    }

    if (selectedVendor && selectedVendor !== entry.vendor) {
      setSelectionError(
        `Satu surat jalan hanya untuk 1 vendor. Saat ini Anda memilih item dari ${selectedVendor}.`
      );
      return;
    }

    next.add(entry.id);
    setSelectedIds(next);
  };

  const handleExportCsv = () => {
    const headers = [
      'Baris Sheet',
      'Tanggal',
      'Vendor',
      'Nama Blister',
      'Kode Item',
      'Batch',
      'Alasan Reject',
      'Qty Reject',
      'Sudah Diretur',
      'Sisa Perlu Retur',
      'Status',
      'No. Surat Jalan',
      'Catatan',
      'PIC',
    ];
    const escapeCsv = (val: string | number) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      headers.join(','),
      ...filteredEntries.map((e) =>
        [
          e.rowNumber,
          e.tanggal,
          e.vendor,
          e.itemName,
          e.itemCode,
          e.batch,
          e.reason,
          e.qty,
          e.qtyReturned,
          e.qtyRemaining,
          e.status,
          e.suratJalanNo,
          e.notes,
          e.pic,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `data-retur-blister-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadPhotoForEntry = async (file: File | undefined) => {
    if (!file || !activeEntry) return;
    const dataUrl = await compressImageFile(file);
    const photo: StoredPhoto = {
      entryId: activeEntry.id,
      dataUrl,
      fileName: file.name,
      capturedAt: new Date().toISOString(),
    };
    await saveEntryPhoto(photo);
    setActivePhoto(photo);
    onPhotosChanged();
  };

  const handleDeletePhotoForEntry = async () => {
    if (!activeEntry) return;
    await deleteEntryPhoto(activeEntry.id);
    setActivePhoto(null);
    onPhotosChanged();
  };

  const statusColorClass = (status: BlisterEntry['status']) => {
    if (status === 'Sudah Diretur') return 'text-emerald-700';
    if (status === 'Retur Sebagian') return 'text-blue-700';
    return 'text-amber-700';
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama blister, alasan, batch, vendor, atau no. SJ..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus-visible:outline-none focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              aria-label="Filter vendor"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <option value="ALL">Semua Vendor</option>
              {vendors.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Dari tanggal"
              title="Dari tanggal"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
            <span className="text-xs text-slate-400">–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Sampai tanggal"
              title="Sampai tanggal"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-2 whitespace-nowrap"
              >
                Reset
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'pending', label: 'Perlu Diretur' },
                { id: 'partial', label: 'Retur Sebagian' },
                { id: 'returned', label: 'Sudah Diretur' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-600 tabular-nums flex flex-wrap items-center gap-3">
            <span>{filteredEntries.length} baris</span>
            <span aria-hidden="true">·</span>
            <span>
              Total: <strong className="font-mono text-slate-900">{formatNumberId(summary.qty)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Sudah: <strong className="font-mono text-emerald-700">{formatNumberId(summary.returned)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Sisa: <strong className="font-mono text-amber-700">{formatNumberId(summary.remaining)}</strong>
            </span>
          </div>
        </div>
      </div>

      {selectionError && (
        <div
          role="alert"
          className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 flex items-center justify-between gap-2"
        >
          <span>{selectionError}</span>
          <button
            type="button"
            onClick={() => setSelectionError(null)}
            className="text-amber-700 hover:text-amber-900"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Selection Bar */}
      {selectedEntries.length > 0 && selectedVendor && (
        <div className="bg-slate-900 text-white rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm">
            <span className="font-semibold">{selectedEntries.length} item dipilih</span>
            <span className="text-slate-300">
              {' '}
              · {selectedVendor} · Total sisa:{' '}
              <strong className="font-mono text-white tabular-nums">
                {formatNumberId(selectedEntries.reduce((a, b) => a + b.qtyRemaining, 0))}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedIds(new Set());
                setSelectionError(null);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              Batalkan pilihan
            </button>
            <button
              type="button"
              onClick={() =>
                onCreateSuratJalanFromSelection(
                  selectedVendor,
                  selectedEntries.map((e) => e.id)
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white text-slate-900 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Buat Surat Jalan</span>
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 w-10 text-center">Pilih</th>
                <th className="py-2.5 px-3 text-left">
                  <button
                    type="button"
                    onClick={() =>
                      setDateSort((prev) =>
                        prev === 'none' ? 'desc' : prev === 'desc' ? 'asc' : 'none'
                      )
                    }
                    className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap"
                    title="Urutkan berdasarkan tanggal"
                  >
                    <span>Tanggal</span>
                    <span className="text-[10px]">
                      {dateSort === 'desc' ? '↓' : dateSort === 'asc' ? '↑' : ''}
                    </span>
                  </button>
                </th>
                <th className="py-2.5 px-3 text-left">Vendor</th>
                <th className="py-2.5 px-3 text-left">Blister / Item</th>
                <th className="py-2.5 px-3 text-left">Alasan Reject</th>
                <th className="py-2.5 px-3 text-right">Reject</th>
                <th className="py-2.5 px-3 text-right">Sudah</th>
                <th className="py-2.5 px-3 text-right">Sisa</th>
                <th className="py-2.5 px-3 text-left">Status & SJ</th>
                <th className="py-2.5 px-3 text-center w-14">Foto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-slate-500">
                    Tidak ada data yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const isSelected = selectedIds.has(entry.id);
                  const canSelect = entry.qtyRemaining > 0;
                  return (
                    <tr
                      key={entry.id}
                      className={`hover:bg-slate-50/90 transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-50/50' : ''
                      }`}
                      onClick={() => setActiveEntry(entry)}
                    >
                      <td
                        className="py-2.5 px-3 text-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelect(entry);
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={!canSelect}
                          onChange={() => {}}
                          aria-label={`Pilih ${entry.itemName}`}
                          className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-blue-600 disabled:opacity-30"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateId(entry.tanggal)}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                        {entry.vendor}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-xs font-medium text-slate-900">
                          {entry.itemName}
                        </div>
                        {(entry.itemCode || entry.batch) && (
                          <div className="text-[11px] font-mono text-slate-500">
                            {[entry.itemCode, entry.batch && `Batch ${entry.batch}`]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-700 max-w-[220px] truncate">
                        {entry.reason}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                        {formatNumberId(entry.qty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                        {formatNumberId(entry.qtyReturned)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums ${
                          entry.qtyRemaining > 0 ? 'text-amber-700' : 'text-slate-400'
                        }`}
                      >
                        {formatNumberId(entry.qtyRemaining)}
                      </td>
                      <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                        <div className={`font-medium ${statusColorClass(entry.status)}`}>
                          {entry.status}
                        </div>
                        {entry.suratJalanNo && (
                          <div className="text-[11px] font-mono text-slate-500">
                            {entry.suratJalanNo}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {entry.hasLocalPhoto ? (
                          <ImageIcon className="w-4 h-4 text-blue-700 mx-auto" />
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Entry Detail Drawer */}
      {activeEntry && (
        <div className="fixed inset-0 z-50 flex justify-end no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setActiveEntry(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Detail Reject</h3>
                <p className="text-xs font-mono text-slate-500">
                  Tab &ldquo;{activeEntry.sheetName}&rdquo; · Baris #{activeEntry.rowNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveEntry(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
                aria-label="Tutup detail"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div>
                  <p className="text-[11px] text-slate-500">Total Reject</p>
                  <p className="text-lg font-mono font-semibold text-slate-900 tabular-nums">
                    {formatNumberId(activeEntry.qty)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Sudah Retur</p>
                  <p className="text-lg font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatNumberId(activeEntry.qtyReturned)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Perlu Retur</p>
                  <p className="text-lg font-mono font-semibold text-amber-700 tabular-nums">
                    {formatNumberId(activeEntry.qtyRemaining)}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-slate-100 text-sm">
                {[
                  { label: 'Status', value: activeEntry.status },
                  { label: 'Vendor', value: activeEntry.vendor },
                  { label: 'Nama Blister', value: activeEntry.itemName },
                  { label: 'Kode Item', value: activeEntry.itemCode || '-' },
                  { label: 'Tanggal Reject', value: formatDateId(activeEntry.tanggal) },
                  { label: 'Alasan Reject', value: activeEntry.reason },
                  { label: 'No. Batch / Lot', value: activeEntry.batch || '-' },
                  { label: 'No. Surat Jalan', value: activeEntry.suratJalanNo || '-' },
                  {
                    label: 'Tanggal Retur',
                    value: formatDateId(activeEntry.returnedDate),
                  },
                  { label: 'PIC / Pelapor', value: activeEntry.pic || '-' },
                  { label: 'Catatan', value: activeEntry.notes || '-' },
                ].map((row) => (
                  <div key={row.label} className="py-2.5 flex justify-between gap-4">
                    <dt className="text-xs text-slate-500 shrink-0">{row.label}</dt>
                    <dd className="text-xs font-medium text-slate-900 text-right break-words">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Foto Catatan Produksi
                  </h4>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadPhotoForEntry(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{activePhoto ? 'Ganti foto' : 'Tambah foto'}</span>
                  </button>
                </div>

                {photoLoading ? (
                  <div className="h-40 rounded-lg bg-slate-100 animate-pulse" />
                ) : activePhoto ? (
                  <div className="space-y-2">
                    <img
                      src={activePhoto.dataUrl}
                      alt="Foto catatan produksi"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 max-h-80 object-contain"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate pr-2">{activePhoto.fileName}</span>
                      <button
                        type="button"
                        onClick={handleDeletePhotoForEntry}
                        className="inline-flex items-center gap-1 text-red-700 hover:text-red-800 font-medium"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg p-4 text-center">
                    Belum ada foto catatan yang dilampirkan pada baris ini.
                  </p>
                )}
              </div>
            </div>

            {activeEntry.qtyRemaining > 0 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    onCreateSuratJalanFromSelection(activeEntry.vendor, [activeEntry.id]);
                    setActiveEntry(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span>Buat Surat Jalan untuk Item Ini</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
