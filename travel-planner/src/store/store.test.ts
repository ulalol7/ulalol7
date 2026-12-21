import { beforeEach, describe, expect, it } from 'vitest';
import type { TripFormValues } from '../types';
import {
  applyTripSettings,
  cancelInlineEdit,
  countOutOfRange,
  createTrip,
  finishInlineEdit,
  getTrip,
  moveEvent,
  setTitleLive,
  startEventDraft,
  updateEvent,
} from './actions';
import { useStore } from './useStore';

const form: TripFormValues = {
  name: '도쿄',
  destination: '',
  startDate: '2026-03-14',
  endDate: '2026-03-17',
  dayStartHour: 6,
  dayEndHour: 24,
  snapMinutes: 30,
};

const s = () => useStore.getState();
let tripId = '';

beforeEach(() => {
  useStore.setState({ trips: [], past: [], future: [], pending: null, editingId: null, selected: null });
  tripId = createTrip(form).id;
  s().clearHistory();
});

function addEvent(title: string, start = 600, end = 690) {
  startEventDraft(tripId, '2026-03-14', start, end);
  const id = s().editingId!;
  setTitleLive(tripId, 'event', id, title);
  finishInlineEdit(tripId);
  return id;
}

describe('인라인 생성', () => {
  it('제목을 쓰고 확정하면 실행 취소 1단계', () => {
    startEventDraft(tripId, '2026-03-14', 600, 690);
    const id = s().editingId!;
    for (const ch of ['점', '점심', '점심 식사']) setTitleLive(tripId, 'event', id, ch);
    finishInlineEdit(tripId);
    expect(getTrip(tripId)!.events[0]).toMatchObject({ title: '점심 식사', startMinutes: 600, endMinutes: 690 });
    expect(s().past).toHaveLength(1);
    s().undo();
    expect(getTrip(tripId)!.events).toHaveLength(0);
  });

  it('제목 없이 확정하면 삭제되고 기록도 남지 않음', () => {
    startEventDraft(tripId, '2026-03-14', 600, 690);
    finishInlineEdit(tripId);
    expect(getTrip(tripId)!.events).toHaveLength(0);
    expect(s().past).toHaveLength(0);
  });

  it('Esc(취소)는 블록을 지운다', () => {
    startEventDraft(tripId, '2026-03-14', 600, 690);
    setTitleLive(tripId, 'event', s().editingId!, 'abc');
    cancelInlineEdit();
    expect(getTrip(tripId)!.events).toHaveLength(0);
  });
});

describe('실행 취소 / 다시 실행', () => {
  it('이동 → 취소 → 다시 실행', () => {
    const id = addEvent('관광');
    moveEvent(tripId, id, '2026-03-15', 840, 930);
    expect(getTrip(tripId)!.events[0]).toMatchObject({ date: '2026-03-15', startMinutes: 840 });
    s().undo();
    expect(getTrip(tripId)!.events[0]).toMatchObject({ date: '2026-03-14', startMinutes: 600 });
    s().redo();
    expect(getTrip(tripId)!.events[0]).toMatchObject({ date: '2026-03-15', startMinutes: 840 });
  });

  it('텍스트 입력은 포커스가 빠질 때 한 단계로 기록', () => {
    const id = addEvent('관광');
    const before = s().past.length;
    s().beginEdit();
    for (const memo of ['a', 'ab', 'abc']) updateEvent(tripId, id, { memo }, true);
    s().endEdit();
    expect(s().past.length).toBe(before + 1);
    s().undo();
    expect(getTrip(tripId)!.events[0].memo).toBeUndefined();
  });

  it('새 작업을 하면 다시 실행 기록은 비워진다', () => {
    const id = addEvent('관광');
    moveEvent(tripId, id, '2026-03-15', 840, 930);
    s().undo();
    updateEvent(tripId, id, { category: 'food' });
    expect(s().future).toHaveLength(0);
  });
});

describe('여행 설정 변경', () => {
  it('기간이 줄면 범위 밖 일정 수를 세고 삭제한다', () => {
    addEvent('첫날', 600, 660);
    const id = addEvent('둘째날');
    moveEvent(tripId, id, '2026-03-17', 600, 660);
    const shorter = { ...form, endDate: '2026-03-16' };
    expect(countOutOfRange(getTrip(tripId)!, shorter)).toBe(1);
    applyTripSettings(tripId, shorter);
    expect(getTrip(tripId)!.events.map((e) => e.title)).toEqual(['첫날']);
    s().undo();
    expect(getTrip(tripId)!.events).toHaveLength(2);
  });
});
