import { useEffect } from 'react';
import { useStore } from '../store/useStore';

export default function Toast() {
  const toast = useStore((s) => s.toast);
  const hide = useStore((s) => s.hideToast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(hide, 5000);
    return () => clearTimeout(t);
  }, [toast, hide]);
  if (!toast) return null;
  return (
    <div className="fixed bottom-6 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-lg bg-slate-900 px-4 py-2.5 text-sm text-white shadow-xl print:hidden">
      <span>{toast.message}</span>
      {toast.actionLabel && (
        <button
          className="font-semibold text-amber-300 hover:underline"
          onClick={() => {
            toast.onAction?.();
            hide();
          }}
        >
          {toast.actionLabel}
        </button>
      )}
      <button className="text-slate-400 hover:text-white" onClick={hide} aria-label="닫기">
        ✕
      </button>
    </div>
  );
}
