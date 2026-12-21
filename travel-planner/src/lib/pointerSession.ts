import { DRAG_THRESHOLD } from './timeGrid';

export interface PointerPoint {
  x: number;
  y: number;
  altKey: boolean;
}

interface SessionHandlers {
  /** 이동 거리가 임계값을 넘은 뒤 호출(자동 스크롤 시에도 호출) */
  onMove: (p: PointerPoint) => void;
  /** 끝: moved = 드래그였는지, cancelled = Esc/포인터 취소 */
  onEnd: (p: PointerPoint, info: { moved: boolean; cancelled: boolean }) => void;
  /** 자동 스크롤할 컨테이너와, 스크롤 영역 안에서 고정 헤더/라벨이 가리는 크기 */
  scroller?: () => { el: HTMLElement; insetTop: number; insetLeft: number } | null;
}

const EDGE = 40;

/**
 * Pointer Events + setPointerCapture 기반 드래그 세션.
 * 마우스가 그리드 밖으로 나가도 끊기지 않고, Esc로 취소, 가장자리 자동 스크롤을 처리한다.
 */
export function beginPointerSession(e: React.PointerEvent, h: SessionHandlers): void {
  const el = e.currentTarget as HTMLElement;
  const pointerId = e.pointerId;
  try {
    el.setPointerCapture(pointerId);
  } catch {
    /* 무시 */
  }
  const origin = { x: e.clientX, y: e.clientY };
  let last: PointerPoint = { x: e.clientX, y: e.clientY, altKey: e.altKey };
  let moved = false;
  let done = false;
  let raf = 0;

  const onMove = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    last = { x: ev.clientX, y: ev.clientY, altKey: ev.altKey };
    if (!moved && Math.hypot(last.x - origin.x, last.y - origin.y) >= DRAG_THRESHOLD) moved = true;
    if (moved) h.onMove(last);
  };

  const tick = () => {
    const sc = h.scroller?.();
    if (moved && sc) {
      const r = sc.el.getBoundingClientRect();
      const top = r.top + sc.insetTop;
      const left = r.left + sc.insetLeft;
      const speed = (dist: number) => Math.ceil((EDGE - dist) / 3);
      let dx = 0;
      let dy = 0;
      if (last.y < top + EDGE) dy = -speed(Math.max(0, last.y - top));
      else if (last.y > r.bottom - EDGE) dy = speed(Math.max(0, r.bottom - last.y));
      if (last.x < left + EDGE) dx = -speed(Math.max(0, last.x - left));
      else if (last.x > r.right - EDGE) dx = speed(Math.max(0, r.right - last.x));
      if (dx || dy) {
        const beforeTop = sc.el.scrollTop;
        const beforeLeft = sc.el.scrollLeft;
        sc.el.scrollBy(dx, dy);
        if (sc.el.scrollTop !== beforeTop || sc.el.scrollLeft !== beforeLeft) h.onMove(last);
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const finish = (cancelled: boolean) => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('keydown', onKey, true);
    try {
      el.releasePointerCapture(pointerId);
    } catch {
      /* 무시 */
    }
    h.onEnd(last, { moved, cancelled });
  };
  const onUp = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    last = { x: ev.clientX, y: ev.clientY, altKey: ev.altKey };
    finish(false);
  };
  const onCancel = () => finish(true);
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      finish(true);
    }
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', onKey, true);
}
