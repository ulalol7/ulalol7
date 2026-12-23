import { useState } from 'react';

const normalize = (url: string) => (/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`);

export default function LinksEditor({ links, onChange }: { links: string[]; onChange: (links: string[]) => void }) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (!t) return;
    onChange([...links, normalize(t)]);
    setText('');
  };
  return (
    <div>
      <ul className="space-y-1">
        {links.map((l, i) => (
          <li key={`${l}-${i}`} className="group flex items-center gap-2 text-sm">
            <a href={l} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-blue-600 hover:underline">
              🔗 {l.replace(/^https?:\/\//, '')}
            </a>
            <button
              className="text-slate-400 opacity-0 group-hover:opacity-100 hover:text-red-600"
              title="삭제"
              onClick={() => onChange(links.filter((_, j) => j !== i))}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex gap-1">
        <input
          value={text}
          placeholder="예약 페이지 등 URL"
          className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm outline-none focus:border-slate-500"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add();
            }
          }}
        />
        <button className="rounded-md bg-slate-100 px-2 text-sm hover:bg-slate-200" onClick={add}>
          추가
        </button>
      </div>
    </div>
  );
}
