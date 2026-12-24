import { useMemo, useState } from 'react';
import { ArrowRight, PlusCircle, FileText, Layers } from 'lucide-react';
import { BlisterEntry, SuratJalanRecord } from '../types';
import { DEFAULT_VENDORS, formatDateId, formatNumberId } from '../lib/sheetMapper';

interface DashboardViewProps {
  entries: BlisterEntry[];
  suratJalanRecords: SuratJalanRecord[];
  onCreateSuratJalanForVendor: (vendor: string) => void;
  onGoToInput: () => void;
  onFilterDataByVendor: (vendor: string, status?: 'all' | 'pending' | 'returned') => void;
  onGoToSettings: () => void;
  hasMissingRequiredMapping: boolean;
}

type GroupMode = 'blister' | 'reason';

export function DashboardView({
  entries,
  suratJalanRecords,
  onCreateSuratJalanForVendor,
  onGoToInput,
  onFilterDataByVendor,
  onGoToSettings,
  hasMissingRequiredMapping,
}: DashboardViewProps) {
  const [selectedVendor, setSelectedVendor] = useState<string>('ALL');
  const [groupMode, setGroupMode] = useState<GroupMode>('blister');

  const totals = useMemo(() => {
    let totalReject = 0;
    let totalReturned = 0;
    let totalRemaining = 0;
    let pendingRows = 0;

    for (const e of entries) {
      totalReject += e.qty;
      totalReturned += e.qtyReturned;
      totalRemaining += e.qtyRemaining;
      if (e.qtyRemaining > 0) pendingRows += 1;
    }

    return { totalReject, totalReturned, totalRemaining, pendingRows };
  }, [entries]);

  const vendorSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        vendor: string;
        totalReject: number;
        totalReturned: number;
        totalRemaining: number;
        pendingRows: number;
        totalRows: number;
      }
    >();

    // Always show the 2 main vendors (PCM & UNION) even if one currently has 0 matched rows
    for (const defaultVendor of DEFAULT_VENDORS) {
      map.set(defaultVendor, {
        vendor: defaultVendor,
        totalReject: 0,
        totalReturned: 0,
        totalRemaining: 0,
        pendingRows: 0,
        totalRows: 0,
      });
    }

    for (const e of entries) {
      const existing = map.get(e.vendor) ?? {
        vendor: e.vendor,
        totalReject: 0,
        totalReturned: 0,
        totalRemaining: 0,
        pendingRows: 0,
        totalRows: 0,
      };
      existing.totalReject += e.qty;
      existing.totalReturned += e.qtyReturned;
      existing.totalRemaining += e.qtyRemaining;
      existing.totalRows += 1;
      if (e.qtyRemaining > 0) existing.pendingRows += 1;
      map.set(e.vendor, existing);
    }

    return Array.from(map.values()).sort((a, b) => {
      const aIsDefault = (DEFAULT_VENDORS as readonly string[]).includes(a.vendor);
      const bIsDefault = (DEFAULT_VENDORS as readonly string[]).includes(b.vendor);
      if (aIsDefault !== bIsDefault) return aIsDefault ? -1 : 1;
      return b.totalRemaining - a.totalRemaining || b.totalRows - a.totalRows;
    });
  }, [entries]);

  const unknownVendorCount = useMemo(
    () => entries.filter((e) => e.vendor === 'Belum Ditentukan').length,
    [entries]
  );

  const pivotRows = useMemo(() => {
    const filtered =
      selectedVendor === 'ALL'
        ? entries
        : entries.filter((e) => e.vendor === selectedVendor);

    const map = new Map<
      string,
      {
        key: string;
        vendor: string;
        label: string;
        secondary: string;
        latestDate: string;
        totalReject: number;
        totalReturned: number;
        totalRemaining: number;
        rowCount: number;
      }
    >();

    for (const e of filtered) {
      const label = groupMode === 'blister' ? e.itemName : e.reason;
      const secondary =
        groupMode === 'blister'
          ? e.itemCode || ''
          : `${new Set([e.itemName]).size} jenis`;
      const mapKey = `${e.vendor}__${label}`;
      const candidateDate = e.tanggal && e.tanggal !== '-' ? e.tanggal : '';
      const existing = map.get(mapKey);
      if (existing) {
        existing.totalReject += e.qty;
        existing.totalReturned += e.qtyReturned;
        existing.totalRemaining += e.qtyRemaining;
        existing.rowCount += 1;
        if (candidateDate && (!existing.latestDate || candidateDate > existing.latestDate)) {
          existing.latestDate = candidateDate;
        }
      } else {
        map.set(mapKey, {
          key: mapKey,
          vendor: e.vendor,
          label,
          secondary,
          latestDate: candidateDate,
          totalReject: e.qty,
          totalReturned: e.qtyReturned,
          totalRemaining: e.qtyRemaining,
          rowCount: 1,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalRemaining - a.totalRemaining || b.totalReject - a.totalReject);
  }, [entries, selectedVendor, groupMode]);

  if (entries.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto mt-6">
        <Layers className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">
          {hasMissingRequiredMapping
            ? 'Sesuaikan pemetaan kolom spreadsheet'
            : 'Belum ada data reject blister'}
        </h2>
        <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto leading-relaxed">
          {hasMissingRequiredMapping
            ? 'Kolom Vendor, Nama Blister, atau Qty belum terdeteksi otomatis dari tab yang dipilih. Atur pemetaan kolom di menu Pengaturan agar rekap bisa tampil.'
            : 'Tambahkan data reject blister pertama dari divisi produksi atau pilih tab spreadsheet yang berisi data retur Anda di menu Pengaturan.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <button
            type="button"
            onClick={hasMissingRequiredMapping ? onGoToSettings : onGoToInput}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{hasMissingRequiredMapping ? 'Buka Pemetaan Kolom' : 'Input Reject Pertama'}</span>
          </button>
          {!hasMissingRequiredMapping && (
            <button
              type="button"
              onClick={onGoToSettings}
              className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cek Pengaturan Sheet
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {hasMissingRequiredMapping && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-amber-900">
            Sebagian kolom wajib belum terpetakan otomatis. Periksa pemetaan kolom agar angka retur akurat.
          </p>
          <button
            type="button"
            onClick={onGoToSettings}
            className="text-xs font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-700 whitespace-nowrap"
          >
            Atur Pemetaan Kolom
          </button>
        </div>
      )}

      {!hasMissingRequiredMapping && unknownVendorCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-amber-900">
            Ada <strong className="font-mono tabular-nums">{unknownVendorCount}</strong> baris yang belum terdeteksi sebagai <strong>PCM</strong> atau <strong>UNION</strong>. Pastikan kolom <strong>Vendor / Supplier</strong> sudah dipetakan dengan benar.
          </p>
          <button
            type="button"
            onClick={onGoToSettings}
            className="text-xs font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-700 whitespace-nowrap"
          >
            Cek Pemetaan Kolom
          </button>
        </div>
      )}

      {/* 4-column flat KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Perlu Diretur</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-semibold tracking-tight text-amber-700 tabular-nums">
            {formatNumberId(totals.totalRemaining)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totals.pendingRows} baris menunggu
          </p>
        </div>

        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Sudah Diretur</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-semibold tracking-tight text-emerald-700 tabular-nums">
            {formatNumberId(totals.totalReturned)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totals.totalReject > 0
              ? `${Math.round((totals.totalReturned / totals.totalReject) * 100)}% selesai`
              : '0% selesai'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Reject Masuk</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatNumberId(totals.totalReject)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {entries.length} total baris data
          </p>
        </div>

        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Surat Jalan Dibuat</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatNumberId(suratJalanRecords.length)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {vendorSummaries.length} vendor terdeteksi
          </p>
        </div>
      </section>

      {/* Per-Vendor Return Status Breakdown */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">Saldo Retur per Vendor</h2>
          <span className="text-xs text-slate-500">Klik Buat Surat Jalan saat vendor datang</span>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {vendorSummaries.map((vs) => {
            const pct =
              vs.totalReject > 0 ? Math.round((vs.totalReturned / vs.totalReject) * 100) : 0;

            return (
              <div
                key={vs.vendor}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 truncate">
                        {vs.vendor}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {vs.pendingRows} baris perlu diretur · {vs.totalRows} total catatan
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-slate-500">Sisa Retur</p>
                      <p
                        className={`text-xl font-mono font-semibold tabular-nums ${
                          vs.totalRemaining > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatNumberId(vs.totalRemaining)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>
                        Sudah retur: <strong className="font-mono text-slate-900">{formatNumberId(vs.totalReturned)}</strong>
                      </span>
                      <span>
                        Total masuk: <strong className="font-mono text-slate-900">{formatNumberId(vs.totalReject)}</strong> ({pct}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onFilterDataByVendor(vs.vendor, vs.totalRemaining > 0 ? 'pending' : 'all')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
                  >
                    <span>Lihat detail barang</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onCreateSuratJalanForVendor(vs.vendor)}
                    disabled={vs.totalRemaining <= 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>
                      {vs.totalRemaining > 0
                        ? 'Buat Surat Jalan'
                        : vs.totalRows === 0
                        ? 'Belum Ada Data'
                        : 'Semua Sudah Diretur'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dynamic Pivot Replacement Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Rekap Otomatis (Pengganti Pivot)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan jumlah masuk, sudah diretur, dan sisa yang perlu dikembalikan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedVendor}
              onChange={(e) => setSelectedVendor(e.target.value)}
              aria-label="Filter vendor"
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <option value="ALL">Semua Vendor</option>
              {vendorSummaries.map((v) => (
                <option key={v.vendor} value={v.vendor}>
                  {v.vendor}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setGroupMode('blister')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  groupMode === 'blister'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Blister
              </button>
              <button
                type="button"
                onClick={() => setGroupMode('reason')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  groupMode === 'reason'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Alasan Reject
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 text-left">Vendor</th>
                <th className="py-2.5 px-4 text-left">
                  {groupMode === 'blister' ? 'Nama Blister' : 'Alasan Reject'}
                </th>
                <th className="py-2.5 px-4 text-left">Tanggal</th>
                <th className="py-2.5 px-4 text-right">Baris</th>
                <th className="py-2.5 px-4 text-right">Total Reject</th>
                <th className="py-2.5 px-4 text-right">Sudah Diretur</th>
                <th className="py-2.5 px-4 text-right">Perlu Diretur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pivotRows.map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                    {row.vendor}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    <div>{row.label}</div>
                    {groupMode === 'blister' && row.secondary && (
                      <div className="text-[11px] font-mono text-slate-500 font-normal">
                        {row.secondary}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                    {row.latestDate ? formatDateId(row.latestDate) : '-'}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                    {row.rowCount}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                    {formatNumberId(row.totalReject)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-emerald-700 tabular-nums">
                    {formatNumberId(row.totalReturned)}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums ${
                      row.totalRemaining > 0 ? 'text-amber-700' : 'text-slate-400'
                    }`}
                  >
                    {formatNumberId(row.totalRemaining)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
