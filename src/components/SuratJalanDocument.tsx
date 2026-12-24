import { useEffect } from 'react';
import { Download, Printer } from 'lucide-react';
import { SuratJalanItem, SuratJalanRecord, VendorProfile } from '../types';
import { formatDateId, formatFullDateId, formatNumberId } from '../lib/sheetMapper';

export type PaperLayout = 'a4-lr' | 'a4-tb' | 'a5-l' | 'a5-p';
export type CopyMode = 'asli-arsip' | 'duplikat';
export type DetailMode = 'separate' | 'merged';

export const LAYOUT_META: Record<
  PaperLayout,
  { label: string; description: string; pageCss: string; previewMaxW: string }
> = {
  'a4-lr': {
    label: 'A4 ÷ 2 (Kiri-Kanan)',
    description: 'A4 Landscape (297 × 210 mm) · Kiri Penerima, Kanan Pengirim',
    pageCss: '@page { size: A4 landscape; margin: 6mm; }',
    previewMaxW: 'max-w-[960px]',
  },
  'a4-tb': {
    label: 'A4 ÷ 2 (Atas-Bawah)',
    description: 'A4 Portrait (210 × 297 mm) · Atas Penerima, Bawah Pengirim',
    pageCss: '@page { size: A4 portrait; margin: 6mm; }',
    previewMaxW: 'max-w-[700px]',
  },
  'a5-l': {
    label: 'A5 Landscape',
    description: 'A5 Landscape (210 × 148 mm) · 1 lembar per halaman',
    pageCss: '@page { size: A5 landscape; margin: 6mm; }',
    previewMaxW: 'max-w-[720px]',
  },
  'a5-p': {
    label: 'A5 Portrait',
    description: 'A5 Portrait (148 × 210 mm) · 1 lembar per halaman',
    pageCss: '@page { size: A5 portrait; margin: 6mm; }',
    previewMaxW: 'max-w-[540px]',
  },
};

export function useDynamicPrintPageStyle(active: boolean, layout: PaperLayout) {
  useEffect(() => {
    if (!active) return;
    const styleId = 'dynamic-print-page-style';
    let el = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = styleId;
      document.head.appendChild(el);
    }
    el.textContent = `@media print { ${LAYOUT_META[layout].pageCss} }`;
    return () => {
      el?.remove();
    };
  }, [active, layout]);
}

