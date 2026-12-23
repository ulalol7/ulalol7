import type { CSSProperties } from 'react';
import type { TripEvent } from '../types';
import { CATEGORIES } from '../lib/categories';
import { formatTimeRange } from '../lib/dates';
import { cancelInlineEdit, finishInlineEdit, setTitleLive } from '../store/actions';

export type BlockMode = 'move' | 'resize-top' | 'resize-bottom';

interface Props {
  tripId: string;
  event: TripEvent;
  style: CSSProperties;
  height: number;
  selected: boolean;
  editing: boolean;
  ghost: boolean;
  onPointerDown: (e: React.PointerEvent, ev: TripEvent, mode: BlockMode) => void;
}

export default function EventBlock({ tripId, event: ev, style, height, selected, editing, ghost, onPointerDown }: Props) {
  const cat = CATEGORIES[ev.category];
  const done = ev.checklist.filter((c) => c.done).length;
  const tier = height < 34 ? 'short' : height < 64 ? 'mid' : 'tall';

  return (
    <div
      data-event-id={ev.id}
      className={`absolute overflow-hidden rounded-md border-l-[3px] text-xs leading-tight shadow-sm select-none ${
        ghost ? 'opacity-30' : ''
      } ${selected ? 'z-10 ring-2 ring-offset-1' : 'hover:brightness-[0.97]'} ${editing ? 'z-20' : ''}`}
      style={
        {
          ...style,
          background: cat.light,
          borderLeftColor: cat.color,
          color: '#0f172a',
          '--tw-ring-color': cat.color,
          cursor: editing ? 'text' : 'grab',
        } as CSSProperties
      }
      onPointerDown={(e) => onPointerDown(e, ev, 'move')}
    >
      {!editing && (
        <>
          <div
            className="absolute inset-x-0 top-0 z-10 h-1.5 cursor-ns-resize"
            onPointerDown={(e) => onPointerDown(e, ev, 'resize-top')}
          />
          <div
            className="absolute inset-x-0 bottom-0 z-10 h-1.5 cursor-ns-resize"
            onPointerDown={(e) => onPointerDown(e, ev, 'resize-bottom')}
          />
        </>
      )}
      <div className="px-1.5 py-1">
        {editing ? (
          <input
            autoFocus
            value={ev.title}
            placeholder="일정 제목 (Enter 저장 · Esc 취소)"
            className="w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-xs outline-none focus:border-slate-500"
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => setTitleLive(tripId, 'event', ev.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                finishInlineEdit(tripId);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                cancelInlineEdit();
              }
            }}
            onBlur={() => finishInlineEdit(tripId)}
          />
        ) : tier === 'short' ? (
          <div className="truncate font-medium">
            {cat.icon} {ev.title}
          </div>
        ) : (
          <>
            <div className="truncate text-[11px] opacity-70">{formatTimeRange(ev.startMinutes, ev.endMinutes)}</div>
            <div className="truncate font-semibold">
              {cat.icon} {ev.title}
            </div>
            {tier === 'tall' && (
              <>
                {ev.place && <div className="mt-0.5 truncate opacity-75">📍 {ev.place}</div>}
                {ev.checklist.length > 0 && (
                  <div className="mt-0.5 opacity-75">
                    ✓{done}/{ev.checklist.length}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
