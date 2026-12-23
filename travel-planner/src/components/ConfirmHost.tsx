import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';

/** askConfirm()으로 여는 앱 안의 확인 창 */
export default function ConfirmHost() {
  const d = useStore((s) => s.confirmDialog);
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!d) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        d.resolve(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [d]);
  if (!d) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/40 p-4 print:hidden"
      onPointerDown={() => d.resolve(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <p className="text-sm leading-relaxed whitespace-pre-line text-slate-800">{d.message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-100" onClick={() => d.resolve(false)}>
            취소
          </button>
          <button
            ref={okRef}
            className={`rounded-md px-4 py-2 text-sm font-medium text-white ${
              d.danger ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-900 hover:bg-slate-700'
            }`}
            onClick={() => d.resolve(true)}
          >
            {d.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
