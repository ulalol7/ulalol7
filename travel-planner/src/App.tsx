import { useEffect, useState } from 'react';
import ConfirmHost from './components/ConfirmHost';
import TripListPage from './components/TripListPage';
import TripPage from './components/TripPage';
import { startCloudSync } from './lib/cloud';
import { useStore } from './store/useStore';

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

let cloudStarted = false;

export default function App() {
  const hash = useHash();
  const cloud = useStore((s) => s.cloud);
  useEffect(() => {
    if (cloudStarted) return;
    cloudStarted = true;
    void startCloudSync();
  }, []);

  if (cloud === 'loading') {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">☁️ 여행 일정을 불러오는 중…</div>
    );
  }

  const m = hash.match(/^#trip-(.+)$/);
  return (
    <>
      {m ? <TripPage key={m[1]} tripId={decodeURIComponent(m[1])} /> : <TripListPage />}
      <ConfirmHost />
    </>
  );
}
