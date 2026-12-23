import { useStore } from '../store/useStore';

const LABELS = {
  loading: { text: '☁️ 불러오는 중…', cls: 'text-slate-500' },
  ready: { text: '☁️ 저장됨', cls: 'text-emerald-600' },
  saving: { text: '☁️ 저장 중…', cls: 'text-slate-500' },
  offline: { text: '⚠️ 클라우드 연결 안 됨 · 이 브라우저에만 저장', cls: 'text-amber-600' },
  error: { text: '⚠️ 클라우드 저장 실패 · 이 브라우저에만 저장', cls: 'text-red-600' },
} as const;

/** 클라우드 저장 상태(Claude 아티팩트에서만 보임) */
export default function CloudStatus({ className = '' }: { className?: string }) {
  const cloud = useStore((s) => s.cloud);
  if (cloud === 'local') return null;
  const l = LABELS[cloud];
  return <div className={`text-xs whitespace-nowrap ${l.cls} ${className}`}>{l.text}</div>;
}
