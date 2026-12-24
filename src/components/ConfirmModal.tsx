import { useState } from 'react';
import { X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ConfirmDialogState } from '../types';

interface ConfirmModalProps {
  state: ConfirmDialogState | null;
  onClose: () => void;
}

export function ConfirmModal({ state, onClose }: ConfirmModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!state || !state.isOpen) return null;

  const isDanger = state.variant === 'danger';

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await state.onConfirm();
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            {isDanger ? (
              <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-blue-700 mt-0.5 shrink-0" />
            )}
            <h3 id="confirm-modal-title" className="text-base font-semibold text-slate-900">
              {state.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-3">
          <p className="text-sm text-slate-600 leading-relaxed">{state.description}</p>

          {state.details && state.details.length > 0 && (
            <ul className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 space-y-1.5 text-xs text-slate-700">
              {state.details.map((detail, idx) => (
                <li key={idx} className="leading-relaxed">
                  {detail}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 bg-slate-50 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {state.cancelLabel ?? 'Batal'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {isSubmitting ? 'Menyimpan...' : state.confirmLabel ?? 'Konfirmasi & Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}
