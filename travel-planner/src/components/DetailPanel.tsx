import { useEffect, useState } from 'react';
import type { AllDayEvent, Category, Trip, TripEvent } from '../types';
import { CATEGORIES, CATEGORY_KEYS } from '../lib/categories';
import { dayLabel, minutesToHHMM, tripDates } from '../lib/dates';
import { CURRENCIES } from '../lib/money';
import { deleteSelection, findSelected, updateAllDay, updateEvent } from '../store/actions';
import { useStore } from '../store/useStore';
import ChecklistEditor from './ChecklistEditor';
import LinksEditor from './LinksEditor';
import { FieldLabel, TextField } from './fields';

const mapUrl = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

export default function DetailPanel({ trip }: { trip: Trip }) {
  const selected = useStore((s) => s.selected);
  const setUI = useStore((s) => s.setUI);
  const item = findSelected(trip, selected);

  // 패널이 닫힐 때 진행 중이던 텍스트 편집을 확정
  useEffect(() => () => useStore.getState().endEdit(), []);

  if (!item || !selected) return null;

  return (
    <aside
      className="fixed inset-0 z-50 flex flex-col overflow-hidden border-l border-slate-200 bg-white shadow-xl md:static md:z-auto md:w-[360px] md:shrink-0 md:shadow-none"
      onKeyDown={(e) => {
        const t = e.target as HTMLElement;
        if (e.key === 'Escape' && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) {
          e.preventDefault();
          t.blur();
        }
      }}
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <div className="text-sm font-semibold text-slate-700">{selected.kind === 'event' ? '일정 상세' : '종일 일정 상세'}</div>
        <button
          className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100"
          title="닫기 (Esc)"
          onClick={() => setUI({ panelOpen: false })}
        >
          ✕
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {selected.kind === 'event' ? (
          <EventFields key={item.id} trip={trip} ev={item as TripEvent} />
        ) : (
          <AllDayFields key={item.id} trip={trip} ev={item as AllDayEvent} />
        )}
        <button
          className="w-full rounded-md border border-red-200 py-1.5 text-sm text-red-600 hover:bg-red-50"
          onClick={() => deleteSelection(trip.id)}
        >
          일정 삭제
        </button>
      </div>
    </aside>
  );
}

function CategoryPicker({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {CATEGORY_KEYS.map((k) => {
        const c = CATEGORIES[k];
        const on = k === value;
        return (
          <button
            key={k}
            className="rounded-md border px-2 py-1 text-sm"
            style={{
              background: on ? c.color : c.light,
              color: on ? 'white' : c.color,
              borderColor: c.color,
            }}
            onClick={() => onChange(k)}
          >
            {c.icon} {c.label}
          </button>
        );
      })}
    </div>
  );
}

function PlaceField({ value, onLive }: { value?: string; onLive: (v: string) => void }) {
  return (
    <div>
      <FieldLabel>장소</FieldLabel>
      <div className="flex gap-1.5">
        <TextField value={value} onLive={onLive} placeholder="예: 도쿄역" />
        <a
          href={value ? mapUrl(value) : undefined}
          target="_blank"
          rel="noopener noreferrer"
          className={`shrink-0 rounded-md border px-2 py-1.5 text-sm whitespace-nowrap ${
            value ? 'border-slate-300 hover:bg-slate-50' : 'pointer-events-none border-slate-200 text-slate-300'
          }`}
        >
          🗺️ 지도에서 보기
        </a>
      </div>
    </div>
  );
}

