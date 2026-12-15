import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { Check, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext({
  showToast: () => {},
  showSuccess: () => {},
  showError: () => {},
  showInfo: () => {},
  dismissToast: () => {}
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastCard({ message, type = 'success', onClose, className = '' }) {
  const isError = type === 'error';
  const isInfo = type === 'info';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`toast-enter pointer-events-auto flex min-w-[280px] max-w-[420px] items-center gap-3 rounded-xl border border-white/10 bg-[#141923] px-4 py-3 text-white shadow-[0_14px_34px_rgba(10,22,40,0.34)] ${className}`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          isError
            ? 'bg-red-500 text-white'
            : isInfo
              ? 'bg-[#F2C94C] text-[#003366]'
              : 'bg-emerald-500 text-white'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
        ) : isInfo ? (
          <Info className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Check className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
        )}
      </span>

      <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-white">
        {message}
      </span>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Bildirimi kapat"
          className="shrink-0 rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success', duration = 4500) => {
    const text = String(message || '').trim();
    if (!text) return;

    const id = nextIdRef.current;
    nextIdRef.current += 1;

    setToasts((prev) => [...prev.slice(-3), { id, message: text, type }]);

    if (duration > 0) {
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, duration);
      timersRef.current.set(id, timer);
    }
  }, [dismissToast]);

  const showSuccess = useCallback((message, duration) => {
    showToast(message, 'success', duration);
  }, [showToast]);

  const showError = useCallback((message, duration) => {
    showToast(message, 'error', duration ?? 5500);
  }, [showToast]);

  const showInfo = useCallback((message, duration) => {
    showToast(message, 'info', duration);
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, showSuccess, showError, showInfo, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-5 right-5 z-[100] flex max-w-[calc(100vw-2.5rem)] flex-col items-end gap-2.5"
      >
        {toasts.map((toast) => (
          <ToastCard
            key={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={() => dismissToast(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
