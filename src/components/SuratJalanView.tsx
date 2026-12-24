import { useEffect, useMemo, useState } from 'react';
import { Printer, FileText, CheckSquare, Square, Clock, RotateCcw } from 'lucide-react';
import { BlisterEntry, SuratJalanItem, SuratJalanRecord } from '../types';
import {
  DEFAULT_VENDORS,
  formatDateId,
  formatNumberId,
  generateNextSuratJalanNumber,
  getTodayIsoDate,
} from '../lib/sheetMapper';

interface SuratJalanViewProps {
  entries: BlisterEntry[];
  records: SuratJalanRecord[];
  initialVendor?: string;
  initialSelectedEntryIds?: string[];
  defaultStaffSentul?: string;
  defaultAdminName?: string;
  onIssueSuratJalan: (record: SuratJalanRecord) => Promise<void> | void;
  onCancelSuratJalan: (record: SuratJalanRecord) => void;
  onOpenPrintPreview: (record: SuratJalanRecord) => void;
}

export function SuratJalanView({
  entries,
  records,
  initialVendor,
  initialSelectedEntryIds,
  defaultStaffSentul = '',
  defaultAdminName = '',
  onIssueSuratJalan,
  onCancelSuratJalan,
  onOpenPrintPreview,
}: SuratJalanViewProps) {
  const [subTab, setSubTab] = useState<'create' | 'history'>('create');

  const vendorsWithPending = useMemo(() => {
    const map = new Map<string, { vendor: string; pendingQty: number; pendingCount: number }>();
    for (const v of DEFAULT_VENDORS) {
      map.set(v, { vendor: v, pendingQty: 0, pendingCount: 0 });
    }
    for (const e of entries) {
      if (e.qtyRemaining <= 0) continue;
      const existing = map.get(e.vendor) ?? {
        vendor: e.vendor,
        pendingQty: 0,
        pendingCount: 0,
      };
      existing.pendingQty += e.qtyRemaining;
      existing.pendingCount += 1;
      map.set(e.vendor, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.pendingQty - a.pendingQty);
  }, [entries]);

  const [selectedVendor, setSelectedVendor] = useState<string>(
    initialVendor || vendorsWithPending.find((v) => v.pendingQty > 0)?.vendor || 'PCM'
  );
  const [tanggal, setTanggal] = useState(getTodayIsoDate());
  const [nomorSJ, setNomorSJ] = useState(() =>
    generateNextSuratJalanNumber(records, getTodayIsoDate())
  );
  const [driverOrCourier, setDriverOrCourier] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [staffSentul, setStaffSentul] = useState(defaultStaffSentul);
  const [adminName, setAdminName] = useState(defaultAdminName);
  const [notes, setNotes] = useState('');

  // Map entryId -> qty to send in this Surat Jalan (0 or missing = unchecked)
  const [sendQtyMap, setSendQtyMap] = useState<Record<string, number>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (initialVendor) {
      setSelectedVendor(initialVendor);
      setSubTab('create');
    } else if (!selectedVendor && vendorsWithPending[0]?.vendor) {
      setSelectedVendor(vendorsWithPending[0].vendor);
    }
  }, [initialVendor, vendorsWithPending, selectedVendor]);

  useEffect(() => {
    setNomorSJ(generateNextSuratJalanNumber(records, tanggal));
  }, [records, tanggal]);

  const vendorPendingEntries = useMemo(() => {
    if (!selectedVendor) return [];
    return entries.filter((e) => e.vendor === selectedVendor && e.qtyRemaining > 0);
  }, [entries, selectedVendor]);

  // Initialize selected items when vendor or pre-selected IDs change
  useEffect(() => {
    const next: Record<string, number> = {};
    if (initialSelectedEntryIds && initialSelectedEntryIds.length > 0 && selectedVendor === initialVendor) {
      const idSet = new Set(initialSelectedEntryIds);
      for (const e of vendorPendingEntries) {
        if (idSet.has(e.id)) {
          next[e.id] = e.qtyRemaining;
        }
      }
    } else {
      for (const e of vendorPendingEntries) {
        next[e.id] = e.qtyRemaining;
      }
    }
    setSendQtyMap(next);
  }, [selectedVendor, vendorPendingEntries, initialSelectedEntryIds, initialVendor]);

  const selectedItems: SuratJalanItem[] = useMemo(() => {
    return vendorPendingEntries
      .filter((e) => (sendQtyMap[e.id] ?? 0) > 0)
      .map((e) => ({
        entryId: e.id,
        sheetName: e.sheetName,
        rowNumber: e.rowNumber,
        tanggalReject: e.tanggal,
        itemName: e.itemName,
        itemCode: e.itemCode,
        reason: e.reason,
        batch: e.batch,
        qtyOriginal: e.qty,
        qtySent: Math.min(e.qtyRemaining, sendQtyMap[e.id] ?? 0),
        unit: 'Pcs',
        notes: e.notes,
      }));
  }, [vendorPendingEntries, sendQtyMap]);

  const totalSelectedQty = selectedItems.reduce((acc, item) => acc + item.qtySent, 0);

  const toggleItem = (entry: BlisterEntry) => {
    setSendQtyMap((prev) => {
      const next = { ...prev };
      if ((next[entry.id] ?? 0) > 0) {
        delete next[entry.id];
      } else {
        next[entry.id] = entry.qtyRemaining;
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedItems.length === vendorPendingEntries.length) {
      setSendQtyMap({});
    } else {
      const next: Record<string, number> = {};
      for (const e of vendorPendingEntries) next[e.id] = e.qtyRemaining;
      setSendQtyMap(next);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedVendor) {
      setFormError('Pilih vendor terlebih dahulu.');
      return;
    }
    if (!nomorSJ.trim()) {
      setFormError('Nomor surat jalan wajib diisi.');
      return;
    }
    if (selectedItems.length === 0 || totalSelectedQty <= 0) {
      setFormError('Pilih minimal 1 item blister dengan qty retur lebih dari 0.');
      return;
    }

    const record: SuratJalanRecord = {
      id: `sj-${Date.now()}`,
      nomorSJ: nomorSJ.trim(),
      tanggal,
      vendor: selectedVendor,
      driverOrCourier: driverOrCourier.trim(),
      vehiclePlate: vehiclePlate.trim().toUpperCase(),
      staffSentul: staffSentul.trim(),
      adminName: adminName.trim(),
      notes: notes.trim(),
      totalQty: totalSelectedQty,
      totalItems: selectedItems.length,
      items: selectedItems,
      createdAt: new Date().toISOString(),
      source: 'sheet',
    };

    onIssueSuratJalan(record);
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setSubTab('create')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            subTab === 'create'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Buat Surat Jalan Baru
        </button>
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            subTab === 'history'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Riwayat Surat Jalan ({records.length})
        </button>
      </div>

      {subTab === 'history' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {records.length === 0 ? (
            <div className="p-12 text-center">
              <Clock className="w-7 h-7 text-slate-400 mx-auto mb-2.5" />
              <h3 className="text-sm font-semibold text-slate-900">
                Belum ada riwayat surat jalan
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Surat jalan yang sudah disimpan akan tercatat di sini dan bisa dicetak ulang
                atau dibatalkan kapan saja.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 text-left">No. Surat Jalan</th>
                    <th className="py-2.5 px-4 text-left">Tanggal</th>
                    <th className="py-2.5 px-4 text-left">Vendor</th>
                    <th className="py-2.5 px-4 text-left">Staff / Supir</th>
                    <th className="py-2.5 px-4 text-right">Baris</th>
                    <th className="py-2.5 px-4 text-right">Total Qty</th>
                    <th className="py-2.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {rec.nomorSJ}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateId(rec.tanggal)}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-900">
                        {rec.vendor}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {[rec.staffSentul, rec.driverOrCourier].filter(Boolean).join(' · ') ||
                          '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {rec.totalItems}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatNumberId(rec.totalQty)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenPrintPreview(rec)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Cetak</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onCancelSuratJalan(rec)}
                            title="Batalkan surat jalan dan kembalikan data ke Perlu Diretur"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Batalkan SJ</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : vendorsWithPending.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <FileText className="w-8 h-8 text-emerald-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">
            Tidak ada sisa blister yang perlu diretur
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Semua item reject yang tercatat saat ini sudah selesai dibuatkan surat jalan.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            {/* Step 1: Select Vendor */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">1. Pilih Vendor</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {vendorsWithPending.map((vp) => {
                  const active = selectedVendor === vp.vendor;
                  return (
                    <button
                      key={vp.vendor}
                      type="button"
                      onClick={() => setSelectedVendor(vp.vendor)}
                      className={`text-left p-4 rounded-lg border transition-colors ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-400'
                      }`}
                    >
                      <div className="text-sm font-semibold truncate">{vp.vendor}</div>
                      <div
                        className={`text-xs mt-1 tabular-nums ${
                          active ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        Siap retur:{' '}
                        <strong className={`font-mono ${active ? 'text-white' : 'text-amber-700'}`}>
                          {formatNumberId(vp.pendingQty)}
                        </strong>{' '}
                        · {vp.pendingCount} baris
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Pick Items & Adjust Partial Qty */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    2. Pilih Barang & Jumlah Kirim
                  </h2>
                  <p className="text-xs text-slate-500">
                    Anda bisa mengirim seluruh sisa atau mengubah qty untuk retur sebagian.
                  </p>
                </div>
                {vendorPendingEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                  >
                    {selectedItems.length === vendorPendingEntries.length ? (
                      <CheckSquare className="w-3.5 h-3.5" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {selectedItems.length === vendorPendingEntries.length
                        ? 'Hapus semua'
                        : 'Pilih semua'}
                    </span>
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-3 w-10 text-center">✓</th>
                      <th className="py-2.5 px-3 text-left">Tanggal</th>
                      <th className="py-2.5 px-3 text-left">Blister & Alasan</th>
                      <th className="py-2.5 px-3 text-right">Sisa</th>
                      <th className="py-2.5 px-3 text-right w-28">Qty Kirim</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vendorPendingEntries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 px-4 text-center text-xs text-slate-500">
                          Tidak ada barang berstatus <strong>Ke Sentul</strong> yang menunggu diretur untuk vendor <strong>{selectedVendor}</strong>.
                        </td>
                      </tr>
                    ) : vendorPendingEntries.map((entry) => {
                      const qtyToSend = sendQtyMap[entry.id] ?? 0;
                      const isChecked = qtyToSend > 0;
                      return (
                        <tr
                          key={entry.id}
                          className={isChecked ? 'bg-blue-50/40' : 'opacity-70'}
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleItem(entry)}
                              aria-label={`Sertakan ${entry.itemName}`}
                              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-blue-600"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                            {formatDateId(entry.tanggal)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="text-xs font-medium text-slate-900">
                              {entry.itemName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {[entry.reason, entry.batch && `Lot ${entry.batch}`]
                                .filter((v) => v && v !== '-')
                                .join(' · ')}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs text-amber-700 tabular-nums">
                            {formatNumberId(entry.qtyRemaining)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <input
                              type="number"
                              min={0}
                              max={entry.qtyRemaining}
                              step="any"
                              value={qtyToSend === 0 ? '' : qtyToSend}
                              placeholder="0"
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setSendQtyMap((prev) => {
                                  const next = { ...prev };
                                  if (!Number.isFinite(val) || val <= 0) {
                                    delete next[entry.id];
                                  } else {
                                    next[entry.id] = Math.min(entry.qtyRemaining, val);
                                  }
                                  return next;
                                });
                              }}
                              className="w-24 px-2 py-1 text-right font-mono text-xs bg-white border border-slate-300 rounded-md tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right Column: SJ Metadata + Action */}
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 sticky top-20">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">
                3. Detail Surat Jalan
              </h2>
            </div>

            {formError && (
              <p
                role="alert"
                className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              >
                {formError}
              </p>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">No. Surat Jalan</span>
              <input
                type="text"
                value={nomorSJ}
                onChange={(e) => setNomorSJ(e.target.value)}
                placeholder="001/12/OLT/R/2026"
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Tanggal Kirim</span>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Supir / Kurir</span>
                <input
                  type="text"
                  value={driverOrCourier}
                  onChange={(e) => setDriverOrCourier(e.target.value)}
                  placeholder="Nama penerima"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">No. Polisi</span>
                <input
                  type="text"
                  value={vehiclePlate}
                  onChange={(e) => setVehiclePlate(e.target.value)}
                  placeholder="B 1234 XYZ"
                  className="w-full px-3 py-2 text-xs font-mono uppercase bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">
                Staff Retur (Gudang Sentul)
              </span>
              <input
                type="text"
                value={staffSentul}
                onChange={(e) => setStaffSentul(e.target.value)}
                placeholder="Nama staff yang menyerahkan"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Admin Pembuat</span>
              <input
                type="text"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Nama admin"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Catatan (Opsional)</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Diambil langsung di Gudang Sentul"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 resize-none"
              />
            </label>

            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Item terpilih</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {selectedItems.length} baris
                </span>
              </div>
              <div className="flex justify-between text-slate-900 font-semibold text-sm">
                <span>Total Qty Retur</span>
                <span className="font-mono tabular-nums">{formatNumberId(totalSelectedQty)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={selectedItems.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Simpan & Cetak Surat Jalan</span>
            </button>
          </aside>
        </form>
      )}
    </div>
  );
}