export function triggerPrintWithDocumentTitle(nomorSJ: string) {
  const prevTitle = document.title;
  const safeNo = (nomorSJ || 'Draft').replace(/[/\\:*?"<>|]/g, '-');
  document.title = `Surat Jalan ${safeNo}`;
  window.print();
  setTimeout(() => {
    document.title = prevTitle;
  }, 300);
}

export function SuratJalanPreviewToolbar({
  layout,
  onChangeLayout,
  copyMode,
  onChangeCopyMode,
  detailMode,
  onChangeDetailMode,
  onPrint,
  onDownloadPdf,
  compact = false,
}: {
  layout: PaperLayout;
  onChangeLayout: (l: PaperLayout) => void;
  copyMode: CopyMode;
  onChangeCopyMode: (c: CopyMode) => void;
  detailMode: DetailMode;
  onChangeDetailMode: (d: DetailMode) => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`bg-white border border-slate-200 rounded-xl ${
        compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-3.5'
      } shadow-xs no-print`}
    >
      <div className="space-y-2.5">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(Object.keys(LAYOUT_META) as PaperLayout[]).map((key) => {
            const active = layout === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangeLayout(key)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {LAYOUT_META[key].label}
              </button>
            );
          })}
        </div>

        <div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeCopyMode('asli-arsip')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                copyMode === 'asli-arsip'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Asli + Arsip
            </button>
            <button
              type="button"
              onClick={() => onChangeCopyMode('duplikat')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                copyMode === 'duplikat'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Duplikat Sama
            </button>
          </div>
        </div>
      </div>

      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-700">Tampilan Rincian:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeDetailMode('separate')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                detailMode === 'separate'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lampiran Terpisah
            </button>
            <button
              type="button"
              onClick={() => onChangeDetailMode('merged')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                detailMode === 'merged'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gabung di Surat
            </button>
          </div>
        </div>
        <span className="text-[11px] text-slate-500">
          {detailMode === 'separate'
            ? 'Rincian dicetak pada lembar lampiran tersendiri'
            : 'Rincian digabung langsung di tabel surat'}
        </span>
      </div>

      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
        <span className="text-[11px] text-slate-500">{LAYOUT_META[layout].description}</span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Langsung</span>
          </button>
          <button
            type="button"
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function splitBullets(text?: string): string[] {
  if (!text) return [];
  return text
    .split('\n')
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

interface GroupedLotRow {
  key: string;
  lot: string;
  qty: number;
  unit: string;
  reasons: Array<{ label: string; qty: number }>;
  reasonSummary: string;
  dates: string[];
  notes: string[];
  bullets: string[];
}

function groupItemsByLot(items: SuratJalanItem[]): GroupedLotRow[] {
  const map = new Map<
    string,
    {
      lot: string;
      qty: number;
      unit: string;
      reasonMap: Map<string, { label: string; qty: number }>;
      dateSet: Set<string>;
      noteSet: Set<string>;
      bulletSet: Set<string>;
    }
  >();

  for (const item of items) {
    const lotLabel = (item.batch || item.itemName || '').trim();
    const key = lotLabel ? lotLabel.toLowerCase() : `__empty_${item.entryId}`;
    const existing = map.get(key) ?? {
      lot: lotLabel && lotLabel !== '(Tanpa Nomor Lot)' ? lotLabel : item.itemName || '',
      qty: 0,
      unit: item.unit || 'Pcs',
      reasonMap: new Map<string, { label: string; qty: number }>(),
      dateSet: new Set<string>(),
      noteSet: new Set<string>(),
      bulletSet: new Set<string>(),
    };

    existing.qty += item.qtySent;

    const cleanReason = (item.reason || '').trim();
    if (cleanReason && cleanReason !== '-') {
      const rKey = cleanReason.toLowerCase();
      const prevReason = existing.reasonMap.get(rKey) ?? { label: cleanReason, qty: 0 };
      prevReason.qty += item.qtySent;
      existing.reasonMap.set(rKey, prevReason);
    }

    if (item.tanggalReject && item.tanggalReject !== '-') {
      existing.dateSet.add(item.tanggalReject);
    }
    if (item.notes && item.notes.trim()) {
      existing.noteSet.add(item.notes.trim());
    }
    for (const b of splitBullets(item.attachmentDetails)) {
      existing.bulletSet.add(b);
    }

    map.set(key, existing);
  }

  return Array.from(map.entries()).map(([key, g]) => {
    const reasons = Array.from(g.reasonMap.values());
    const reasonSummary = reasons
      .map((r) => `${r.label}: ${formatNumberId(r.qty)}`)
      .join(', ');

    return {
      key,
      lot: g.lot,
      qty: g.qty,
      unit: g.unit,
      reasons,
      reasonSummary,
      dates: Array.from(g.dateSet),
      notes: Array.from(g.noteSet),
      bullets: Array.from(g.bulletSet),
    };
  });
}

function SuratJalanCopySheet({
  record,
  copyLabel,
  vendorProfile,
  detailMode,
  compact,
}: {
  record: SuratJalanRecord;
  copyLabel: string;
  vendorProfile?: VendorProfile;
  detailMode: DetailMode;
  compact: boolean;
}) {
  const sigCols = record.signatureColumns === 3 ? 3 : 2;
  const recipientDisplay = record.recipientName?.trim() || record.vendor || '—';

  const groupedRows = groupItemsByLot(record.items);

  const displayRows = groupedRows.map((g, idx) => {
    const isPlaceholder = !g.lot.trim();
    const noteFallback = g.notes.join(' · ');
    const noteText =
      detailMode === 'separate' && g.reasons.length > 0
        ? g.reasonSummary
        : g.reasonSummary || noteFallback;

    return {
      key: `${g.key}-${idx}`,
      name: isPlaceholder ? 'Nama barang...' : g.lot,
      isPlaceholder,
      qty: g.qty,
      unit: g.unit,
      note: noteText,
      bullets: detailMode === 'merged' ? g.bullets : [],
    };
  });

  const nonEmptyItemCount = groupedRows.filter((g) => g.lot.trim().length > 0).length;

  return (
    <div
      className={`bg-white flex flex-col border-t-[3.5px] border-slate-900 text-slate-900 ${
        compact ? 'p-3.5 sm:p-4' : 'p-5 sm:p-6'
      } h-full min-h-0`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-900">
        <div className="min-w-0">
          <h2
            className={`font-extrabold tracking-tight text-slate-900 uppercase leading-none ${
              compact ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'
            }`}
          >
            SURAT JALAN
          </h2>
        </div>
        <div className="text-right shrink-0 leading-tight space-y-0.5">
          <p
            className={`font-bold tracking-wider uppercase text-slate-900 ${
              compact ? 'text-[7.5px] sm:text-[8px]' : 'text-[8.5px] sm:text-[9px]'
            }`}
          >
            {copyLabel}
          </p>
          <p
            className={`font-bold font-mono text-slate-900 tabular-nums ${
              compact ? 'text-[9px] sm:text-[10px]' : 'text-[10.5px] sm:text-[11px]'
            }`}
          >
            No. {record.nomorSJ || '-'}
          </p>
          <p
            className={`text-slate-600 ${
              compact ? 'text-[8.5px] sm:text-[9px]' : 'text-[9.5px] sm:text-[10px]'
            }`}
          >
            Tanggal: {formatFullDateId(record.tanggal)}
          </p>
          {record.poRef && (
            <p className="text-[8px] font-mono text-slate-600">
              PO / Ref: {record.poRef}
            </p>
          )}
        </div>
      </div>

      {/* Recipient */}
      <div className="py-2 space-y-0.5">
        <p className="text-[7.5px] font-semibold uppercase tracking-wider text-slate-500">
          KEPADA YTH.
        </p>
        <p
          className={`font-bold text-slate-900 leading-snug ${
            compact ? 'text-[11px]' : 'text-xs sm:text-[13px]'
          }`}
        >
          {recipientDisplay}
        </p>
        {vendorProfile?.address && (
          <p className="text-[8.5px] text-slate-600 leading-snug">
            {vendorProfile.address}
          </p>
        )}
        {(vendorProfile?.picName || vendorProfile?.phone) && (
          <p className="text-[8.5px] text-slate-600">
            {[vendorProfile.picName && `PIC: ${vendorProfile.picName}`, vendorProfile.phone]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
      </div>

      {/* Items Table */}
      <div className="mt-0.5">
        <table className="w-full border-collapse">
          <thead>
            <tr
              className={`border-y border-slate-900 font-bold text-slate-900 ${
                compact ? 'text-[8.5px]' : 'text-[9.5px] sm:text-[10px]'
              }`}
            >
              <th className="py-1 px-1 text-left w-5">No</th>
              <th className="py-1 px-1 text-left">Nama Barang</th>
              <th className="py-1 px-1 text-right w-10">Qty</th>
              <th className="py-1 px-1 text-left w-11">Satuan</th>
              <th className="py-1 px-1 text-left">Keterangan</th>
            </tr>
          </thead>
          <tbody
            className={`divide-y divide-slate-200 ${
              compact ? 'text-[8.5px] sm:text-[9px]' : 'text-[10px] sm:text-[10.5px]'
            }`}
          >
            {displayRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-3 px-1 text-center text-slate-400 italic">
                  Belum ada barang dipilih
                </td>
              </tr>
            ) : (
              displayRows.map((row, idx) => (
                <tr key={row.key}>
                  <td className="py-1 px-1 text-slate-500 tabular-nums align-top">
                    {idx + 1}
                  </td>
                  <td className="py-1 px-1 text-slate-900 align-top">
                    <div className={row.isPlaceholder ? 'italic text-slate-400' : ''}>
                      {row.name}
                    </div>
                    {row.bullets.length > 0 && (
                      <ul className="mt-0.5 pl-3 list-disc text-[8px] text-slate-600 space-y-0.5">
                        {row.bullets.map((b, bIdx) => (
                          <li key={bIdx}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="py-1 px-1 text-right font-mono font-semibold text-slate-900 tabular-nums align-top">
                    {formatNumberId(row.qty)}
                  </td>
                  <td className="py-1 px-1 text-slate-700 align-top">{row.unit}</td>
                  <td className="py-1 px-1 text-slate-600 align-top">{row.note}</td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr
              className={`border-y border-slate-900 bg-slate-50/80 font-bold text-slate-900 ${
                compact ? 'text-[8.5px]' : 'text-[9.5px] sm:text-[10px]'
              }`}
            >
              <td colSpan={3} className="py-1 px-1 text-left">
                Total: {nonEmptyItemCount} jenis barang
              </td>
              <td colSpan={2} className="py-1 px-1 text-right font-mono tabular-nums">
                Total Qty: {formatNumberId(record.totalQty)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Flexible blank receipt body */}
      <div className={compact ? 'flex-1 min-h-8' : 'flex-1 min-h-14'} />

      {record.notes && (
        <p className="text-[8.5px] text-slate-600 mb-2 leading-snug">
          <span className="font-semibold text-slate-800">Catatan:</span> {record.notes}
        </p>
      )}

      {/* Signature Block: 2 Kolom or 3 Kolom (+ Mengetahui) */}
      <div
        className={`border-t border-slate-200 pt-2.5 grid gap-4 text-center ${
          sigCols === 3 ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <div>
          <p className={`${compact ? 'text-[8.5px]' : 'text-[9.5px]'} font-bold text-slate-900`}>
            Yang Menyerahkan,
          </p>
          <p className="text-[7.5px] text-slate-500">Pengirim / Gudang</p>
          <div className={compact ? 'h-8' : 'h-12'} />
          <div className="border-t border-slate-900 w-[86%] mx-auto pt-0.5">
            <p className="text-[8px] text-slate-600 truncate">
              ( {record.staffSentul || '.........................'} )
            </p>
          </div>
        </div>

        {sigCols === 3 && (
          <div>
            <p className={`${compact ? 'text-[8.5px]' : 'text-[9.5px]'} font-bold text-slate-900`}>
              Mengetahui,
            </p>
            <p className="text-[7.5px] text-slate-500">Atasan / Kepala Gudang</p>
            <div className={compact ? 'h-8' : 'h-12'} />
            <div className="border-t border-slate-900 w-[86%] mx-auto pt-0.5">
              <p className="text-[8px] text-slate-600 truncate">
                ( {record.adminName || '.........................'} )
              </p>
            </div>
          </div>
        )}

        <div>
          <p className={`${compact ? 'text-[8.5px]' : 'text-[9.5px]'} font-bold text-slate-900`}>
            Penerima,
          </p>
          <p className="text-[7.5px] text-slate-500">Tanda Tangan &amp; Stempel</p>
          <div className={compact ? 'h-8' : 'h-12'} />
          <div className="border-t border-slate-900 w-[86%] mx-auto pt-0.5">
            <p className="text-[8px] text-slate-600 truncate">
              ( {record.driverOrCourier || '.........................'} )
            </p>
            <p className="text-[7px] text-slate-400 mt-0.5 tabular-nums">
              Tgl/Jam: ___/___/_____ __:__
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SuratJalanPaperPreview({
  record,
  vendorProfile,
  layout,
  copyMode,
  detailMode,
  fullWidthPreview = false,
}: {
  record: SuratJalanRecord;
  vendorProfile?: VendorProfile;
  layout: PaperLayout;
  copyMode: CopyMode;
  detailMode: DetailMode;
  fullWidthPreview?: boolean;
}) {
  const isDual = layout === 'a4-lr' || layout === 'a4-tb';
  const copy1Label =
    copyMode === 'asli-arsip' ? 'LEMBAR 1 · ASLI (PENERIMA)' : 'ASLI (PENERIMA)';
  const copy2Label =
    copyMode === 'asli-arsip' ? 'LEMBAR 2 · ARSIP (PENGIRIM)' : 'ASLI (PENERIMA)';

  const attachmentRows = record.items.filter(
    (item) => splitBullets(item.attachmentDetails).length > 0
  );
  const showLampiranPage =
    detailMode === 'separate' &&
    (attachmentRows.length > 0 || record.items.length > 0);

  return (
    <div className="space-y-5 print:space-y-0 w-full flex flex-col items-center">
      {/* Main Sheet */}
      <div
        className={`w-full ${
          fullWidthPreview ? LAYOUT_META[layout].previewMaxW : 'max-w-full'
        } bg-white border border-slate-200 shadow-md print-sheet-frame overflow-hidden ${
          layout === 'a4-lr'
            ? 'grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 sm:aspect-[297/210] print:h-[196mm]'
            : layout === 'a4-tb'
            ? 'grid grid-cols-1 grid-rows-2 aspect-[210/297] print:h-[283mm]'
            : layout === 'a5-l'
            ? 'aspect-[210/148] print:h-[134mm]'
            : 'aspect-[148/210] print:h-[196mm]'
        }`}
      >
        <div
          className={
            layout === 'a4-lr'
              ? 'border-b sm:border-b-0 sm:border-r print:border-b-0 print:border-r border-dashed border-slate-300 h-full min-h-0'
              : layout === 'a4-tb'
              ? 'border-b border-dashed border-slate-300 h-full min-h-0'
              : 'h-full min-h-0'
          }
        >
          <SuratJalanCopySheet
            record={record}
            copyLabel={copy1Label}
            vendorProfile={vendorProfile}
            detailMode={detailMode}
            compact={isDual}
          />
        </div>

        {isDual && (
          <div className="h-full min-h-0">
            <SuratJalanCopySheet
              record={record}
              copyLabel={copy2Label}
              vendorProfile={vendorProfile}
              detailMode={detailMode}
              compact={isDual}
            />
          </div>
        )}
      </div>

      {/* Separate Lampiran Page */}
      {showLampiranPage && (
        <div
          className={`w-full ${
            fullWidthPreview ? LAYOUT_META[layout].previewMaxW : 'max-w-full'
          } bg-white border border-slate-200 shadow-md print-sheet-frame print-page-break border-t-[3.5px] border-t-slate-900 p-5 sm:p-6 text-slate-900`}
        >
          <div className="flex items-start justify-between gap-4 pb-2.5 border-b border-slate-900">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight uppercase">
                LAMPIRAN SURAT JALAN
              </h2>
              <p className="text-[10.5px] text-slate-600 mt-0.5">
                Rincian Barang · Kepada:{' '}
                <strong className="text-slate-900">
                  {record.recipientName || record.vendor || '—'}
                </strong>
              </p>
            </div>
            <div className="text-right shrink-0 leading-tight space-y-0.5">
              <p className="text-[10.5px] font-bold font-mono text-slate-900 tabular-nums">
                No. {record.nomorSJ || '-'}
              </p>
              <p className="text-[9.5px] text-slate-600">
                Tanggal: {formatFullDateId(record.tanggal)}
              </p>
              {record.poRef && (
                <p className="text-[9px] font-mono text-slate-600">
                  PO / Ref: {record.poRef}
                </p>
              )}
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-[10px]">
              <thead>
                <tr className="border-y border-slate-900 bg-slate-50 font-bold text-slate-900">
                  <th className="py-1.5 px-1.5 text-left w-7">No</th>
                  <th className="py-1.5 px-1.5 text-left">Tgl Reject</th>
                  <th className="py-1.5 px-1.5 text-left">Nomor Lot</th>
                  <th className="py-1.5 px-1.5 text-left">Total Alasan Reject</th>
                  <th className="py-1.5 px-1.5 text-right w-14">Qty</th>
                  <th className="py-1.5 px-1.5 text-left w-14">Satuan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {groupItemsByLot(record.items).map((group, idx) => (
                  <tr key={`lamp-${group.key}-${idx}`}>
                    <td className="py-1.5 px-1.5 text-slate-500 tabular-nums align-top">
                      {idx + 1}
                    </td>
                    <td className="py-1.5 px-1.5 text-slate-700 whitespace-nowrap align-top">
                      {group.dates.length > 0
                        ? group.dates.map((d) => formatDateId(d)).join(', ')
                        : '-'}
                    </td>
                    <td className="py-1.5 px-1.5 align-top font-mono font-medium text-slate-900">
                      {group.lot || '-'}
                    </td>
                    <td className="py-1.5 px-1.5 text-slate-700 align-top">
                      {group.reasons.length > 0 ? (
                        <ul className="pl-3 list-disc space-y-0.5 text-[9.5px]">
                          {group.reasons.map((r) => (
                            <li key={r.label}>
                              <span className="font-medium text-slate-900">{r.label}</span>:{' '}
                              <span className="font-mono tabular-nums">
                                {formatNumberId(r.qty)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span>-</span>
                      )}
                      {group.bullets.length > 0 && (
                        <ul className="mt-1 pl-3 list-disc text-[9px] text-slate-600 space-y-0.5">
                          {group.bullets.map((b, bIdx) => (
                            <li key={bIdx}>{b}</li>
                          ))}
                        </ul>
                      )}
                      {group.notes.length > 0 && (
                        <div className="mt-0.5 text-[9px] text-slate-500">
                          {group.notes.join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="py-1.5 px-1.5 text-right font-mono font-semibold text-slate-900 tabular-nums align-top">
                      {formatNumberId(group.qty)}
                    </td>
                    <td className="py-1.5 px-1.5 text-slate-700 align-top">
                      {group.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-y border-slate-900 bg-slate-50 font-bold text-slate-900">
                  <td colSpan={4} className="py-1.5 px-1.5 text-left">
                    Total: {groupItemsByLot(record.items).length} nomor lot
                  </td>
                  <td className="py-1.5 px-1.5 text-right font-mono tabular-nums">
                    Total Qty: {formatNumberId(record.totalQty)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
