"use client";

import { useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import {
  dateLabel,
  daysInMonth,
  firstWeekday,
  monthLabel,
  readingForDate,
  WEEKDAY_NAMES
} from "@/lib/biblePlan";
import { cn } from "@/lib/cn";

function parseIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

function weekdayOf(year: number, month: number, day: number) {
  return WEEKDAY_NAMES[new Date(Date.UTC(year, month, day)).getUTCDay()];
}

/**
 * The year calendar for the reading plan.
 *
 * The date comes from the server as the church's own day, so the client never
 * reads the clock: a device in another time zone, or one whose date is wrong,
 * would otherwise highlight a different day than the church is reading.
 */
export function BiblePlanCalendar({ today }: { today: string }) {
  const parsed = parseIsoDate(today);
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? 0);
  const [selectedDay, setSelectedDay] = useState(parsed?.day ?? 1);

  if (!parsed) {
    return (
      <div className="surface-panel rounded-[1.6rem] p-5 md:p-6">
        <p className="font-sans-ui text-sm text-stone">The calendar is unavailable just now.</p>
      </div>
    );
  }

  const { year, month: todayMonth, day: todayDay } = parsed;
  const totalDays = daysInMonth(year, viewMonth);
  const leading = firstWeekday(year, viewMonth);
  const cells: Array<number | null> = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: totalDays }, (_, index) => index + 1)
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, index) =>
    cells.slice(index * 7, index * 7 + 7)
  );

  const selectedReading = readingForDate(year, viewMonth, selectedDay);
  const selectedIsToday = viewMonth === todayMonth && selectedDay === todayDay;

  function goToMonth(next: number) {
    setViewMonth(next);
    // Keep the panel in step with the grid: the same date if it is this month,
    // otherwise the first of the month being shown.
    setSelectedDay(next === todayMonth ? todayDay : 1);
  }

  function goToToday() {
    setViewMonth(todayMonth);
    setSelectedDay(todayDay);
  }

  return (
    <div className="surface-panel rounded-[1.6rem] p-5 md:p-7">
      <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Bible plan</p>
      <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">A year through the Bible.</h2>
      <p className="font-sans-ui mt-3 max-w-2xl leading-7 text-stone">
        One reading a day, in the order the story unfolds. Tap any day to see what to read.
      </p>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div>
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => goToMonth(Math.max(0, viewMonth - 1))}
              disabled={viewMonth === 0}
              aria-label="Previous month"
              className="focus-ring grid h-11 w-11 flex-none place-items-center rounded-full border border-moss/15 bg-white/80 text-ink transition-colors duration-200 hover:border-brass/45 hover:bg-white disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <p aria-live="polite" className="whitespace-nowrap font-sans-ui text-[0.8rem] font-bold tracking-[0.02em] text-ink">
                {monthLabel(year, viewMonth)}
              </p>
              <button
                type="button"
                onClick={goToToday}
                className="focus-ring min-h-9 flex-none rounded-full px-2 font-sans-ui text-[0.65rem] font-bold uppercase tracking-[0.1em] text-cedar transition-colors duration-200 hover:bg-cloud"
              >
                Today
              </button>
            </div>
            <button
              type="button"
              onClick={() => goToMonth(Math.min(11, viewMonth + 1))}
              disabled={viewMonth === 11}
              aria-label="Next month"
              className="focus-ring grid h-11 w-11 place-items-center rounded-full border border-moss/15 bg-white/80 text-ink transition-colors duration-200 hover:border-brass/45 hover:bg-white disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>

          <table className="mt-4 w-full table-fixed border-separate border-spacing-1">
            <caption className="sr-only">
              Reading plan calendar for {year}. Choose a day to see its reading.
            </caption>
            <thead>
              <tr>
                {WEEKDAY_NAMES.map((name) => (
                  <th
                    key={name}
                    scope="col"
                    className="font-sans-ui pb-1 text-center text-[0.6rem] font-bold uppercase tracking-[0.1em] text-stone"
                  >
                    <span aria-hidden="true">{name.slice(0, 3)}</span>
                    <span className="sr-only">{name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((day, cellIndex) => {
                    if (day === null) return <td key={`blank-${cellIndex}`} className="p-0" />;
                    const reading = readingForDate(year, viewMonth, day);
                    const isToday = viewMonth === todayMonth && day === todayDay;
                    const isSelected = day === selectedDay;
                    return (
                      <td key={day} className="p-0">
                        <button
                          type="button"
                          onClick={() => setSelectedDay(day)}
                          aria-current={isToday ? "date" : undefined}
                          aria-pressed={isSelected}
                          aria-label={`${dateLabel(year, viewMonth, day)}${
                            reading
                              ? `, Day ${reading.day}: ${reading.reference}`
                              : ", catch-up day, no new reading"
                          }`}
                          className={cn(
                            "focus-ring relative flex h-11 w-full items-center justify-center rounded-xl border font-sans-ui text-sm font-semibold transition-colors duration-200",
                            isSelected
                              ? "border-moss bg-moss text-white"
                              : "border-transparent bg-cloud/35 text-ink hover:bg-cloud/70",
                            !isSelected && isToday && "border-brass/60"
                          )}
                        >
                          {day}
                          {isToday && (
                            <span
                              aria-hidden="true"
                              className={cn(
                                "absolute bottom-1.5 h-1 w-1 rounded-full",
                                isSelected ? "bg-white" : "bg-brass"
                              )}
                            />
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div aria-live="polite" className="rounded-2xl bg-ivory/80 p-5">
        <p className="font-sans-ui text-xs font-bold uppercase tracking-[0.14em] text-stone">
          {weekdayOf(year, viewMonth, selectedDay)}, {dateLabel(year, viewMonth, selectedDay)}
          {selectedIsToday ? " · Today" : ""}
        </p>
        {selectedReading ? (
          <>
            <p className="mt-2 font-sans-ui text-xs font-bold uppercase tracking-[0.14em] text-cedar">
              Day {selectedReading.day} of 365
            </p>
            <p className="mt-2 flex items-start gap-2 font-serif text-2xl leading-tight text-ink">
              <BookOpen className="mt-1 flex-none text-brass" size={20} aria-hidden="true" />
              {selectedReading.reference}
            </p>
            <a
              href={`https://www.biblegateway.com/passage/?search=${encodeURIComponent(
                selectedReading.reference
              )}&version=NIV`}
              target="_blank"
              rel="noreferrer"
              className="focus-ring mt-3 inline-flex min-h-11 items-center font-sans-ui text-sm font-bold text-cedar underline decoration-brass/60 underline-offset-4 transition-colors duration-200 hover:text-ink"
            >
              Read this passage
            </a>
          </>
        ) : (
          <>
            <p className="mt-2 font-sans-ui text-xs font-bold uppercase tracking-[0.14em] text-cedar">
              Catch-up day
            </p>
            <p className="mt-2 font-serif text-lg leading-8 text-ink/85">
              No new chapters today. Use it to revisit a reading you missed.
            </p>
          </>
        )}
        </div>
      </div>
    </div>
  );
}
