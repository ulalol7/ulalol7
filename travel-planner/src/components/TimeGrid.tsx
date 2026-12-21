import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Trip, TripEvent } from '../types';
import { CATEGORIES } from '../lib/categories';
import { dayLabel, dayOfWeek, formatTimeRange, minutesToHHMM, todayStr, tripDates } from '../lib/dates';
import { layoutEvents } from '../lib/layout';
import { formatTotals, sumByCurrency } from '../lib/money';
import { beginPointerSession } from '../lib/pointerSession';
import {
  HOUR_HEIGHT,
  MIN_COL_WIDTH,
  PX_PER_MIN,
  clickCreateRange,
  computeCreateRange,
  computeMoveStart,
  computeResize,
  minutesToY,
  xToDayIndex,
  yToMinutes,
} from '../lib/timeGrid';
import { duplicateEventTo, moveEvent, startEventDraft, updateEvent } from '../store/actions';
import { useStore } from '../store/useStore';
import AllDayRow from './AllDayRow';
import EventBlock, { type BlockMode } from './EventBlock';

const LABEL_W = 56;
const GUTTER = 14;

type DragState =
  | { kind: 'create'; dayIndex: number; start: number; end: number }
  | { kind: 'move'; eventId: string; dayIndex: number; start: number; end: number; duplicate: boolean }
  | { kind: 'resize'; eventId: string; dayIndex: number; start: number; end: number };

function useNowMinutes() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  return { today: todayStr(), minutes: now.getHours() * 60 + now.getMinutes() };
}

