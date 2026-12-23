import { useRef, useState } from 'react';
import type { Trip } from '../types';
import { CATEGORIES } from '../lib/categories';
import { layoutAllDay } from '../lib/layout';
import { beginPointerSession } from '../lib/pointerSession';
import { xToDayIndex } from '../lib/timeGrid';
import { cancelInlineEdit, finishInlineEdit, setTitleLive, startAllDayDraft } from '../store/actions';
import { useStore } from '../store/useStore';

const LANE_H = 24;

/** 종일 일정 줄: 가로 드래그로 여러 날에 걸친 막대(숙소 등)를 만든다. */
export default function AllDayRow({ trip, dates, colTemplate }: { trip: Trip; dates: string[]; colTemplate: string }) {
  const selected = useStore((s) => s.selected);
  const editingId = useStore((s) => s.editingId);
  const setUI = useStore((s) => s.setUI);
  const rowRef = useRef<HTMLDivElement>(null);
  const lastClick = useRef<{ id: string; t: number } | null>(null);
  const [preview, setPreview] = useState<{ a: number; b: number } | null>(null);

  const { bars, laneCount } = layoutAllDay(trip.allDayEvents, dates);
  const n = dates.length;
  const height = (laneCount + 1) * LANE_H + 6;

  const indexAt = (clientX: number) => {
    const r = rowRef.current!.getBoundingClientRect();
    return xToDayIndex(clientX - r.left, r.width, n);
  };

  const onCellPointerDown = (e: React.PointerEvent, idx: number) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const s = useStore.getState();
    if (s.editingId) return;
    const hadSelection = s.selected !== null;
    setUI({ lastClickedDate: dates[idx] });
    beginPointerSession(e, {
      onMove: (p) => setPreview({ a: idx, b: indexAt(p.x) }),
      onEnd: (p, { moved, cancelled }) => {
        setPreview(null);
        if (cancelled) return;
        if (!moved && hadSelection) {
          setUI({ selected: null, panelOpen: false });
          return;
        }
        const b = moved ? indexAt(p.x) : idx;
        startAllDayDraft(trip.id, dates[Math.min(idx, b)], dates[Math.max(idx, b)]);
      },
    });
  };

  const onBarPointerDown = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (useStore.getState().editingId) return;
    setUI({ selected: { kind: 'allday', id } });
    const t = Date.now();
    if (lastClick.current?.id === id && t - lastClick.current.t < 350) {
      lastClick.current = null;
      setUI({ panelOpen: true });
    } else {
      lastClick.current = { id, t };
    }
  };

  return (
    <div ref={rowRef} className="relative" style={{ height }}>
      <div className="absolute inset-0 grid" style={{ gridTemplateColumns: colTemplate }}>
        {dates.map((d, i) => (
          <div
            key={d}
            className="border-r border-slate-200 hover:bg-slate-50"
            onPointerDown={(e) => onCellPointerDown(e, i)}
            title="가로로 드래그해서 숙소 등 종일 일정 추가"
          />
        ))}
      </div>

      {bars.map((b) => {
        const ev = trip.allDayEvents.find((x) => x.id === b.id)!;
        const cat = CATEGORIES[ev.category];
        const isSel = selected?.kind === 'allday' && selected.id === ev.id;
        const editing = editingId === ev.id;
        return (
          <div
            key={b.id}
            data-allday-id={ev.id}
            className={`absolute flex items-center overflow-hidden rounded px-1.5 text-xs font-medium text-white ${
              isSel ? 'z-10 ring-2 ring-slate-800 ring-offset-1' : ''
            }`}
            style={{
              left: `calc(${(b.startIdx / n) * 100}% + 3px)`,
              width: `calc(${((b.endIdx - b.startIdx + 1) / n) * 100}% - 6px)`,
              top: 3 + b.lane * LANE_H,
              height: LANE_H - 4,
              background: cat.color,
              cursor: 'pointer',
            }}
            onPointerDown={(e) => onBarPointerDown(e, ev.id)}
          >
            {editing ? (
              <input
                autoFocus
                value={ev.title}
                placeholder="종일 일정 제목 (예: 호텔 이름)"
                className="w-full rounded bg-white px-1 text-xs text-slate-900 outline-none"
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => setTitleLive(trip.id, 'allday', ev.id, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    finishInlineEdit(trip.id);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelInlineEdit();
                  }
                }}
                onBlur={() => finishInlineEdit(trip.id)}
              />
            ) : (
              <span className="truncate">
                {cat.icon} {ev.title}
              </span>
            )}
          </div>
        );
      })}

      {preview && (
        <div
          className="pointer-events-none absolute rounded border-2 border-dashed border-violet-500 bg-violet-200/50"
          style={{
            left: `calc(${(Math.min(preview.a, preview.b) / n) * 100}% + 3px)`,
            width: `calc(${((Math.abs(preview.b - preview.a) + 1) / n) * 100}% - 6px)`,
            top: 3 + laneCount * LANE_H,
            height: LANE_H - 4,
          }}
        />
      )}
    </div>
  );
}
