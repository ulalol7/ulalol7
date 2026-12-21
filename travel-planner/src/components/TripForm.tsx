import { useState } from 'react';
import type { TripFormValues } from '../types';
import { addDaysStr, todayStr, tripLength } from '../lib/dates';
import { MAX_TRIP_DAYS } from '../lib/storage';

export function defaultFormValues(): TripFormValues {
  const start = addDaysStr(todayStr(), 7);
  return {
    name: '',
    destination: '',
    startDate: start,
    endDate: addDaysStr(start, 3),
    dayStartHour: 6,
    dayEndHour: 24,
    snapMinutes: 30,
  };
}

export function validate(v: TripFormValues): string | null {
  if (!v.name.trim()) return '여행 이름을 입력하세요.';
  if (!v.startDate || !v.endDate) return '시작일과 종료일을 입력하세요.';
  if (v.endDate < v.startDate) return '종료일은 시작일과 같거나 그 이후여야 해요.';
  if (tripLength(v.startDate, v.endDate) > MAX_TRIP_DAYS) return `여행 기간은 최대 ${MAX_TRIP_DAYS}일까지 가능해요.`;
  if (v.dayEndHour - v.dayStartHour < 2) return '하루 표시 시간은 2시간 이상이어야 해요.';
  return null;
}

const inputCls =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-400';

export default function TripForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: TripFormValues;
  submitLabel: string;
  onSubmit: (v: TripFormValues) => void;
  onCancel?: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof TripFormValues>(k: K, val: TripFormValues[K]) => setV((p) => ({ ...p, [k]: val }));
  const days = v.startDate && v.endDate && v.endDate >= v.startDate ? tripLength(v.startDate, v.endDate) : 0;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const err = validate(v);
        setError(err);
        if (!err) onSubmit(v);
      }}
    >
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">여행 이름 *</span>
        <input autoFocus className={inputCls} value={v.name} placeholder="예: 도쿄 3박 4일" onChange={(e) => set('name', e.target.value)} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">여행지 (선택)</span>
        <input className={inputCls} value={v.destination} placeholder="예: 일본 도쿄" onChange={(e) => set('destination', e.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">시작일 *</span>
          <input
            type="date"
            className={inputCls}
            value={v.startDate}
            onChange={(e) => {
              const s = e.target.value;
              setV((p) => ({ ...p, startDate: s, endDate: p.endDate < s ? s : p.endDate }));
            }}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">종료일 *</span>
          <input type="date" className={inputCls} value={v.endDate} min={v.startDate} onChange={(e) => set('endDate', e.target.value)} />
        </label>
      </div>
      {days > 0 && (
        <div className="text-sm text-slate-500">
          → {days > 1 ? `${days - 1}박 ${days}일` : '당일'}, 날짜 열 {days}개
        </div>
      )}
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">하루 시작</span>
          <select className={inputCls} value={v.dayStartHour} onChange={(e) => set('dayStartHour', Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}:00
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">하루 끝</span>
          <select className={inputCls} value={v.dayEndHour} onChange={(e) => set('dayEndHour', Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}:00
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">시간 단위</span>
          <select className={inputCls} value={v.snapMinutes} onChange={(e) => set('snapMinutes', Number(e.target.value))}>
            <option value={15}>15분</option>
            <option value={30}>30분</option>
            <option value={60}>60분</option>
          </select>
        </label>
      </div>
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <button type="button" className="rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-100" onClick={onCancel}>
            취소
          </button>
        )}
        <button type="submit" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
