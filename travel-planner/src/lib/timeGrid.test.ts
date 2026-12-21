import { describe, expect, it } from 'vitest';
import {
  PX_PER_MIN,
  clamp,
  clickCreateRange,
  computeCreateRange,
  computeMoveStart,
  computeResize,
  minutesToY,
  snap,
  xToDayIndex,
  yToMinutes,
} from './timeGrid';

const DAY_START = 6 * 60;
const DAY_END = 24 * 60;

describe('픽셀 ↔ 시간 변환', () => {
  it('minutesToY와 yToMinutes는 서로 역함수', () => {
    expect(minutesToY(DAY_START, DAY_START)).toBe(0);
    expect(minutesToY(10 * 60, DAY_START)).toBe(4 * 60 * PX_PER_MIN);
    for (const m of [360, 600, 735, 1440]) {
      expect(yToMinutes(minutesToY(m, DAY_START), DAY_START)).toBe(m);
    }
  });

  it('xToDayIndex는 열 인덱스를 계산하고 범위 밖은 가장자리로', () => {
    expect(xToDayIndex(0, 400, 4)).toBe(0);
    expect(xToDayIndex(150, 400, 4)).toBe(1);
    expect(xToDayIndex(399, 400, 4)).toBe(3);
    expect(xToDayIndex(-50, 400, 4)).toBe(0);
    expect(xToDayIndex(999, 400, 4)).toBe(3);
  });

  it('clamp', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
  });
});

describe('snap', () => {
  it('반올림/내림/올림', () => {
    expect(snap(604, 30)).toBe(600);
    expect(snap(616, 30)).toBe(630);
    expect(snap(629, 30, 'floor')).toBe(600);
    expect(snap(601, 15, 'ceil')).toBe(615);
  });
});

describe('드래그 생성 범위', () => {
  it('10:00 → 11:30 드래그', () => {
    expect(computeCreateRange(602, 688, 30, DAY_START, DAY_END)).toEqual({ start: 600, end: 690 });
  });
  it('역방향(위로) 드래그도 동작', () => {
    expect(computeCreateRange(690, 600, 30, DAY_START, DAY_END)).toEqual({ start: 600, end: 690 });
  });
  it('최소 길이 = 스냅 1칸', () => {
    expect(computeCreateRange(600, 605, 30, DAY_START, DAY_END)).toEqual({ start: 600, end: 630 });
    expect(computeCreateRange(600, 595, 15, DAY_START, DAY_END)).toEqual({ start: 585, end: 600 });
  });
  it('하루 범위 밖으로 늘어나지 않음', () => {
    expect(computeCreateRange(1400, 2000, 30, DAY_START, DAY_END)).toEqual({ start: 1410, end: 1440 });
    expect(computeCreateRange(400, 0, 30, DAY_START, DAY_END)).toEqual({ start: 360, end: 390 });
  });
  it('클릭하면 클릭한 칸부터 1시간', () => {
    expect(clickCreateRange(625, 30, DAY_START, DAY_END)).toEqual({ start: 600, end: 660 });
    expect(clickCreateRange(1430, 30, DAY_START, DAY_END)).toEqual({ start: 1380, end: 1440 });
  });
});

describe('이동 / 리사이즈', () => {
  it('잡은 오프셋을 유지하며 스냅', () => {
    // 90분 블록을 시작점에서 20분 아래를 잡고 14:20 위치로 끌면 → 14:00 시작
    expect(computeMoveStart(860, 20, 90, 30, DAY_START, DAY_END)).toBe(840);
  });
  it('하루 범위 밖으로 이동하지 않음', () => {
    expect(computeMoveStart(1430, 0, 90, 30, DAY_START, DAY_END)).toBe(1350);
    expect(computeMoveStart(100, 0, 60, 30, DAY_START, DAY_END)).toBe(360);
  });
  it('아래 끝 리사이즈', () => {
    expect(computeResize('bottom', 760, 600, 690, 30, DAY_START, DAY_END)).toEqual({ start: 600, end: 750 });
    expect(computeResize('bottom', 500, 600, 690, 30, DAY_START, DAY_END)).toEqual({ start: 600, end: 630 });
  });
  it('위 끝 리사이즈', () => {
    expect(computeResize('top', 545, 600, 690, 30, DAY_START, DAY_END)).toEqual({ start: 540, end: 690 });
    expect(computeResize('top', 800, 600, 690, 30, DAY_START, DAY_END)).toEqual({ start: 660, end: 690 });
  });
});
