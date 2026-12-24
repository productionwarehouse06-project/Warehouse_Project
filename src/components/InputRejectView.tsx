import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ArrowRight, Plus, X } from 'lucide-react';
import { BlisterEntry } from '../types';
import { DEFAULT_VENDORS, formatNumberId, getTodayIsoDate } from '../lib/sheetMapper';

export interface RejectReasonItem {
  reason: string;
  qty: number;
}

export interface NewRejectInput {
  tanggal: string;
  washDate: string;
  vendor: string;
  batch: string;
  items: RejectReasonItem[];
  notes: string;
  pic: string;
}

interface InputRejectViewProps {
  entries: BlisterEntry[];
  onSubmitReject: (input: NewRejectInput) => Promise<void> | void;
  onGoToSuratJalan: (vendor: string) => void;
  defaultPic?: string;
}

const REASON_TEMPLATE_KEY = 'retur-blister-reason-list-v1';
const STARTER_REASONS = ['Titik Hitam', 'Patah', 'Tetesan'];

function loadSavedReasonLabels(): string[] {
  try {
    const raw = localStorage.getItem(REASON_TEMPLATE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((v) => String(v ?? '').trim())
        .filter((v) => v.length > 0 && v !== '-');
    }
    return [];
  } catch {
    return [];
  }
}

function saveReasonLabels(labels: string[]) {
  try {
    localStorage.setItem(REASON_TEMPLATE_KEY, JSON.stringify(labels));
  } catch {
    // ignore storage errors
  }
}

