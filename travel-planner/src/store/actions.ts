import type { AllDayEvent, Selection, Trip, TripEvent, TripFormValues } from '../types';
import { addDaysStr, tripDates } from '../lib/dates';
import { newId } from '../lib/id';
import { clamp } from '../lib/timeGrid';
import { useStore } from './useStore';

const st = () => useStore.getState();

export const mapTrip =
  (tripId: string, fn: (t: Trip) => Trip) =>
  (trips: Trip[]): Trip[] =>
    trips.map((t) => (t.id === tripId ? { ...fn(t), updatedAt: Date.now() } : t));

const mapEvents = (tripId: string, fn: (evs: TripEvent[]) => TripEvent[]) =>
  mapTrip(tripId, (t) => ({ ...t, events: fn(t.events) }));

const mapAllDay = (tripId: string, fn: (evs: AllDayEvent[]) => AllDayEvent[]) =>
  mapTrip(tripId, (t) => ({ ...t, allDayEvents: fn(t.allDayEvents) }));

export const getTrip = (tripId: string) => st().trips.find((t) => t.id === tripId);

export function findSelected(trip: Trip | undefined, sel: Selection): TripEvent | AllDayEvent | undefined {
  if (!trip || !sel) return undefined;
  return sel.kind === 'event'
    ? trip.events.find((e) => e.id === sel.id)
    : trip.allDayEvents.find((e) => e.id === sel.id);
}

// ---------------- 여행 ----------------

export function createTrip(v: TripFormValues): Trip {
  const now = Date.now();
  const trip: Trip = {
    id: newId(),
    name: v.name.trim() || '새 여행',
    destination: v.destination.trim() || undefined,
    startDate: v.startDate,
    endDate: v.endDate,
    dayStartHour: v.dayStartHour,
    dayEndHour: v.dayEndHour,
    snapMinutes: v.snapMinutes,
    events: [],
    allDayEvents: [],
    createdAt: now,
    updatedAt: now,
  };
  st().setLive((ts) => [...ts, trip]);
  return trip;
}

export function deleteTrip(tripId: string) {
  st().setLive((ts) => ts.filter((t) => t.id !== tripId));
}

export function duplicateTrip(tripId: string) {
  const src = getTrip(tripId);
  if (!src) return;
  const now = Date.now();
  const copy: Trip = {
    ...structuredClone(src),
    id: newId(),
    name: `${src.name} (복사본)`,
    createdAt: now,
    updatedAt: now,
  };
  copy.events = copy.events.map((e) => ({ ...e, id: newId() }));
  copy.allDayEvents = copy.allDayEvents.map((e) => ({ ...e, id: newId() }));
  st().setLive((ts) => [...ts, copy]);
}

export function importTrips(trips: Trip[]): number {
  const existing = new Set(st().trips.map((t) => t.id));
  const fresh = trips.map((t) => (existing.has(t.id) ? { ...t, id: newId() } : t));
  st().setLive((ts) => [...ts, ...fresh]);
  return fresh.length;
}

/** 설정 변경 시 범위 밖이 되는 일정 수 */
export function countOutOfRange(trip: Trip, v: TripFormValues): number {
  const dates = new Set(tripDates(v.startDate, v.endDate));
  const lo = v.dayStartHour * 60;
  const hi = v.dayEndHour * 60;
  const timed = trip.events.filter((e) => !dates.has(e.date) || e.startMinutes < lo || e.endMinutes > hi).length;
  const allDay = trip.allDayEvents.filter((e) => e.endDate < v.startDate || e.startDate > v.endDate).length;
  return timed + allDay;
}

export function applyTripSettings(tripId: string, v: TripFormValues) {
  const dates = new Set(tripDates(v.startDate, v.endDate));
  const lo = v.dayStartHour * 60;
  const hi = v.dayEndHour * 60;
  st().commit(
    mapTrip(tripId, (t) => ({
      ...t,
      name: v.name.trim() || t.name,
      destination: v.destination.trim() || undefined,
      startDate: v.startDate,
      endDate: v.endDate,
      dayStartHour: v.dayStartHour,
      dayEndHour: v.dayEndHour,
      snapMinutes: v.snapMinutes,
      events: t.events.filter((e) => dates.has(e.date) && e.startMinutes >= lo && e.endMinutes <= hi),
      allDayEvents: t.allDayEvents
        .filter((e) => e.endDate >= v.startDate && e.startDate <= v.endDate)
        .map((e) => ({
          ...e,
          startDate: e.startDate < v.startDate ? v.startDate : e.startDate,
          endDate: e.endDate > v.endDate ? v.endDate : e.endDate,
        })),
    })),
  );
}

// ---------------- 인라인 생성 / 제목 입력 ----------------

export function newEvent(p: Pick<TripEvent, 'date' | 'startMinutes' | 'endMinutes'> & Partial<TripEvent>): TripEvent {
  return { id: newId(), title: '', category: 'etc', links: [], checklist: [], ...p };
}

/** 블록을 만들고 바로 제목 입력 상태로. 확정 전까지는 실행 취소 기록에 남기지 않는다. */
export function startEventDraft(tripId: string, date: string, start: number, end: number) {
  const ev = newEvent({ date, startMinutes: start, endMinutes: end });
  const s = st();
  s.endEdit();
  s.beginEdit();
  s.setLive(mapEvents(tripId, (evs) => [...evs, ev]));
  s.setUI({ editingId: ev.id, selected: { kind: 'event', id: ev.id }, lastClickedDate: date });
}

export function startAllDayDraft(tripId: string, startDate: string, endDate: string) {
  const ev: AllDayEvent = { id: newId(), startDate, endDate, title: '', category: 'lodging' };
  const s = st();
  s.endEdit();
  s.beginEdit();
  s.setLive(mapAllDay(tripId, (evs) => [...evs, ev]));
  s.setUI({ editingId: ev.id, selected: { kind: 'allday', id: ev.id }, lastClickedDate: startDate });
}

