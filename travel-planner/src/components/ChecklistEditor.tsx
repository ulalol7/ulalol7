import { useState } from 'react';
import type { ChecklistItem } from '../types';
import { newId } from '../lib/id';
import { useStore } from '../store/useStore';

export default function ChecklistEditor({
  items,
  onChange,
}: {
  items: ChecklistItem[];
  /** live = true면 기록 없이 반영(텍스트 입력 중) */
  onChange: (items: ChecklistItem[], live?: boolean) => void;
}) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (!t) return;
    onChange([...items, { id: newId(), text: t, done: false }]);
    setText('');
  };
  const done = items.filter((i) => i.done).length;

  return (
    <div>
      {items.length > 0 && (
        <div className="mb-1 text-[11px] text-slate-500">
          {done}/{items.length} 완료
        </div>
      )}
      <ul className="space-y-1">
        {items.map((it) => (
          <li key={it.id} className="group flex items-center gap-2">
            <input
              type="checkbox"
              checked={it.done}
              className="h-4 w-4 accent-slate-700"
              onChange={() => onChange(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}
            />
            <input
              value={it.text}
              className={`min-w-0 flex-1 rounded border border-transparent px-1 py-0.5 text-sm outline-none hover:border-slate-200 focus:border-slate-400 ${
                it.done ? 'text-slate-400 line-through' : ''
              }`}
              onFocus={() => useStore.getState().beginEdit()}
              onBlur={() => useStore.getState().endEdit()}
              onChange={(e) => onChange(items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)), true)}
            />
            <button
              className="text-slate-400 opacity-0 group-hover:opacity-100 hover:text-red-600"
              title="삭제"
              onClick={() => onChange(items.filter((x) => x.id !== it.id))}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex gap-1">
        <input
          value={text}
          placeholder="항목 추가 (예: 여권 챙기기)"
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
