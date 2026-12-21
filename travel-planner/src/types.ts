export type Category = 'transport' | 'food' | 'sightseeing' | 'lodging' | 'shopping' | 'etc';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

/** 시간이 정해진 일정 블록. 시간은 자정 기준 분(0~1440) 정수. */
export interface TripEvent {
  id: string;
  date: string; // YYYY-MM-DD
  startMinutes: number;
  endMinutes: number;
  title: string;
  category: Category;
  place?: string;
  memo?: string;
  cost?: number;
  currency?: string;
  links: string[];
  checklist: ChecklistItem[];
}

/** 종일 일정(숙소 등). 여러 날에 걸칠 수 있다. */
export interface AllDayEvent {
  id: string;
  startDate: string;
  endDate: string;
  title: string;
  category: Category;
  place?: string;
  memo?: string;
  cost?: number;
  currency?: string;
}

export interface Trip {
  id: string;
  name: string;
  destination?: string;
  startDate: string;
  endDate: string;
  dayStartHour: number;
  dayEndHour: number;
  snapMinutes: number;
  events: TripEvent[];
  allDayEvents: AllDayEvent[];
  createdAt: number;
  updatedAt: number;
}

export interface StorageData {
  schemaVersion: 1;
  trips: Trip[];
}

export type Selection = { kind: 'event' | 'allday'; id: string } | null;

export interface TripFormValues {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  dayStartHour: number;
  dayEndHour: number;
  snapMinutes: number;
}