export function setTitleLive(tripId: string, kind: 'event' | 'allday', id: string, title: string) {
  if (kind === 'event') st().setLive(mapEvents(tripId, (evs) => evs.map((e) => (e.id === id ? { ...e, title } : e))));
  else st().setLive(mapAllDay(tripId, (evs) => evs.map((e) => (e.id === id ? { ...e, title } : e))));
}

/** Enter 또는 바깥 클릭: 제목이 있으면 저장(기록 1단계), 없으면 블록 삭제 */
export function finishInlineEdit(tripId: string) {
  const s = st();
  const id = s.editingId;
  if (!id) return;
  const trip = getTrip(tripId);
  const item = trip?.events.find((e) => e.id === id) ?? trip?.allDayEvents.find((e) => e.id === id);
  if (!item || !item.title.trim()) {
    cancelInlineEdit();
    return;
  }
  s.endEdit();
  s.setUI({ editingId: null });
}

/** Esc: 만들던 블록 취소(삭제) */
export function cancelInlineEdit() {
  const s = st();
  if (!s.editingId) return;
  s.cancelEdit();
  s.setUI({ editingId: null, selected: null, panelOpen: false });
}

// ---------------- 일정 편집 ----------------

export function updateEvent(tripId: string, id: string, patch: Partial<TripEvent>, live = false) {
  const fn = mapEvents(tripId, (evs) => evs.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  if (live) st().setLive(fn);
  else st().commit(fn);
}

export function updateAllDay(tripId: string, id: string, patch: Partial<AllDayEvent>, live = false) {
  const fn = mapAllDay(tripId, (evs) => evs.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  if (live) st().setLive(fn);
  else st().commit(fn);
}

export function moveEvent(tripId: string, id: string, date: string, start: number, end: number) {
  const ev = getTrip(tripId)?.events.find((e) => e.id === id);
  if (!ev || (ev.date === date && ev.startMinutes === start && ev.endMinutes === end)) return;
  updateEvent(tripId, id, { date, startMinutes: start, endMinutes: end });
}

function cloneEvent(src: TripEvent, p: Partial<TripEvent>): TripEvent {
  return {
    ...structuredClone(src),
    id: newId(),
    checklist: src.checklist.map((c) => ({ ...c, id: newId() })),
    links: [...src.links],
    ...p,
  };
}

export function duplicateEventTo(tripId: string, src: TripEvent, date: string, start: number, end: number) {
  const copy = cloneEvent(src, { date, startMinutes: start, endMinutes: end });
  st().commit(mapEvents(tripId, (evs) => [...evs, copy]));
  st().setUI({ selected: { kind: 'event', id: copy.id }, lastClickedDate: date });
}

export function deleteSelection(tripId: string) {
  const s = st();
  const sel = s.selected;
  if (!sel) return;
  if (sel.kind === 'event') s.commit(mapEvents(tripId, (evs) => evs.filter((e) => e.id !== sel.id)));
  else s.commit(mapAllDay(tripId, (evs) => evs.filter((e) => e.id !== sel.id)));
  s.setUI({ selected: null, panelOpen: false });
  s.showToast({ message: '일정이 삭제되었습니다', actionLabel: '되돌리기', onAction: () => st().undo() });
}

export function copySelection(tripId: string) {
  const s = st();
  if (s.selected?.kind !== 'event') return;
  const ev = findSelected(getTrip(tripId), s.selected) as TripEvent | undefined;
  if (!ev) return;
  s.setUI({ clipboard: structuredClone(ev) });
  s.showToast({ message: `"${ev.title}" 복사됨 · 붙여넣을 날짜를 클릭한 뒤 Ctrl+V` });
}

/** 마지막으로 클릭한 날짜 열의, 원래 블록과 같은 시각에 붙여넣는다. */
export function pasteClipboard(tripId: string) {
  const s = st();
  const trip = getTrip(tripId);
  const clip = s.clipboard;
  if (!trip || !clip) return;
  const dates = tripDates(trip.startDate, trip.endDate);
  const date = s.lastClickedDate && dates.includes(s.lastClickedDate) ? s.lastClickedDate : dates[0];
  const lo = trip.dayStartHour * 60;
  const hi = trip.dayEndHour * 60;
  const dur = Math.min(clip.endMinutes - clip.startMinutes, hi - lo);
  const start = clamp(clip.startMinutes, lo, hi - dur);
  duplicateEventTo(tripId, clip, date, start, start + dur);
}

/** 방향키: ↑↓ 스냅 1칸, ←→ 하루 */
export function nudgeSelection(tripId: string, dir: 'up' | 'down' | 'left' | 'right') {
  const s = st();
  const trip = getTrip(tripId);
  if (!trip || s.selected?.kind !== 'event') return;
  const ev = trip.events.find((e) => e.id === s.selected!.id);
  if (!ev) return;
  const lo = trip.dayStartHour * 60;
  const hi = trip.dayEndHour * 60;
  const dur = ev.endMinutes - ev.startMinutes;
  if (dir === 'up' || dir === 'down') {
    const delta = dir === 'up' ? -trip.snapMinutes : trip.snapMinutes;
    const start = clamp(ev.startMinutes + delta, lo, hi - dur);
    moveEvent(tripId, ev.id, ev.date, start, start + dur);
  } else {
    const date = addDaysStr(ev.date, dir === 'left' ? -1 : 1);
    if (date < trip.startDate || date > trip.endDate) return;
    moveEvent(tripId, ev.id, date, ev.startMinutes, ev.endMinutes);
    s.setUI({ lastClickedDate: date });
  }
}
