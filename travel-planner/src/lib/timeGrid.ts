/**
 * 픽셀 ↔ 시간 변환과 스냅 계산을 한곳에 모은 모듈.
 * 모든 시간 값은 자정 기준 분(minute) 정수.
 */

export const HOUR_HEIGHT = 60; // 1시간 = 60px
export const PX_PER_MIN = HOUR_HEIGHT / 60;
export const MIN_COL_WIDTH = 140;
export const DRAG_THRESHOLD = 4; // 이 거리(px) 미만이면 클릭으로 간주
export const DEFAULT_CLICK_DURATION = 60;

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function minutesToY(min: number, dayStartMin: number, pxPerMin = PX_PER_MIN): number {
  return (min - dayStartMin) * pxPerMin;
}

export function yToMinutes(y: number, dayStartMin: number, pxPerMin = PX_PER_MIN): number {
  return y / pxPerMin + dayStartMin;
}

export type SnapMode = 'round' | 'floor' | 'ceil';

export function snap(min: number, step: number, mode: SnapMode = 'round'): number {
  const q = min / step;
  const n = mode === 'floor' ? Math.floor(q) : mode === 'ceil' ? Math.ceil(q) : Math.round(q);
  return n * step;
}

/** 열 컨테이너 기준 x 좌표 → 날짜 열 인덱스(범위 밖이면 가장자리 열) */
export function xToDayIndex(x: number, totalWidth: number, dayCount: number): number {
  if (dayCount <= 0 || totalWidth <= 0) return 0;
  return clamp(Math.floor((x / totalWidth) * dayCount), 0, dayCount - 1);
}

export interface Range {
  start: number;
  end: number;
}

/** 드래그로 새 블록을 그릴 때의 범위. 양 끝을 스냅에 반올림하고, 최소 1칸. 역방향 드래그도 지원. */
export function computeCreateRange(
  anchorMin: number,
  currentMin: number,
  step: number,
  dayStartMin: number,
  dayEndMin: number,
): Range {
  const a = clamp(snap(anchorMin, step), dayStartMin, dayEndMin);
  const c = clamp(snap(currentMin, step), dayStartMin, dayEndMin);
  let start = Math.min(a, c);
  let end = Math.max(a, c);
  if (end - start < step) {
    if (currentMin < anchorMin) {
      start = end - step;
    } else {
      end = start + step;
    }
  }
  if (start < dayStartMin) {
    start = dayStartMin;
    end = start + step;
  }
  if (end > dayEndMin) {
    end = dayEndMin;
    start = end - step;
  }
  return { start, end };
}

/** 클릭(드래그 없음)으로 만드는 기본 블록: 클릭한 칸부터 1시간 */
export function clickCreateRange(
  pointerMin: number,
  step: number,
  dayStartMin: number,
  dayEndMin: number,
  duration = DEFAULT_CLICK_DURATION,
): Range {
  const dur = Math.min(Math.max(duration, step), dayEndMin - dayStartMin);
  const start = clamp(snap(pointerMin, step, 'floor'), dayStartMin, dayEndMin - dur);
  return { start, end: start + dur };
}

/** 블록 이동: 잡은 지점의 오프셋을 유지한 채 시작 시각을 스냅하고 하루 범위 안으로 제한 */
export function computeMoveStart(
  pointerMin: number,
  grabOffsetMin: number,
  duration: number,
  step: number,
  dayStartMin: number,
  dayEndMin: number,
): number {
  const raw = snap(pointerMin - grabOffsetMin, step);
  return clamp(raw, dayStartMin, Math.max(dayStartMin, dayEndMin - duration));
}

/** 위/아래 가장자리 리사이즈 */
export function computeResize(
  edge: 'top' | 'bottom',
  pointerMin: number,
  start: number,
  end: number,
  step: number,
  dayStartMin: number,
  dayEndMin: number,
): Range {
  const p = snap(pointerMin, step);
  if (edge === 'top') {
    return { start: clamp(p, dayStartMin, end - step), end };
  }
  return { start, end: clamp(p, start + step, dayEndMin) };
}
