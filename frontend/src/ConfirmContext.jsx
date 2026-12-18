import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { AlertTriangle, Info, Trash2, X } from 'lucide-react';

const ConfirmContext = createContext({
  confirm: async () => false
});

export function useConfirm() {
  return useContext(ConfirmContext);
}

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const closeWith = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(result);
  }, []);

  const confirm = useCallback((options) => {
    const normalized = typeof options === 'string'
      ? { message: options }
      : (options || {});

    return new Promise((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setDialog({
        title: normalized.title || 'İşlemi Onayla',
        message: normalized.message || 'Bu işlemi gerçekleştirmek istiyor musunuz?',
        confirmText: normalized.confirmText || 'Onayla',
        cancelText: normalized.cancelText || 'Vazgeç',
        tone: normalized.tone || 'danger'
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeWith(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, closeWith]);

  const isDanger = dialog?.tone === 'danger';
  const isWarning = dialog?.tone === 'warning';

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {dialog && (
        <div
          className="advisor-modal-backdrop fixed inset-0 z-[110] flex items-center justify-center bg-[#0a1628]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-confirm-dialog-title"
          aria-describedby="app-confirm-dialog-desc"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeWith(false);
          }}
        >
          <div className="advisor-modal-panel w-full max-w-[420px] rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_24px_60px_rgba(10,22,40,0.2)] sm:p-6">
            <div className="flex items-start gap-3.5">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                  isDanger
                    ? 'bg-red-50 text-red-600'
                    : isWarning
                      ? 'bg-[#FFF7D6] text-[#8A6A00]'
                      : 'bg-blue-50 text-[#003366]'
                }`}
              >
                {isDanger ? (
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                ) : isWarning ? (
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Info className="h-5 w-5" aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3
                    id="app-confirm-dialog-title"
                    className="text-[15px] font-bold leading-snug text-[#003366]"
                  >
                    {dialog.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => closeWith(false)}
                    aria-label="Kapat"
                    className="-mr-1 -mt-1 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <p
                  id="app-confirm-dialog-desc"
                  className="mt-1.5 text-[13px] leading-relaxed text-slate-600"
                >
                  {dialog.message}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => closeWith(false)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003366]"
              >
                {dialog.cancelText}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => closeWith(true)}
                className={`h-9 rounded-xl px-4 text-xs font-bold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                  isDanger
                    ? 'bg-red-600 hover:bg-red-700 focus-visible:ring-red-600'
                    : 'bg-[#003366] hover:bg-[#002244] focus-visible:ring-[#003366]'
                }`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