function CostField({
  cost,
  currency,
  onCost,
  onCurrency,
}: {
  cost?: number;
  currency?: string;
  onCost: (v: number | undefined) => void;
  onCurrency: (c: string) => void;
}) {
  return (
    <div>
      <FieldLabel>예상 비용</FieldLabel>
      <div className="flex gap-1.5">
        <input
          type="number"
          min={0}
          value={cost ?? ''}
          placeholder="0"
          aria-label="예상 비용"
          className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-slate-500"
          onFocus={() => useStore.getState().beginEdit()}
          onBlur={() => useStore.getState().endEdit()}
          onChange={(e) => onCost(e.target.value === '' ? undefined : Number(e.target.value))}
        />
        <select
          value={currency ?? 'KRW'}
          aria-label="통화"
          className="rounded-md border border-slate-300 px-2 text-sm"
          onChange={(e) => onCurrency(e.target.value)}
        >
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

function EventFields({ trip, ev }: { trip: Trip; ev: TripEvent }) {
  const dates = tripDates(trip.startDate, trip.endDate);
  const lo = trip.dayStartHour * 60;
  const hi = trip.dayEndHour * 60;
  const up = (patch: Partial<TripEvent>, live = false) => updateEvent(trip.id, ev.id, patch, live);

  // 시작/종료 시각: 시간표와 양방향 동기화. 잘못된 조합은 적용하지 않고 오류 표시.
  const [start, setStart] = useState(ev.startMinutes);
  const [end, setEnd] = useState(ev.endMinutes);
  useEffect(() => {
    setStart(ev.startMinutes);
    setEnd(ev.endMinutes);
  }, [ev.startMinutes, ev.endMinutes]);
  const invalid = end <= start;

  const options = (from: number, to: number, current: number) => {
    const set = new Set<number>();
    for (let m = from; m <= to; m += trip.snapMinutes) set.add(m);
    set.add(current);
    return [...set].sort((a, b) => a - b);
  };
  const applyTime = (s: number, e: number) => {
    setStart(s);
    setEnd(e);
    if (e > s) up({ startMinutes: s, endMinutes: e });
  };

  return (
    <>
      <div>
        <FieldLabel>제목</FieldLabel>
        <TextField value={ev.title} onLive={(v) => up({ title: v }, true)} placeholder="일정 제목" className="font-semibold" />
      </div>

      <div>
        <FieldLabel>날짜 · 시간</FieldLabel>
        <select
          value={ev.date}
          aria-label="날짜"
          className="mb-1.5 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          onChange={(e) => up({ date: e.target.value })}
        >
          {dates.map((d, i) => (
            <option key={d} value={d}>
              {dayLabel(d, i)}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1.5">
          <select
            value={start}
            aria-label="시작 시각"
            className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            onChange={(e) => applyTime(Number(e.target.value), end)}
          >
            {options(lo, hi - trip.snapMinutes, start).map((m) => (
              <option key={m} value={m}>
                {minutesToHHMM(m)}
              </option>
            ))}
          </select>
          <span className="text-slate-400">–</span>
          <select
            value={end}
            aria-label="종료 시각"
            className={`flex-1 rounded-md border px-2 py-1.5 text-sm ${invalid ? 'border-red-400' : 'border-slate-300'}`}
            onChange={(e) => applyTime(start, Number(e.target.value))}
          >
            {options(lo + trip.snapMinutes, hi, end).map((m) => (
              <option key={m} value={m}>
                {minutesToHHMM(m)}
              </option>
            ))}
          </select>
        </div>
        {invalid && <div className="mt-1 text-xs text-red-600">종료 시각은 시작 시각보다 늦어야 해요.</div>}
      </div>

      <div>
        <FieldLabel>카테고리</FieldLabel>
        <CategoryPicker value={ev.category} onChange={(c) => up({ category: c })} />
      </div>

      <PlaceField value={ev.place} onLive={(v) => up({ place: v || undefined }, true)} />

      <div>
        <FieldLabel>메모</FieldLabel>
        <TextField multiline value={ev.memo} onLive={(v) => up({ memo: v || undefined }, true)} placeholder="자유롭게 메모하세요" />
      </div>

      <CostField
        cost={ev.cost}
        currency={ev.currency}
        onCost={(v) => up({ cost: v, currency: ev.currency ?? 'KRW' }, true)}
        onCurrency={(c) => up({ currency: c })}
      />

      <div>
        <FieldLabel>링크</FieldLabel>
        <LinksEditor links={ev.links} onChange={(links) => up({ links })} />
      </div>

      <div>
        <FieldLabel>체크리스트</FieldLabel>
        <ChecklistEditor items={ev.checklist} onChange={(checklist, live) => up({ checklist }, live)} />
      </div>
    </>
  );
}

function AllDayFields({ trip, ev }: { trip: Trip; ev: AllDayEvent }) {
  const dates = tripDates(trip.startDate, trip.endDate);
  const up = (patch: Partial<AllDayEvent>, live = false) => updateAllDay(trip.id, ev.id, patch, live);
  return (
    <>
      <div>
        <FieldLabel>제목</FieldLabel>
        <TextField value={ev.title} onLive={(v) => up({ title: v }, true)} placeholder="예: 신주쿠 호텔" className="font-semibold" />
      </div>
      <div>
        <FieldLabel>기간</FieldLabel>
        <div className="flex items-center gap-1.5">
          <select
            value={ev.startDate}
            aria-label="시작 날짜"
            className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            onChange={(e) => {
              const s = e.target.value;
              up({ startDate: s, endDate: ev.endDate < s ? s : ev.endDate });
            }}
          >
            {dates.map((d, i) => (
              <option key={d} value={d}>
                {dayLabel(d, i)}
              </option>
            ))}
          </select>
          <span className="text-slate-400">–</span>
          <select
            value={ev.endDate}
            aria-label="종료 날짜"
            className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            onChange={(e) => up({ endDate: e.target.value })}
          >
            {dates
              .filter((d) => d >= ev.startDate)
              .map((d) => (
                <option key={d} value={d}>
                  {dayLabel(d, dates.indexOf(d))}
                </option>
              ))}
          </select>
        </div>
      </div>
      <div>
        <FieldLabel>카테고리</FieldLabel>
        <CategoryPicker value={ev.category} onChange={(c) => up({ category: c })} />
      </div>
      <PlaceField value={ev.place} onLive={(v) => up({ place: v || undefined }, true)} />
      <div>
        <FieldLabel>메모</FieldLabel>
        <TextField multiline value={ev.memo} onLive={(v) => up({ memo: v || undefined }, true)} placeholder="체크인 시간, 예약 번호 등" />
      </div>
      <CostField
        cost={ev.cost}
        currency={ev.currency}
        onCost={(v) => up({ cost: v, currency: ev.currency ?? 'KRW' }, true)}
        onCurrency={(c) => up({ currency: c })}
      />
    </>
  );
}
