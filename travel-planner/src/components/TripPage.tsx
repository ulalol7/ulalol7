import { useCallback, useEffect, useState } from 'react';
import type { TripFormValues } from '../types';
import {
  applyTripSettings,
  copySelection,
  countOutOfRange,
  deleteSelection,
  findSelected,
  getTrip,
  nudgeSelection,
  pasteClipboard,
} from '../store/actions';
import { askConfirm, useStore } from '../store/useStore';
import DetailPanel from './DetailPanel';
import Modal from './Modal';
import PrintView from './PrintView';
import TimeGrid from './TimeGrid';
import Toast from './Toast';
import TopBar from './TopBar';
import TripForm from './TripForm';

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};

function useShortcuts(tripId: string, disabled: boolean) {
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      // 입력창에 포커스가 있으면 앱 단축키를 가로채지 않는다(브라우저 기본 텍스트 편집).
      const s = useStore.getState();
      if (isTyping(e.target) || e.isComposing || s.confirmDialog) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        s.redo();
        return;
      }
      if (mod && key === 'c') {
        if (s.selected?.kind === 'event') {
          e.preventDefault();
          copySelection(tripId);
        }
        return;
      }
      if (mod && key === 'v') {
        if (s.clipboard) {
          e.preventDefault();
          pasteClipboard(tripId);
        }
        return;
      }
      if (mod || e.altKey) return;
      if (e.key === 'Escape') {
        if (s.panelOpen) s.setUI({ panelOpen: false });
        else if (s.selected) s.setUI({ selected: null });
        return;
      }
      if (!s.selected) return;
      switch (e.key) {
        case 'Delete':
        case 'Backspace':
          e.preventDefault();
          deleteSelection(tripId);
          break;
        case 'Enter':
          e.preventDefault();
          s.setUI({ panelOpen: true });
          break;
        case 'ArrowUp':
        case 'ArrowDown':
        case 'ArrowLeft':
        case 'ArrowRight':
          if (s.selected.kind !== 'event') return;
          e.preventDefault();
          nudgeSelection(tripId, e.key.slice(5).toLowerCase() as 'up' | 'down' | 'left' | 'right');
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tripId, disabled]);
}

export default function TripPage({ tripId }: { tripId: string }) {
  const trip = useStore((s) => s.trips.find((t) => t.id === tripId));
  const selected = useStore((s) => s.selected);
  const panelOpen = useStore((s) => s.panelOpen);
  const setUI = useStore((s) => s.setUI);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // 여행을 열 때 이전 여행의 기록/선택 상태 초기화
  useEffect(() => {
    useStore.getState().clearHistory();
    setUI({ selected: null, panelOpen: false, editingId: null, lastClickedDate: null });
  }, [tripId, setUI]);

  // 실행 취소 등으로 선택한 일정이 사라지면 선택 해제
  const selectedExists = !!findSelected(trip, selected);
  useEffect(() => {
    if (selected && !selectedExists) setUI({ selected: null, panelOpen: false });
  }, [selected, selectedExists, setUI]);

  useShortcuts(tripId, settingsOpen);

  const onApplySettings = useCallback(
    async (v: TripFormValues) => {
      const t = getTrip(tripId);
      if (!t) return;
      const n = countOutOfRange(t, v);
      if (
        n > 0 &&
        !(await askConfirm(`변경한 기간/시간 범위 밖에 있는 일정 ${n}개가 삭제됩니다. 계속할까요? (Ctrl+Z로 되돌릴 수 있어요)`, '삭제하고 저장'))
      ) {
        return;
      }
      applyTripSettings(tripId, v);
      setSettingsOpen(false);
    },
    [tripId],
  );

  if (!trip) {
    return (
      <div className="p-10 text-center">
        <p className="text-slate-600">여행을 찾을 수 없어요.</p>
        <a href="#" className="mt-3 inline-block text-blue-600 hover:underline">
          ← 목록으로
        </a>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col print:block print:h-auto">
      <TopBar trip={trip} onSettings={() => setSettingsOpen(true)} />
      <div className="flex min-h-0 flex-1 print:hidden">
        <div className="min-w-0 flex-1">
          <TimeGrid trip={trip} />
        </div>
        {panelOpen && selectedExists && <DetailPanel trip={trip} />}
      </div>
      <div className="flex gap-4 border-t border-slate-200 bg-white px-4 py-1.5 text-[11px] text-slate-500 print:hidden">
        <span>드래그: 일정 추가</span>
        <span>블록 끌기: 이동 (Alt: 복제)</span>
        <span>가장자리: 길이 조절</span>
        <span>더블클릭/Enter: 상세</span>
        <span>Delete: 삭제</span>
        <span>Ctrl+Z / Ctrl+Shift+Z</span>
        <span>Ctrl+C / Ctrl+V</span>
        <span>방향키: 이동</span>
      </div>
      <PrintView trip={trip} />
      {settingsOpen && (
        <Modal title="여행 설정" onClose={() => setSettingsOpen(false)}>
          <TripForm
            initial={{
              name: trip.name,
              destination: trip.destination ?? '',
              startDate: trip.startDate,
              endDate: trip.endDate,
              dayStartHour: trip.dayStartHour,
              dayEndHour: trip.dayEndHour,
              snapMinutes: trip.snapMinutes,
            }}
            submitLabel="저장"
            onCancel={() => setSettingsOpen(false)}
            onSubmit={onApplySettings}
          />
        </Modal>
      )}
      <Toast />
    </div>
  );
}
