import type { Category } from '../types';

export interface CategoryInfo {
  label: string;
  icon: string;
  color: string; // 진한 색(테두리, 글자)
  light: string; // 옅은 배경색
}

export const CATEGORIES: Record<Category, CategoryInfo> = {
  transport: { label: '이동', icon: '🚆', color: '#2563eb', light: '#dbeafe' },
  food: { label: '식사', icon: '🍽️', color: '#ea580c', light: '#ffedd5' },
  sightseeing: { label: '관광', icon: '📸', color: '#16a34a', light: '#dcfce7' },
  lodging: { label: '숙소', icon: '🏨', color: '#7c3aed', light: '#ede9fe' },
  shopping: { label: '쇼핑', icon: '🛍️', color: '#db2777', light: '#fce7f3' },
  etc: { label: '기타', icon: '📌', color: '#475569', light: '#e2e8f0' },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

export function isCategory(v: unknown): v is Category {
  return typeof v === 'string' && v in CATEGORIES;
}
