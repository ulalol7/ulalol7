import type { AllDayEvent, ChecklistItem, StorageData, Trip, TripEvent } from '../types';
import { isCategory } from './categories';
import { isDateStr, tripLength } from './dates';
import { claudeUse, inFrame } from './claude';
import { newId } from './id';

export const STORAGE_KEY = 'travel-planner';
export const SCHEMA_VERSION = 1;
export const MAX_TRIP_DAYS = 30;

export class ImportError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const optStr = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined);
const optNum = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const isInt = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

function normalizeEvent(o: unknown, where: string): TripEvent {
  if (!isObj(o)) throw new ImportError(`${where}: 일정 형식이 올바르지 않습니다.`);
  if (!isDateStr(o.date)) throw new ImportError(`${where}: 날짜(date)가 올바르지 않습니다.`);
  if (!isInt(o.startMinutes, 0, 1440) || !isInt(o.endMinutes, 0, 1440) || o.endMinutes <= o.startMinutes) {
    throw new ImportError(`${where}: 시작/종료 시각이 올바르지 않습니다.`);
  }
  const checklist: ChecklistItem[] = Array.isArray(o.checklist)
    ? o.checklist.filter(isObj).map((c) => ({
        id: typeof c.id === 'string' ? c.id : newId(),
        text: typeof c.text === 'string' ? c.text : '',
        done: c.done === true,
      }))
    : [];
  return {
    id: typeof o.id === 'string' && o.id ? o.id : newId(),
    date: o.date,
    startMinutes: o.startMinutes,
    endMinutes: o.endMinutes,
    title: typeof o.title === 'string' ? o.title : '',
    category: isCategory(o.category) ? o.category : 'etc',
    place: optStr(o.place),
    memo: optStr(o.memo),
    cost: optNum(o.cost),
    currency: optStr(o.currency),
    links: Array.isArray(o.links) ? o.links.filter((l): l is string => typeof l === 'string') : [],
    checklist,
  };
}

function normalizeAllDay(o: unknown, where: string): AllDayEvent {
  if (!isObj(o)) throw new ImportError(`${where}: 종일 일정 형식이 올바르지 않습니다.`);
  if (!isDateStr(o.startDate) || !isDateStr(o.endDate) || o.endDate < o.startDate) {
    throw new ImportError(`${where}: 종일 일정 날짜가 올바르지 않습니다.`);
  }
  return {
    id: typeof o.id === 'string' && o.id ? o.id : newId(),
    startDate: o.startDate,
    endDate: o.endDate,
    title: typeof o.title === 'string' ? o.title : '',
    category: isCategory(o.category) ? o.category : 'lodging',
    place: optStr(o.place),
    memo: optStr(o.memo),
    cost: optNum(o.cost),
    currency: optStr(o.currency),
  };
}

/** 알 수 없는 값을 검증해서 Trip으로 만든다. 잘못된 값이면 ImportError. */
export function normalizeTrip(o: unknown, where = '여행'): Trip {
  if (!isObj(o)) throw new ImportError(`${where}: 여행 데이터 형식이 올바르지 않습니다.`);
  if (typeof o.name !== 'string') throw new ImportError(`${where}: 여행 이름(name)이 없습니다.`);
  if (!isDateStr(o.startDate) || !isDateStr(o.endDate) || o.endDate < o.startDate) {
    throw new ImportError(`${where}: 시작일/종료일이 올바르지 않습니다.`);
  }
  if (tripLength(o.startDate, o.endDate) > MAX_TRIP_DAYS) {
    throw new ImportError(`${where}: 여행 기간은 최대 ${MAX_TRIP_DAYS}일입니다.`);
  }
  const dayStartHour = isInt(o.dayStartHour, 0, 23) ? o.dayStartHour : 6;
  let dayEndHour = isInt(o.dayEndHour, 1, 24) ? o.dayEndHour : 24;
  if (dayEndHour <= dayStartHour) dayEndHour = 24;
  const snapMinutes = o.snapMinutes === 15 || o.snapMinutes === 30 || o.snapMinutes === 60 ? o.snapMinutes : 30;
  const name = o.name.trim() || '이름 없는 여행';
  const now = Date.now();
  return {
    id: typeof o.id === 'string' && o.id ? o.id : newId(),
    name,
    destination: optStr(o.destination),
    startDate: o.startDate,
    endDate: o.endDate,
    dayStartHour,
    dayEndHour,
    snapMinutes,
    events: Array.isArray(o.events) ? o.events.map((e, i) => normalizeEvent(e, `${name} 일정 ${i + 1}`)) : [],
    allDayEvents: Array.isArray(o.allDayEvents)
      ? o.allDayEvents.map((e, i) => normalizeAllDay(e, `${name} 종일 일정 ${i + 1}`))
      : [],
    createdAt: optNum(o.createdAt) ?? now,
    updatedAt: optNum(o.updatedAt) ?? now,
  };
}

/** 저장 데이터(구버전 포함)를 현재 스키마로 변환. 새 버전이 생기면 여기에 마이그레이션을 추가한다. */
export function migrate(data: unknown): StorageData {
  if (isObj(data) && data.schemaVersion === 1 && Array.isArray(data.trips)) {
    const trips: Trip[] = [];
    for (const t of data.trips) {
      try {
        trips.push(normalizeTrip(t));
      } catch {
        // 손상된 여행 하나 때문에 전체를 잃지 않도록 건너뛴다.
      }
    }
    return { schemaVersion: 1, trips };
  }
  return { schemaVersion: 1, trips: [] };
}

export function loadTrips(): Trip[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return migrate(JSON.parse(raw)).trips;
  } catch {
    return [];
  }
}

export function saveTrips(trips: Trip[]): void {
  try {
    const data: StorageData = { schemaVersion: SCHEMA_VERSION, trips };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 저장 공간 초과 등. 다음 변경 때 다시 시도된다.
  }
}

/** 가져오기: 전체 백업({schemaVersion, trips}) 또는 여행 하나(Trip) 모두 허용 */
export function parseImport(text: string): Trip[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError('JSON 파일을 읽을 수 없습니다.');
  }
  if (isObj(data) && Array.isArray(data.trips)) {
    if (data.trips.length === 0) throw new ImportError('파일에 여행이 없습니다.');
    return data.trips.map((t, i) => normalizeTrip(t, `여행 ${i + 1}`));
  }
  return [normalizeTrip(data)];
}

/** JSON 파일 저장. Claude 아티팩트에서는 downloads 기능을, 일반 브라우저에서는 링크 다운로드를 쓴다. */
export async function downloadJson(filename: string, data: unknown): Promise<'saved' | 'declined' | 'failed'> {
  const text = JSON.stringify(data, null, 2);
  const downloads = await claudeUse('downloads');
  if (downloads) {
    try {
      await downloads.save({ filename, data: text });
      return 'saved';
    } catch (err) {
      return (err as { code?: string })?.code === 'declined' ? 'declined' : 'failed';
    }
  }
  if (inFrame() && (window as unknown as { claude?: unknown }).claude) return 'failed';
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}
