import { create } from 'zustand';
import type { Selection, Trip, TripEvent } from '../types';
import { loadTrips, saveTrips } from '../lib/storage';

export const HISTORY_LIMIT = 100;

export interface Toast {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface UIState {
  selected: Selection;
  panelOpen: boolean;
  /** 블록 안에서 제목을 입력 중인 일정 id */
  editingId: string | null;
  /** 붙여넣기 대상 날짜(마지막으로 클릭한 날짜 열) */
  lastClickedDate: string | null;
  clipboard: TripEvent | null;
  toast: Toast | null;
  /** 앱 안의 확인 창 */
  confirmDialog: ConfirmDialog | null;
  /** 클라우드 저장 상태. local = 클라우드 없음(일반 브라우저) */
  cloud: 'local' | 'loading' | 'ready' | 'saving' | 'offline' | 'error';
}

export interface ConfirmDialog {
  message: string;
  confirmLabel: string;
  danger: boolean;
  resolve: (ok: boolean) => void;
}

type TripsUpdater = (trips: Trip[]) => Trip[];

export interface StoreState extends UIState {
  trips: Trip[];
  past: Trip[][];
  future: Trip[][];
  /** 진행 중인 편집(텍스트 입력, 인라인 생성)이 시작되기 전의 스냅샷 */
  pending: Trip[] | null;

  /** 실행 취소 기록 1단계를 남기며 변경 */
  commit: (fn: TripsUpdater) => void;
  /** 기록 없이 변경(입력 중 실시간 반영용) */
  setLive: (fn: TripsUpdater) => void;
  beginEdit: () => void;
  endEdit: () => void;
  cancelEdit: () => void;
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
  setUI: (p: Partial<UIState>) => void;
  showToast: (t: Omit<Toast, 'id'>) => void;
  hideToast: () => void;
}

const hasStorage = (() => {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
})();

let toastSeq = 0;

export const useStore = create<StoreState>()((set, get) => ({
  trips: hasStorage ? loadTrips() : [],
  past: [],
  future: [],
  pending: null,

  selected: null,
  panelOpen: false,
  editingId: null,
  lastClickedDate: null,
  clipboard: null,
  toast: null,
  confirmDialog: null,
  cloud: 'local',

  commit: (fn) => {
    get().endEdit();
    const { trips, past } = get();
    const next = fn(trips);
    if (next === trips) return;
    set({ trips: next, past: [...past, trips].slice(-HISTORY_LIMIT), future: [] });
  },

  setLive: (fn) => set((s) => ({ trips: fn(s.trips) })),

  beginEdit: () => {
    if (get().pending === null) set({ pending: get().trips });
  },

  endEdit: () => {
    const { pending, trips, past } = get();
    if (pending === null) return;
    if (pending === trips) {
      set({ pending: null });
      return;
    }
    set({ pending: null, past: [...past, pending].slice(-HISTORY_LIMIT), future: [] });
  },

  cancelEdit: () => {
    const { pending } = get();
    if (pending === null) return;
    set({ trips: pending, pending: null });
  },

  undo: () => {
    get().endEdit();
    const { past, trips, future } = get();
    if (past.length === 0) return;
    set({
      trips: past[past.length - 1],
      past: past.slice(0, -1),
      future: [trips, ...future].slice(0, HISTORY_LIMIT),
      editingId: null,
    });
  },

  redo: () => {
    get().endEdit();
    const { past, trips, future } = get();
    if (future.length === 0) return;
    set({
      trips: future[0],
      past: [...past, trips].slice(-HISTORY_LIMIT),
      future: future.slice(1),
      editingId: null,
    });
  },

  clearHistory: () => set({ past: [], future: [], pending: null }),

  setUI: (p) => set(p),

  showToast: (t) => set({ toast: { ...t, id: ++toastSeq } }),
  hideToast: () => set({ toast: null }),
}));

// ---- localStorage 자동 저장 (500ms 디바운스) ----
if (hasStorage) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const persist = () => {
    const { trips, editingId } = useStore.getState();
    // 제목 입력 중인(아직 확정 안 된) 블록은 저장하지 않는다.
    const data = editingId
      ? trips.map((t) => ({
          ...t,
          events: t.events.filter((e) => e.id !== editingId),
          allDayEvents: t.allDayEvents.filter((e) => e.id !== editingId),
        }))
      : trips;
    saveTrips(data);
  };
  useStore.subscribe((s, prev) => {
    if (s.trips === prev.trips) return;
    clearTimeout(timer);
    timer = setTimeout(persist, 500);
  });
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => {
      clearTimeout(timer);
      persist();
    });
  }
}

/** confirm() 대신 쓰는 앱 안의 확인 창 */
export function askConfirm(message: string, confirmLabel = '확인', danger = true): Promise<boolean> {
  return new Promise((resolve) => {
    useStore.getState().confirmDialog?.resolve(false);
    useStore.setState({
      confirmDialog: {
        message,
        confirmLabel,
        danger,
        resolve: (ok) => {
          useStore.setState({ confirmDialog: null });
          resolve(ok);
        },
      },
    });
  });
}
