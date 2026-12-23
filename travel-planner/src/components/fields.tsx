import { useStore } from '../store/useStore';

/**
 * 텍스트 입력: 입력 중에는 기록 없이 실시간 반영하고,
 * 포커스가 빠질 때 실행 취소 1단계로 기록한다.
 */
export function TextField({
  value,
  onLive,
  placeholder,
  multiline,
  className = '',
  ariaLabel,
}: {
  value: string | undefined;
  onLive: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const props = {
    value: value ?? '',
    placeholder,
    'aria-label': ariaLabel ?? placeholder,
    onFocus: () => useStore.getState().beginEdit(),
    onBlur: () => useStore.getState().endEdit(),
    className: `w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-400 ${className}`,
  };
  return multiline ? (
    <textarea {...props} rows={4} onChange={(e) => onLive(e.target.value)} />
  ) : (
    <input {...props} onChange={(e) => onLive(e.target.value)} />
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <div className="mb-1 text-xs font-semibold text-slate-500">{children}</div>;
}
