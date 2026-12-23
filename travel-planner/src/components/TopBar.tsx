import type { Trip } from '../types';
import { formatRange } from '../lib/dates';
import { formatTotals, sumByCurrency } from '../lib/money';
import { SCHEMA_VERSION, downloadJson } from '../lib/storage';
import { useStore } from '../store/useStore';
import { inFrame } from '../lib/claude';
import CloudStatus from './CloudStatus';

const btn = 'rounded-md px-2.5 py-1.5 text-sm hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent';

export default function TopBar({ trip, onSettings }: { trip: Trip; onSettings: () => void }) {
  const canUndo = useStore((s) => s.past.length > 0 || s.pending !== null);
  const canRedo = useStore((s) => s.future.length > 0);
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const total = formatTotals(sumByCurrency([...trip.events, ...trip.allDayEvents]));

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 bg-white px-4 py-2.5 print:hidden">
      <a href="#" className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100">
        ← 목록
      </a>
      <div className="min-w-0">
        <h1 className="truncate text-lg leading-tight font-bold">{trip.name}</h1>
        <div className="truncate text-xs text-slate-500">
          {trip.destination && `📍 ${trip.destination} · `}
          {formatRange(trip.startDate, trip.endDate)}
        </div>
      </div>
      <div className="rounded-md bg-amber-50 px-3 py-1 text-sm text-amber-800" title="통화별 합계(환율 변환 없음)">
        💰 총 예상 비용 <span className="font-semibold">{total || '0'}</span>
      </div>
      <CloudStatus />
      <div className="ml-auto flex items-center gap-1">
        <button className={btn} disabled={!canUndo} onClick={undo} title="실행 취소 (Ctrl+Z)">
          ↶ 취소
        </button>
        <button className={btn} disabled={!canRedo} onClick={redo} title="다시 실행 (Ctrl+Shift+Z)">
          ↷ 다시
        </button>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <button className={btn} onClick={onSettings}>
          ⚙️ 설정
        </button>
        <button
          className={btn}
          onClick={async () => {
            const r = await downloadJson(`${trip.name}.json`, { schemaVersion: SCHEMA_VERSION, trips: [trip] });
            if (r === 'failed') useStore.getState().showToast({ message: '이 화면에서는 파일을 저장할 수 없어요.' });
          }}
        >
          ⬇️ 내보내기
        </button>
        {!inFrame() && (
          <button className={btn} onClick={() => window.print()}>
            🖨️ 인쇄
          </button>
        )}
      </div>
    </header>
  );
}
