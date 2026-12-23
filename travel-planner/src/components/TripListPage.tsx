import { useRef, useState } from 'react';
import { formatRange } from '../lib/dates';
import { ImportError, SCHEMA_VERSION, downloadJson, parseImport } from '../lib/storage';
import { createTrip, deleteTrip, duplicateTrip, importTrips } from '../store/actions';
import { askConfirm, useStore } from '../store/useStore';
import CloudStatus from './CloudStatus';
import Modal from './Modal';
import Toast from './Toast';
import TripForm, { defaultFormValues } from './TripForm';

export default function TripListPage() {
  const trips = useStore((s) => s.trips);
  const showToast = useStore((s) => s.showToast);
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sorted = [...trips].sort((a, b) => a.startDate.localeCompare(b.startDate));

  const onImport = async (file: File) => {
    try {
      const n = importTrips(parseImport(await file.text()));
      showToast({ message: `여행 ${n}개를 가져왔어요.` });
    } catch (err) {
      showToast({ message: err instanceof ImportError ? err.message : '파일을 가져오지 못했어요.' });
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">✈️ 여행 일정 플래너</h1>
          <p className="mt-1 text-sm text-slate-500">여행 기간을 만들고, 시간표에 드래그해서 일정을 채워보세요.</p>
          <CloudStatus className="mt-1" />
        </div>
        <div className="flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImport(f);
              e.target.value = '';
            }}
          />
          <button className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50" onClick={() => fileRef.current?.click()}>
            JSON 가져오기
          </button>
          <button
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-40"
            disabled={trips.length === 0}
            onClick={async () => {
              const r = await downloadJson('travel-planner-backup.json', { schemaVersion: SCHEMA_VERSION, trips });
              if (r === 'failed') showToast({ message: '이 화면에서는 파일을 저장할 수 없어요.' });
            }}
          >
            전체 백업
          </button>
          <button className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700" onClick={() => setCreating(true)}>
            + 새 여행
          </button>
        </div>
      </header>

      {sorted.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="text-4xl">🧳</div>
          <p className="mt-3 text-slate-600">아직 여행이 없어요.</p>
          <button className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700" onClick={() => setCreating(true)}>
            첫 여행 만들기
          </button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sorted.map((t) => (
            <li key={t.id} className="group rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
              <a href={`#trip-${encodeURIComponent(t.id)}`} className="block px-5 pt-4 pb-2">
                <div className="text-lg font-semibold">{t.name}</div>
                {t.destination && <div className="text-sm text-slate-500">📍 {t.destination}</div>}
                <div className="mt-1 text-sm text-slate-600">{formatRange(t.startDate, t.endDate)}</div>
                <div className="mt-1 text-xs text-slate-400">일정 {t.events.length + t.allDayEvents.length}개</div>
              </a>
              <div className="flex justify-end gap-1 px-3 pb-3">
                <button className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100" onClick={() => duplicateTrip(t.id)}>
                  복제
                </button>
                <button
                  className="rounded px-2 py-1 text-xs text-red-500 hover:bg-red-50"
                  onClick={async () => {
                    if (await askConfirm(`"${t.name}" 여행을 삭제할까요? 되돌릴 수 없어요.`, '삭제')) deleteTrip(t.id);
                  }}
                >
                  삭제
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <Modal title="새 여행 만들기" onClose={() => setCreating(false)}>
          <TripForm
            initial={defaultFormValues()}
            submitLabel="만들기"
            onCancel={() => setCreating(false)}
            onSubmit={(v) => {
              const trip = createTrip(v);
              setCreating(false);
              location.hash = `#trip-${encodeURIComponent(trip.id)}`;
            }}
          />
        </Modal>
      )}
      <Toast />
    </div>
  );
}