function mergeUniqueLabels(...groups: string[][]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const group of groups) {
    for (const raw of group) {
      const clean = raw.trim();
      if (!clean || clean === '-') continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
}

export function InputRejectView({
  entries,
  onSubmitReject,
  onGoToSuratJalan,
  defaultPic = '',
}: InputRejectViewProps) {
  const [tanggal, setTanggal] = useState(getTodayIsoDate());
  const [washDate, setWashDate] = useState('');
  const [vendor, setVendor] = useState('');
  const [batch, setBatch] = useState('');
  const [pic, setPic] = useState(defaultPic);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSavedVendor, setLastSavedVendor] = useState<string | null>(null);

  const [reasonLabels, setReasonLabels] = useState<string[]>(() => {
    const saved = loadSavedReasonLabels();
    return saved.length > 0 ? saved : STARTER_REASONS;
  });
  const [qtyByReason, setQtyByReason] = useState<Record<string, string>>({});
  const [newReasonText, setNewReasonText] = useState('');

  const sheetReasons = useMemo(() => {
    return mergeUniqueLabels(
      entries.map((e) => e.reason).filter((v) => v && v !== '-')
    );
  }, [entries]);

  // Only auto-populate from spreadsheet when user has not saved a custom checklist yet
  useEffect(() => {
    if (sheetReasons.length === 0) return;
    if (loadSavedReasonLabels().length > 0) return;
    setReasonLabels((prev) => {
      const merged = mergeUniqueLabels(sheetReasons, prev);
      if (
        merged.length === prev.length &&
        merged.every((v, i) => v === prev[i])
      ) {
        return prev;
      }
      return merged;
    });
  }, [sheetReasons]);

  const missingSheetReasons = useMemo(() => {
    const existing = new Set(reasonLabels.map((r) => r.toLowerCase()));
    return sheetReasons.filter((r) => !existing.has(r.toLowerCase()));
  }, [reasonLabels, sheetReasons]);

  const suggestions = useMemo(() => {
    const vendorSet = new Set<string>(DEFAULT_VENDORS);
    for (const e of entries) {
      if (e.vendor && e.vendor !== 'Belum Ditentukan') vendorSet.add(e.vendor);
    }
    const vendors = Array.from(vendorSet);
    const lots = Array.from(
      new Set(
        entries
          .map(
            (e) =>
              e.batch ||
              (e.itemName !== '(Tanpa Nama Blister)' &&
              e.itemName !== '(Tanpa Nomor Lot)'
                ? e.itemName
                : '')
          )
          .filter(Boolean)
      )
    ).slice(0, 50);
    return { vendors, lots };
  }, [entries]);

  const selectedVendorStats = useMemo(() => {
    const target = vendor.trim().toLowerCase();
    if (!target) return null;
    const matched = entries.filter((e) => e.vendor.toLowerCase() === target);
    const totalReject = matched.reduce((acc, e) => acc + e.qty, 0);
    const totalReturned = matched.reduce((acc, e) => acc + e.qtyReturned, 0);
    const totalRemaining = matched.reduce((acc, e) => acc + e.qtyRemaining, 0);
    return { totalReject, totalReturned, totalRemaining, count: matched.length };
  }, [entries, vendor]);

  const activeItems: RejectReasonItem[] = useMemo(() => {
    const items: RejectReasonItem[] = [];
    for (const label of reasonLabels) {
      const raw = qtyByReason[label] ?? '';
      const num = parseFloat(raw);
      if (Number.isFinite(num) && num > 0) {
        items.push({ reason: label, qty: num });
      }
    }
    return items;
  }, [reasonLabels, qtyByReason]);

  const totalQty = useMemo(
    () => activeItems.reduce((acc, item) => acc + item.qty, 0),
    [activeItems]
  );

  const handleQtyChange = (label: string, value: string) => {
    if (value === '') {
      setQtyByReason((prev) => ({ ...prev, [label]: '' }));
      return;
    }
    const num = parseFloat(value);
    if (!Number.isFinite(num) || num < 0) return;
    setQtyByReason((prev) => ({ ...prev, [label]: value }));
  };

  const handleAddReason = () => {
    const clean = newReasonText.trim();
    if (!clean) return;
    const exists = reasonLabels.some(
      (r) => r.toLowerCase() === clean.toLowerCase()
    );
    if (!exists) {
      const next = [...reasonLabels, clean];
      setReasonLabels(next);
      saveReasonLabels(next);
    }
    setNewReasonText('');
  };

  const handleRemoveReason = (label: string) => {
    const next = reasonLabels.filter((r) => r !== label);
    setReasonLabels(next);
    saveReasonLabels(next);
    setQtyByReason((prev) => {
      const copy = { ...prev };
      delete copy[label];
      return copy;
    });
  };

  const handleResetQuantities = () => {
    setQtyByReason({});
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!vendor.trim()) {
      setFormError('Nama vendor wajib diisi.');
      return;
    }
    if (!batch.trim()) {
      setFormError('Nomor Lot wajib diisi.');
      return;
    }
    if (activeItems.length === 0) {
      setFormError('Isi minimal satu Detail Alasan Reject dengan Qty lebih dari 0.');
      return;
    }

    const currentVendor = vendor.trim();

    onSubmitReject({
      tanggal,
      washDate,
      vendor: currentVendor,
      batch: batch.trim(),
      items: activeItems,
      notes: notes.trim(),
      pic: pic.trim(),
    });

    setLastSavedVendor(currentVendor);
  };

  const handleResetForm = () => {
    setWashDate('');
    setBatch('');
    setQtyByReason({});
    setNotes('');
    setFormError(null);
    setLastSavedVendor(null);
  };

  const projectedRemaining = (selectedVendorStats?.totalRemaining ?? 0) + totalQty;

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Catat Blister Reject dari Produksi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Input data sesuai foto barang yang dibawa ke Gudang Sentul.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetForm}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
          >
            Bersihkan form
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
          >
            {formError}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">
              Tanggal Dibawa ke Sentul <span className="text-red-600">*</span>
            </span>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">
              Tanggal Cuci Blister
            </span>
            <input
              type="date"
              value={washDate}
              onChange={(e) => setWashDate(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700">
            Vendor / Supplier <span className="text-red-600">*</span>
          </span>
          <input
            type="text"
            list="vendor-suggestions"
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            placeholder="Pilih atau ketik nama vendor"
            required
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
          <datalist id="vendor-suggestions">
            {suggestions.vendors.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>

        {suggestions.vendors.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 -mt-3">
            <span className="text-[11px] text-slate-500">Pilih cepat:</span>
            {suggestions.vendors.slice(0, 6).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVendor(v)}
                className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap ${
                  vendor === v
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        )}

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700">
            Nomor Lot <span className="text-red-600">*</span>
          </span>
          <input
            type="text"
            list="lot-suggestions"
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            placeholder="Contoh: UNI 20261016 SB"
            required
            className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
          <datalist id="lot-suggestions">
            {suggestions.lots.map((lot) => (
              <option key={lot} value={lot} />
            ))}
          </datalist>
        </label>

        {/* Checklist Detail Alasan Reject */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-slate-700">
                Detail Alasan Reject <span className="text-red-600">*</span>
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Isi jumlah untuk setiap jenis reject. Baris bernilai 0 tidak ikut disimpan.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {missingSheetReasons.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = mergeUniqueLabels(reasonLabels, missingSheetReasons);
                    setReasonLabels(next);
                    saveReasonLabels(next);
                  }}
                  className="text-[11px] font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                >
                  +{missingSheetReasons.length} dari sheet
                </button>
              )}
              {activeItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetQuantities}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
                >
                  Reset qty
                </button>
              )}
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100">
            <div className="bg-slate-50 px-3.5 py-2 grid grid-cols-12 items-center text-[11px] font-medium text-slate-500">
              <span className="col-span-7 sm:col-span-8">Jenis Alasan Reject</span>
              <span className="col-span-4 sm:col-span-3 text-right pr-2">Qty</span>
              <span className="col-span-1" />
            </div>

            {reasonLabels.length === 0 ? (
              <div className="px-4 py-5 text-center text-xs text-slate-500">
                Belum ada daftar alasan. Tambahkan di bawah.
              </div>
            ) : (
              reasonLabels.map((label) => {
                const rawVal = qtyByReason[label] ?? '';
                const parsedVal = parseFloat(rawVal);
                const isActive = Number.isFinite(parsedVal) && parsedVal > 0;
                return (
                  <div
                    key={label}
                    className={`px-3.5 py-2 grid grid-cols-12 items-center gap-2 transition-colors ${
                      isActive ? 'bg-blue-50/50' : 'bg-white'
                    }`}
                  >
                    <label
                      htmlFor={`reason-qty-${label}`}
                      className={`col-span-7 sm:col-span-8 text-sm truncate cursor-pointer ${
                        isActive ? 'font-medium text-slate-900' : 'text-slate-700'
                      }`}
                    >
                      {label}
                    </label>
                    <div className="col-span-4 sm:col-span-3">
                      <input
                        id={`reason-qty-${label}`}
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        value={rawVal}
                        onChange={(e) => handleQtyChange(label, e.target.value)}
                        placeholder="0"
                        className={`w-full px-2.5 py-1.5 text-sm font-mono tabular-nums text-right border rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          isActive
                            ? 'bg-white border-blue-300 font-semibold text-slate-900'
                            : 'bg-slate-50/60 border-slate-200 text-slate-600'
                        }`}
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveReason(label)}
                        title={`Hapus "${label}" dari daftar`}
                        aria-label={`Hapus ${label}`}
                        className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {/* Add new reason row */}
            <div className="px-3.5 py-2.5 bg-slate-50/70 flex items-center gap-2">
              <input
                type="text"
                value={newReasonText}
                onChange={(e) => setNewReasonText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddReason();
                  }
                }}
                placeholder="Tambah alasan reject lain (mis. Bengkok, Sobek)..."
                className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <button
                type="button"
                onClick={handleAddReason}
                disabled={!newReasonText.trim()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </div>

            {/* Summary footer */}
            <div className="px-3.5 py-2.5 bg-slate-50 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-600">
                {activeItems.length > 0
                  ? `${activeItems.length} alasan akan disimpan ke spreadsheet`
                  : 'Belum ada qty lebih dari 0'}
              </span>
              <span className="font-medium text-slate-900">
                Total Qty:{' '}
                <strong className="font-mono tabular-nums">
                  {formatNumberId(totalQty)}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700">Staff Input</span>
          <input
            type="text"
            value={pic}
            onChange={(e) => setPic(e.target.value)}
            placeholder="Nama staff yang menginput"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700">Catatan Tambahan</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan serah terima dari produksi ke Gudang Sentul..."
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 resize-none"
          />
        </label>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Setiap alasan dengan Qty &gt; 0 akan ditambahkan sebagai baris baru berstatus{' '}
            <strong className="text-slate-700">BELUM DIRETUR</strong>.
          </p>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {activeItems.length > 1
                ? `Simpan ${activeItems.length} Alasan Reject`
                : 'Simpan Data Reject'}
            </span>
          </button>
        </div>
      </form>

      {/* Right Column: Live Vendor Balance */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Estimasi Saldo Vendor
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {vendor.trim()
                ? `Saldo langsung untuk ${vendor.trim()}`
                : 'Pilih vendor untuk melihat berapa yang perlu & sudah diretur'}
            </p>
          </div>

          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 text-xs">Perlu diretur saat ini</span>
              <span className="font-mono font-semibold text-amber-700 tabular-nums">
                {formatNumberId(selectedVendorStats?.totalRemaining ?? 0)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 text-xs">Sudah diretur</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                {formatNumberId(selectedVendorStats?.totalReturned ?? 0)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 text-xs">
                Total input ini ({activeItems.length} alasan)
              </span>
              <span className="font-mono font-semibold text-blue-700 tabular-nums">
                +{formatNumberId(totalQty)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-900 font-medium text-xs">
                Setelah input ini
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatNumberId(projectedRemaining)}
              </span>
            </div>
          </div>

          {(vendor.trim() || lastSavedVendor) && (
            <button
              type="button"
              onClick={() => onGoToSuratJalan(vendor.trim() || lastSavedVendor || '')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <span>Siapkan Surat Jalan untuk vendor ini</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