export default function TimeGrid({ trip }: { trip: Trip }) {
  const dates = useMemo(() => tripDates(trip.startDate, trip.endDate), [trip.startDate, trip.endDate]);
  const dayStartMin = trip.dayStartHour * 60;
  const dayEndMin = trip.dayEndHour * 60;
  const step = trip.snapMinutes;
  const gridHeight = (dayEndMin - dayStartMin) * PX_PER_MIN;
  const colTemplate = `repeat(${dates.length}, minmax(${MIN_COL_WIDTH}px, 1fr))`;

  const selected = useStore((s) => s.selected);
  const editingId = useStore((s) => s.editingId);
  const setUI = useStore((s) => s.setUI);
  const now = useNowMinutes();

  const scrollRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const lastClick = useRef<{ id: string; t: number } | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const eventsByDate = useMemo(() => {
    const m = new Map<string, TripEvent[]>();
    for (const d of dates) m.set(d, []);
    for (const ev of trip.events) m.get(ev.date)?.push(ev);
    return m;
  }, [trip.events, dates]);

  // 처음 열 때 첫 일정 근처(없으면 08:00)로 스크롤
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const first = trip.events.length ? Math.min(...trip.events.map((e) => e.startMinutes)) : 8 * 60;
    el.scrollTop = Math.max(0, minutesToY(first - 30, dayStartMin));
  }, [trip.id]);

  const locate = (clientX: number, clientY: number) => {
    const r = columnsRef.current!.getBoundingClientRect();
    return {
      min: yToMinutes(clientY - r.top, dayStartMin),
      dayIndex: xToDayIndex(clientX - r.left, r.width, dates.length),
    };
  };

  const scroller = () =>
    scrollRef.current
      ? { el: scrollRef.current, insetTop: headerRef.current?.offsetHeight ?? 0, insetLeft: LABEL_W }
      : null;

  // ---------- 빈 칸 드래그 → 새 블록 ----------
  const onColumnPointerDown = (e: React.PointerEvent, dayIndex: number) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const s = useStore.getState();
    if (s.editingId) return; // 입력 중이면 이 클릭은 입력 종료(blur)만 한다.
    const hadSelection = s.selected !== null;
    const date = dates[dayIndex];
    const anchor = locate(e.clientX, e.clientY).min;
    setUI({ lastClickedDate: date });

    beginPointerSession(e, {
      scroller,
      onMove: (p) => {
        const r = computeCreateRange(anchor, locate(p.x, p.y).min, step, dayStartMin, dayEndMin);
        setDrag({ kind: 'create', dayIndex, ...r });
      },
      onEnd: (p, { moved, cancelled }) => {
        setDrag(null);
        if (cancelled) return;
        if (!moved) {
          // 선택된 블록이 있을 때의 빈 칸 클릭은 선택 해제만 한다.
          if (hadSelection) {
            setUI({ selected: null, panelOpen: false });
            return;
          }
          const r = clickCreateRange(anchor, step, dayStartMin, dayEndMin);
          startEventDraft(trip.id, date, r.start, r.end);
          return;
        }
        const r = computeCreateRange(anchor, locate(p.x, p.y).min, step, dayStartMin, dayEndMin);
        startEventDraft(trip.id, date, r.start, r.end);
      },
    });
  };

  // ---------- 블록 이동 / 리사이즈 ----------
  const onBlockPointerDown = (e: React.PointerEvent, ev: TripEvent, mode: BlockMode) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    e.stopPropagation();
    const s = useStore.getState();
    if (s.editingId) return;
    setUI({ selected: { kind: 'event', id: ev.id }, lastClickedDate: ev.date });

    // 더블클릭 → 상세 패널
    const nowT = Date.now();
    if (mode === 'move' && lastClick.current?.id === ev.id && nowT - lastClick.current.t < 350) {
      lastClick.current = null;
      setUI({ panelOpen: true });
      return;
    }

    const origDay = dates.indexOf(ev.date);
    const dur = ev.endMinutes - ev.startMinutes;
    const grab = locate(e.clientX, e.clientY).min - ev.startMinutes;

    const compute = (x: number, y: number, alt: boolean): DragState => {
      const { min, dayIndex } = locate(x, y);
      if (mode === 'move') {
        const start = computeMoveStart(min, grab, dur, step, dayStartMin, dayEndMin);
        return { kind: 'move', eventId: ev.id, dayIndex, start, end: start + dur, duplicate: alt };
      }
      const r = computeResize(
        mode === 'resize-top' ? 'top' : 'bottom',
        min,
        ev.startMinutes,
        ev.endMinutes,
        step,
        dayStartMin,
        dayEndMin,
      );
      return { kind: 'resize', eventId: ev.id, dayIndex: origDay, ...r };
    };

    beginPointerSession(e, {
      scroller,
      onMove: (p) => setDrag(compute(p.x, p.y, p.altKey)),
      onEnd: (p, { moved, cancelled }) => {
        setDrag(null);
        if (cancelled) return;
        if (!moved) {
          lastClick.current = { id: ev.id, t: Date.now() };
          return;
        }
        const d = compute(p.x, p.y, p.altKey);
        const date = dates[d.dayIndex];
        if (d.kind === 'move' && d.duplicate) {
          duplicateEventTo(trip.id, ev, date, d.start, d.end);
        } else if (d.kind === 'move') {
          moveEvent(trip.id, ev.id, date, d.start, d.end);
          setUI({ lastClickedDate: date });
        } else if (d.start !== ev.startMinutes || d.end !== ev.endMinutes) {
          updateEvent(trip.id, ev.id, { startMinutes: d.start, endMinutes: d.end });
        }
      },
    });
  };

  const snapPx = step * PX_PER_MIN;
  const lineBg: CSSProperties = {
    backgroundImage: [
      `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_HEIGHT - 1}px, #cbd5e1 ${HOUR_HEIGHT - 1}px, #cbd5e1 ${HOUR_HEIGHT}px)`,
      step < 60
        ? `repeating-linear-gradient(to bottom, transparent 0, transparent ${snapPx - 1}px, #eef2f7 ${snapPx - 1}px, #eef2f7 ${snapPx}px)`
        : '',
    ]
      .filter(Boolean)
      .join(','),
  };

  const draggingEvent = drag && drag.kind !== 'create' ? trip.events.find((x) => x.id === drag.eventId) : undefined;

  return (
    <div
      ref={scrollRef}
      className={`relative h-full overflow-auto bg-white select-none ${drag ? 'cursor-grabbing' : ''}`}
    >
      <div style={{ minWidth: LABEL_W + dates.length * MIN_COL_WIDTH }}>
        {/* 날짜 헤더 + 종일 줄 (상단 고정) */}
        <div ref={headerRef} className="sticky top-0 z-30 border-b border-slate-300 bg-white">
          <div className="flex">
            <div className="sticky left-0 z-40 shrink-0 border-r border-slate-200 bg-white" style={{ width: LABEL_W }} />
            <div className="grid flex-1" style={{ gridTemplateColumns: colTemplate }}>
              {dates.map((d, i) => {
                const dow = dayOfWeek(d);
                const totals = formatTotals(sumByCurrency(eventsByDate.get(d) ?? []));
                const isToday = d === now.today;
                return (
                  <div
                    key={d}
                    className={`border-r border-slate-200 px-2 py-1.5 text-center ${isToday ? 'bg-amber-50' : ''}`}
                  >
                    <div
                      className={`text-sm font-semibold ${
                        dow === 0 ? 'text-red-600' : dow === 6 ? 'text-blue-600' : 'text-slate-800'
                      }`}
                    >
                      {dayLabel(d, i)}
                    </div>
                    <div className="h-4 truncate text-[11px] text-slate-500" title="그날 예상 비용 합계">
                      {totals && `💰 ${totals}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex border-t border-slate-200">
            <div
              className="sticky left-0 z-40 flex shrink-0 items-center justify-center border-r border-slate-200 bg-white text-[11px] text-slate-500"
              style={{ width: LABEL_W }}
            >
              종일
            </div>
            <div className="flex-1">
              <AllDayRow trip={trip} dates={dates} colTemplate={colTemplate} />
            </div>
          </div>
        </div>

        {/* 본문: 시간 라벨 + 날짜 열 */}
        <div className="flex">
          <div className="sticky left-0 z-20 shrink-0 border-r border-slate-200 bg-white" style={{ width: LABEL_W }}>
            <div className="relative" style={{ height: gridHeight }}>
              {Array.from({ length: trip.dayEndHour - trip.dayStartHour }, (_, i) => (
                <div
                  key={i}
                  className="absolute right-1.5 text-[11px] text-slate-500"
                  style={{ top: i * HOUR_HEIGHT - (i === 0 ? 0 : 7) }}
                >
                  {minutesToHHMM((trip.dayStartHour + i) * 60)}
                </div>
              ))}
            </div>
          </div>

          <div
            ref={columnsRef}
            className="relative grid flex-1"
            style={{ gridTemplateColumns: colTemplate, height: gridHeight }}
          >
            {dates.map((date, dayIndex) => {
              const evs = eventsByDate.get(date) ?? [];
              const layout = layoutEvents(evs);
              const dow = dayOfWeek(date);
              const showNow =
                date === now.today && now.minutes >= dayStartMin && now.minutes <= dayEndMin;
              const preview = drag && drag.dayIndex === dayIndex ? drag : null;
              return (
                <div
                  key={date}
                  data-day-index={dayIndex}
                  className={`relative border-r border-slate-200 ${dow === 0 || dow === 6 ? 'bg-slate-50/60' : ''}`}
                  style={lineBg}
                  onPointerDown={(e) => onColumnPointerDown(e, dayIndex)}
                >
                  {evs.map((ev) => {
                    const l = layout.get(ev.id) ?? { column: 0, columnCount: 1 };
                    const top = minutesToY(ev.startMinutes, dayStartMin);
                    const height = Math.max((ev.endMinutes - ev.startMinutes) * PX_PER_MIN - 2, 12);
                    const ghost =
                      !!drag && drag.kind !== 'create' && drag.eventId === ev.id && !(drag.kind === 'move' && drag.duplicate);
                    return (
                      <EventBlock
                        key={ev.id}
                        tripId={trip.id}
                        event={ev}
                        height={height}
                        style={{
                          top: top + 1,
                          height,
                          // 오른쪽에 여백(GUTTER)을 남겨 겹치는 일정도 드래그로 만들 수 있게 한다.
                          left: `calc((100% - ${GUTTER}px) * ${l.column / l.columnCount} + 2px)`,
                          width: `calc((100% - ${GUTTER}px) / ${l.columnCount} - 4px)`,
                        }}
                        selected={selected?.kind === 'event' && selected.id === ev.id}
                        editing={editingId === ev.id}
                        ghost={ghost}
                        onPointerDown={onBlockPointerDown}
                      />
                    );
                  })}

                  {preview && (
                    <DragPreview
                      top={minutesToY(preview.start, dayStartMin)}
                      height={(preview.end - preview.start) * PX_PER_MIN}
                      label={formatTimeRange(preview.start, preview.end)}
                      event={preview.kind === 'create' ? undefined : draggingEvent}
                      duplicate={preview.kind === 'move' && preview.duplicate}
                    />
                  )}

                  {showNow && (
                    <div
                      className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-red-500"
                      style={{ top: minutesToY(now.minutes, dayStartMin) }}
                    >
                      <div className="absolute -top-[3px] -left-1 h-2 w-2 rounded-full bg-red-500" />
                    </div>
                  )}
                </div>
              );
            })}

            {trip.events.length === 0 && !drag && !editingId && (
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center pt-24">
                <div className="rounded-lg bg-white/90 px-4 py-3 text-sm text-slate-500 shadow">
                  🖱️ 빈 칸을 위아래로 드래그해서 일정을 추가하세요 · 클릭하면 1시간 블록이 생겨요
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DragPreview({
  top,
  height,
  label,
  event,
  duplicate,
}: {
  top: number;
  height: number;
  label: string;
  event?: TripEvent;
  duplicate: boolean;
}) {
  const cat = event ? CATEGORIES[event.category] : null;
  return (
    <div
      className="pointer-events-none absolute right-0.5 left-0.5 z-30 rounded-md border-2 border-dashed px-1.5 py-1 text-xs shadow-lg"
      style={{
        top: top + 1,
        height: Math.max(height - 2, 12),
        background: cat ? `${cat.light}e6` : 'rgba(59,130,246,0.25)',
        borderColor: cat ? cat.color : '#3b82f6',
      }}
    >
      <div className="font-semibold text-slate-800">
        {label}
        {duplicate && ' (복제)'}
      </div>
      {event && <div className="truncate text-slate-700">{event.title}</div>}
    </div>
  );
}
