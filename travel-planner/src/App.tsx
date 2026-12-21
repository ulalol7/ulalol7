import { useEffect, useState } from 'react';
import TripListPage from './components/TripListPage';
import TripPage from './components/TripPage';

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

export default function App() {
  const hash = useHash();
  const m = hash.match(/^#\/trip\/(.+)$/);
  if (m) {
    const id = decodeURIComponent(m[1]);
    return <TripPage key={id} tripId={id} />;
  }
  return <TripListPage />;
}
