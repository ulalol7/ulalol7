import type { Trip } from '../types';
import { CATEGORIES } from '../lib/categories';
import { dayLabel, formatRange, formatTimeRange, minutesToHHMM, tripDates } from '../lib/dates';
import { layoutAllDay, layoutEvents } from '../lib/layout';
import { formatTotals, sumByCurrency } from '../lib/money';

const DAYS_PER_PAGE = 4;
const LABEL_W = 44;

/** 인쇄 전용 보기: 화면에서는 숨기고, 인쇄할 때 4일씩 페이지를 나눠 출력한다. */
export default function PrintView({ trip }: { trip: Trip }) {
  const dates = tripDates(trip.startDate, trip.endDate);
  const hours = trip.dayEndHour - trip.dayStartHour;
  const hourPx = Math.min(40, Math.floor(560 / hours));
  const pxPerMin = hourPx / 60;
  const dayStartMin = trip.dayStartHour * 60;
  const pages: string[][] = [];
  for (let i = 0; i < dates.length; i += DAYS_PER_PAGE) pages.push(dates.slice(i, i + DAYS_PER_PAGE));
  const total = formatTotals(sumByCurrency([...trip.events, ...trip.allDayEvents]));

  return (
    <div className="hidden print:block">
      {pages.map((pageDates, p) => {
        const { bars } = layoutAllDay(trip.allDayEvents, pageDates);
        return (
          <section key={p} className={p < pages.length - 1 ? 'break-after-page' : ''}>
            <div className="mb-2 flex items-baseline justify-between">
              <div>
                <span className="text-base font-bold">{trip.name}</span>
                <span className="ml-2 text-xs text-slate-600">
                  {trip.destination && `${trip.destination} · `}
                  {formatRange(trip.startDate, trip.endDate)}
                </span>
              </div>
              <div className="text-xs text-slate-600">
                {total && `총 예상 비용 ${total} · `}
                {p + 1}/{pages.length}
              </div>
            </div>
            <div className="flex border border-slate-400 text-[10px]">
              <div className="shrink-0 border-r border-slate-300" style={{ width: LABEL_W }}>
                <div className="h-9 border-b border-slate-400" />
                <div className="relative" style={{ height: hours * hourPx }}>
                  {Array.from({ length: hours }, (_, i) => (
                    <div key={i} className="absolute right-1 text-slate-600" style={{ top: i * hourPx }}>
                      {minutesToHHMM((trip.dayStartHour + i) * 60)}
                    </div>
                  ))}
                </div>
              </div>
              {pageDates.map((d) => {
                const evs = trip.events.filter((e) => e.date === d);
                const layout = layoutEvents(evs);
                const allDay = bars
                  .filter((b) => b.startIdx <= pageDates.indexOf(d) && b.endIdx >= pageDates.indexOf(d))
                  .map((b) => trip.allDayEvents.find((x) => x.id === b.id)!);
                const dayTotal = formatTotals(sumByCurrency(evs));
                return (
                  <div key={d} className="flex-1 border-r border-slate-300 last:border-r-0">
                    <div className="h-9 overflow-hidden border-b border-slate-400 px-1 text-center">
                      <div className="font-semibold">{dayLabel(d, dates.indexOf(d))}</div>
                      <div className="truncate text-slate-600">
                        {allDay.map((a) => `${CATEGORIES[a.category].icon}${a.title}`).join(' ')}
                        {dayTotal && ` ${dayTotal}`}
                      </div>
                    </div>
                    <div
                      className="relative"
                      style={{
                        height: hours * hourPx,
                        backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${hourPx - 1}px, #cbd5e1 ${hourPx - 1}px, #cbd5e1 ${hourPx}px)`,
                      }}
                    >
                      {evs.map((ev) => {
                        const l = layout.get(ev.id) ?? { column: 0, columnCount: 1 };
                        const cat = CATEGORIES[ev.category];
                        return (
                          <div
                            key={ev.id}
                            className="absolute overflow-hidden rounded-sm border-l-2 px-0.5 leading-tight"
                            style={{
                              top: (ev.startMinutes - dayStartMin) * pxPerMin,
                              height: (ev.endMinutes - ev.startMinutes) * pxPerMin - 1,
                              left: `${(l.column / l.columnCount) * 100}%`,
                              width: `${100 / l.columnCount}%`,
                              background: cat.light,
                              borderColor: cat.color,
                            }}
                          >
                            <span className="font-semibold">{ev.title}</span>{' '}
                            <span className="text-slate-600">{formatTimeRange(ev.startMinutes, ev.endMinutes)}</span>
                            {ev.place && <div className="text-slate-600">📍{ev.place}</div>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
