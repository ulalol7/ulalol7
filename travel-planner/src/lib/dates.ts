import { addDays, differenceInCalendarDays, eachDayOfInterval, format, isValid, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateStr(s: unknown): s is string {
  return typeof s === 'string' && DATE_RE.test(s) && isValid(parseISO(s));
}

/**
 * "YYYY-MM-DD"를 로컬 자정으로 파싱한다.
 * new Date("YYYY-MM-DD")는 UTC로 해석되어 시간대에 따라 날짜가 밀리므로 쓰지 않는다.
 */
export function parseDate(s: string): Date {
  return parseISO(s);
}

export function toDateStr(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function addDaysStr(s: string, n: number): string {
  return toDateStr(addDays(parseDate(s), n));
}

export function tripLength(startDate: string, endDate: string): number {
  return differenceInCalendarDays(parseDate(endDate), parseDate(startDate)) + 1;
}

export function tripDates(startDate: string, endDate: string): string[] {
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (end < start) return [];
  return eachDayOfInterval({ start, end }).map(toDateStr);
}

export function weekdayKo(s: string): string {
  return format(parseDate(s), 'EEE', { locale: ko });
}

/** 예: "Day 1 · 3/14(토)" */
export function dayLabel(s: string, index: number): string {
  return `Day ${index + 1} · ${format(parseDate(s), 'M/d')}(${weekdayKo(s)})`;
}

/** 0 = 일요일, 6 = 토요일 */
export function dayOfWeek(s: string): number {
  return parseDate(s).getDay();
}

export function formatRange(startDate: string, endDate: string): string {
  const n = tripLength(startDate, endDate);
  const s = format(parseDate(startDate), 'yyyy.MM.dd');
  const e = format(parseDate(endDate), startDate.slice(0, 4) === endDate.slice(0, 4) ? 'MM.dd' : 'yyyy.MM.dd');
  const nights = n > 1 ? `${n - 1}박 ${n}일` : '당일';
  return `${s} – ${e} (${nights})`;
}

/** 분 → "HH:MM" (1440 → "24:00") */
export function minutesToHHMM(m: number): string {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatTimeRange(start: number, end: number): string {
  return `${minutesToHHMM(start)} – ${minutesToHHMM(end)}`;
}
