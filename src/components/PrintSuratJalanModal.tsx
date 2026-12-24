import { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { SuratJalanRecord, VendorProfile } from '../types';
import {
  CopyMode,
  DetailMode,
  PaperLayout,
  SuratJalanPaperPreview,
  SuratJalanPreviewToolbar,
  triggerPrintWithDocumentTitle,
  useDynamicPrintPageStyle,
} from './SuratJalanDocument';

interface PrintSuratJalanModalProps {
  record: SuratJalanRecord | null;
  companyName: string;
  warehouseLocation: string;
  vendorProfile?: VendorProfile;
  onCancelSuratJalan?: (record: SuratJalanRecord) => void;
  onClose: () => void;
}

export function PrintSuratJalanModal({
  record,
  vendorProfile,
  onCancelSuratJalan,
  onClose,
}: PrintSuratJalanModalProps) {
  const [layout, setLayout] = useState<PaperLayout>('a4-lr');
  const [copyMode, setCopyMode] = useState<CopyMode>('asli-arsip');
  const [detailMode, setDetailMode] = useState<DetailMode>('separate');

  useDynamicPrintPageStyle(Boolean(record), layout);

  if (!record) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-100/95 overflow-y-auto flex flex-col items-center p-3 sm:p-6 print-only-sheet">
      <div className="w-full max-w-[980px] space-y-3 mb-5 no-print">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs font-medium text-slate-600 truncate">
            Pratinjau Surat Jalan ·{' '}
            <span className="font-mono font-semibold text-slate-900">{record.nomorSJ}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onCancelSuratJalan && (
              <button
                type="button"
                onClick={() => onCancelSuratJalan(record)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Batalkan SJ</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg"
              aria-label="Tutup pratinjau"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <SuratJalanPreviewToolbar
          layout={layout}
          onChangeLayout={setLayout}
          copyMode={copyMode}
          onChangeCopyMode={setCopyMode}
          detailMode={detailMode}
          onChangeDetailMode={setDetailMode}
          onPrint={() => triggerPrintWithDocumentTitle(record.nomorSJ)}
          onDownloadPdf={() => triggerPrintWithDocumentTitle(record.nomorSJ)}
        />
      </div>

      <SuratJalanPaperPreview
        record={record}
        vendorProfile={vendorProfile}
        layout={layout}
        copyMode={copyMode}
        detailMode={detailMode}
        fullWidthPreview
      />
    </div>
  );
}
