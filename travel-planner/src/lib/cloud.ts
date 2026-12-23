import type { Trip } from '../types';
import { claudeUse } from './claude';
import { normalizeTrip } from './storage';
import { useStore } from '../store/useStore';

/**
 * Claude 아티팩트의 db에 여행을 1문서씩 저장한다(trips/<id>).
 * db를 쓸 수 없는 환경(일반 브라우저)에서는 아무것도 하지 않고 localStorage만 쓴다.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

const LOAD_TIMEOUT = 10_000;
const SYNC_DELAY = 800;

let db: Db = null;
/** 마지막으로 클라우드에 저장된 여행(스토어 객체 참조) */
const synced = new Map<string, Trip>();
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let again = false;

const plain = (t: Trip) => JSON.parse(JSON.stringify(t)) as Record<string, unknown>;

function withoutDraft(t: Trip, editingId: string | null): Trip {
  if (!editingId) return t;
  return {
    ...t,
    events: t.events.filter((e) => e.id !== editingId),
    allDayEvents: t.allDayEvents.filter((e) => e.id !== editingId),
  };
}

async function sync() {
  if (!db) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  const set = useStore.setState;
  try {
    do {
      again = false;
      const { trips, editingId } = useStore.getState();
      const changed = trips.filter((t) => synced.get(t.id) !== t);
      const current = new Set(trips.map((t) => t.id));
      const removed = [...synced.keys()].filter((id) => !current.has(id));
      if (changed.length === 0 && removed.length === 0) break;
      set({ cloud: 'saving' });
      for (const t of changed) {
        await db.doc(`trips/${t.id}`).set(plain(withoutDraft(t, editingId)));
        // 초안이 섞인 상태로 저장했다면, 확정된 뒤 다시 저장되도록 기록하지 않는다.
        const hasDraft =
          !!editingId && (t.events.some((e) => e.id === editingId) || t.allDayEvents.some((e) => e.id === editingId));
        if (!hasDraft) synced.set(t.id, t);
      }
      for (const id of removed) {
        await db.doc(`trips/${id}`).delete();
        synced.delete(id);
      }
    } while (again);
    set({ cloud: 'ready' });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    set({ cloud: 'error' });
    useStore.getState().showToast({
      message:
        code === 'quota_exceeded'
          ? '저장 공간이 가득 찼어요. 오래된 여행을 지워 주세요.'
          : '클라우드에 저장하지 못했어요. 이 브라우저에는 저장되어 있어요.',
    });
  } finally {
    running = false;
  }
}

function scheduleSync() {
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), SYNC_DELAY);
}

export async function startCloudSync(): Promise<void> {
  const found = await claudeUse('db');
  if (!found) return; // 일반 브라우저: localStorage만 사용
  useStore.setState({ cloud: 'loading' });

  await new Promise<void>((resolve) => {
    let done = false;
    let unsub: (() => void) | undefined;
    const finish = () => {
      done = true;
      clearTimeout(t);
      resolve();
      setTimeout(() => unsub?.(), 0);
    };
    const t = setTimeout(() => {
      if (done) return;
      // 불러오지 못했으면 저장도 하지 않는다(빈 데이터로 덮어쓰지 않도록).
      useStore.setState({ cloud: 'offline' });
      finish();
    }, LOAD_TIMEOUT);
    try {
      unsub = found.collection('trips').onSnapshot(
        (snap: Db) => {
          if (done || snap.metadata?.fromCache) return;
          const remote: Trip[] = [];
          for (const d of snap.docs) {
            try {
              remote.push(normalizeTrip(d.data()));
            } catch {
              /* 손상된 문서는 건너뜀 */
            }
          }
          const remoteIds = new Set(remote.map((r) => r.id));
          // 클라우드가 기준. 이 브라우저에만 있던 여행은 클라우드로 올린다.
          const localOnly = useStore.getState().trips.filter((t) => !remoteIds.has(t.id));
          const merged = [...remote, ...localOnly];
          for (const r of remote) synced.set(r.id, r);
          useStore.setState({ trips: merged, cloud: 'ready' });
          db = found;
          useStore.subscribe((s, prev) => {
            if (s.trips !== prev.trips || s.editingId !== prev.editingId) scheduleSync();
          });
          if (localOnly.length) scheduleSync();
          window.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
              clearTimeout(timer);
              void sync();
            }
          });
          finish();
        },
        () => {
          if (done) return;
          useStore.setState({ cloud: 'offline' });
          finish();
        },
      );
    } catch {
      useStore.setState({ cloud: 'offline' });
      finish();
    }
  });
}
