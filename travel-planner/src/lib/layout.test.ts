import { describe, expect, it } from 'vitest';
import { layoutAllDay, layoutEvents } from './layout';

const ev = (id: string, s: number, e: number) => ({ id, startMinutes: s, endMinutes: e });

describe('layoutEvents (겹침 레이아웃)', () => {
  it('겹치지 않으면 모두 전체 폭', () => {
    const m = layoutEvents([ev('a', 600, 660), ev('b', 660, 720)]);
    expect(m.get('a')).toEqual({ column: 0, columnCount: 1 });
    expect(m.get('b')).toEqual({ column: 0, columnCount: 1 });
  });

  it('겹치는 두 블록은 나란히 반씩', () => {
    const m = layoutEvents([ev('a', 600, 690), ev('b', 630, 720)]);
    expect(m.get('a')).toEqual({ column: 0, columnCount: 2 });
    expect(m.get('b')).toEqual({ column: 1, columnCount: 2 });
  });

  it('빈 칸을 재사용한다', () => {
    // a(10-12), b(10:30-11), c(11-11:30): c는 b가 끝난 칸에 들어간다
    const m = layoutEvents([ev('a', 600, 720), ev('b', 630, 660), ev('c', 660, 690)]);
    expect(m.get('a')!.column).toBe(0);
    expect(m.get('b')!.column).toBe(1);
    expect(m.get('c')!.column).toBe(1);
    expect(m.get('c')!.columnCount).toBe(2);
  });

  it('클러스터가 다르면 폭 계산도 따로', () => {
    const m = layoutEvents([ev('a', 600, 660), ev('b', 610, 650), ev('c', 700, 760)]);
    expect(m.get('a')!.columnCount).toBe(2);
    expect(m.get('c')).toEqual({ column: 0, columnCount: 1 });
  });

  it('세 개가 동시에 겹치면 3등분', () => {
    const m = layoutEvents([ev('a', 600, 700), ev('b', 610, 700), ev('c', 620, 700)]);
    expect([...m.values()].map((v) => v.columnCount)).toEqual([3, 3, 3]);
    expect(new Set([...m.values()].map((v) => v.column)).size).toBe(3);
  });
});

describe('layoutAllDay', () => {
  const dates = ['2026-03-14', '2026-03-15', '2026-03-16', '2026-03-17'];
  it('겹치는 막대는 다른 줄에', () => {
    const { bars, laneCount } = layoutAllDay(
      [
        { id: 'hotel1', startDate: '2026-03-14', endDate: '2026-03-16' },
        { id: 'pass', startDate: '2026-03-15', endDate: '2026-03-17' },
        { id: 'hotel2', startDate: '2026-03-17', endDate: '2026-03-17' },
      ],
      dates,
    );
    const by = Object.fromEntries(bars.map((b) => [b.id, b]));
    expect(by.hotel1).toMatchObject({ startIdx: 0, endIdx: 2, lane: 0 });
    expect(by.pass).toMatchObject({ startIdx: 1, endIdx: 3, lane: 1 });
    expect(by.hotel2).toMatchObject({ startIdx: 3, endIdx: 3, lane: 0 });
    expect(laneCount).toBe(2);
  });
  it('여행 범위 밖은 잘라낸다', () => {
    const { bars } = layoutAllDay([{ id: 'x', startDate: '2026-03-10', endDate: '2026-03-15' }], dates);
    expect(bars[0]).toMatchObject({ startIdx: 0, endIdx: 1 });
  });
});
