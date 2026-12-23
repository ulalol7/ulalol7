export interface LayoutInfo {
  column: number;
  columnCount: number;
}

interface Timed {
  id: string;
  startMinutes: number;
  endMinutes: number;
}

/**
 * 구글 캘린더 방식의 겹침 레이아웃.
 * 1) 시간이 서로 이어서 겹치는 블록들을 하나의 클러스터로 묶고
 * 2) 클러스터 안에서 겹치지 않는 가장 왼쪽 칸에 배치한다.
 * 블록 폭 = 열 폭 / columnCount
 */
export function layoutEvents(events: Timed[]): Map<string, LayoutInfo> {
  const sorted = [...events].sort(
    (a, b) =>
      a.startMinutes - b.startMinutes ||
      b.endMinutes - b.startMinutes - (a.endMinutes - a.startMinutes) ||
      a.id.localeCompare(b.id),
  );
  const result = new Map<string, LayoutInfo>();
  let cluster: { id: string; col: number }[] = [];
  let colEnds: number[] = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    for (const c of cluster) result.set(c.id, { column: c.col, columnCount: colEnds.length });
    cluster = [];
    colEnds = [];
  };

  for (const ev of sorted) {
    if (ev.startMinutes >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    let col = colEnds.findIndex((end) => end <= ev.startMinutes);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(ev.endMinutes);
    } else {
      colEnds[col] = ev.endMinutes;
    }
    cluster.push({ id: ev.id, col });
    clusterEnd = Math.max(clusterEnd, ev.endMinutes);
  }
  flush();
  return result;
}

export interface AllDayLayout {
  id: string;
  startIdx: number;
  endIdx: number;
  lane: number;
}

/** 종일 일정 막대를 날짜 범위에 맞춰 자르고, 겹치지 않도록 줄(lane)을 배정한다. */
export function layoutAllDay(
  items: { id: string; startDate: string; endDate: string }[],
  dates: string[],
): { bars: AllDayLayout[]; laneCount: number } {
  if (dates.length === 0) return { bars: [], laneCount: 0 };
  const first = dates[0];
  const last = dates[dates.length - 1];
  const visible = items
    .filter((it) => it.endDate >= first && it.startDate <= last)
    .map((it) => ({
      id: it.id,
      startIdx: it.startDate < first ? 0 : dates.indexOf(it.startDate),
      endIdx: it.endDate > last ? dates.length - 1 : dates.indexOf(it.endDate),
    }))
    .filter((b) => b.startIdx >= 0 && b.endIdx >= b.startIdx)
    .sort((a, b) => a.startIdx - b.startIdx || b.endIdx - b.startIdx - (a.endIdx - a.startIdx));

  const laneEnds: number[] = [];
  const bars: AllDayLayout[] = visible.map((b) => {
    let lane = laneEnds.findIndex((end) => end < b.startIdx);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(b.endIdx);
    } else {
      laneEnds[lane] = b.endIdx;
    }
    return { ...b, lane };
  });
  return { bars, laneCount: laneEnds.length };
}
