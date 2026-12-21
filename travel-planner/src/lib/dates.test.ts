import { describe, expect, it } from 'vitest';
import { dayLabel, formatRange, minutesToHHMM, parseDate, toDateStr, tripDates, tripLength } from './dates';

describe('날짜 (Asia/Seoul)', () => {
  it('YYYY-MM-DD를 로컬 날짜로 파싱(하루 밀리지 않음)', () => {
    expect(new Date().getTimezoneOffset()).toBe(-540); // 테스트 환경이 한국 시간인지 확인
    const d = parseDate('2026-03-14');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(2);
    expect(d.getDate()).toBe(14);
    expect(toDateStr(d)).toBe('2026-03-14');
  });

  it('3박 4일이면 날짜 4개', () => {
    expect(tripDates('2026-03-14', '2026-03-17')).toEqual(['2026-03-14', '2026-03-15', '2026-03-16', '2026-03-17']);
    expect(tripLength('2026-03-14', '2026-03-17')).toBe(4);
  });

  it('월/연도 경계', () => {
    expect(tripDates('2026-12-30', '2027-01-02')).toHaveLength(4);
  });

  it('날짜 라벨과 요일', () => {
    expect(dayLabel('2026-03-14', 0)).toBe('Day 1 · 3/14(토)');
    expect(dayLabel('2026-03-16', 2)).toBe('Day 3 · 3/16(월)');
  });

  it('기간 표시', () => {
    expect(formatRange('2026-03-14', '2026-03-17')).toBe('2026.03.14 – 03.17 (3박 4일)');
  });

  it('분 → HH:MM', () => {
    expect(minutesToHHMM(0)).toBe('00:00');
    expect(minutesToHHMM(690)).toBe('11:30');
    expect(minutesToHHMM(1440)).toBe('24:00');
  });
});
