"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  RotateCcw,
  Scale,
  ShoppingBag,
} from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";
import { formatINR } from "@/lib/erp/calculations";
import {
  buildLedgerEvents,
  groupEventsByDate,
  LedgerDayEvent,
  parseDateKey,
  toLocalDateKey,
} from "@/lib/ledger-calendar";

export type CalendarZoom = "week" | "month" | "quarter";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getStartOfWeek(d: Date): Date {
  const res = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = res.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  res.setDate(res.getDate() + diff);
  return res;
}

function addDays(d: Date, days: number): Date {
  const res = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  res.setDate(res.getDate() + days);
  return res;
}

function eventBadgeColor(tone: LedgerDayEvent["tone"]): string {
  switch (tone) {
    case "teal":
      return "bg-[#2f7a53]/14 text-[#1f5c3a] dark:bg-[#2f7a53]/25 dark:text-[#86d9a8]";
    case "sky":
      return "bg-[#2d6cb0]/14 text-[#1c4b7f] dark:bg-[#2d6cb0]/25 dark:text-[#96c4f5]";
    case "coral":
      return "bg-[#c8553d]/14 text-[#9d3822] dark:bg-[#c8553d]/25 dark:text-[#f5a08c]";
    case "amber":
      return "bg-[#a87406]/14 text-[#7c5503] dark:bg-[#e2ad45]/22 dark:text-[#f2ce7e]";
    case "rose":
      return "bg-[#c43f4c]/14 text-[#8f2630] dark:bg-[#ef7b87]/22 dark:text-[#f5a6ae]";
    default:
      return "bg-[var(--sp-well)] text-[var(--ink)]";
  }
}

function eventDotColor(tone: LedgerDayEvent["tone"]): string {
  switch (tone) {
    case "teal":
      return "var(--sp-teal)";
    case "sky":
      return "var(--sp-sky)";
    case "coral":
      return "var(--sp-coral)";
    case "amber":
      return "var(--sp-amber)";
    case "rose":
      return "var(--sp-rose)";
    default:
      return "var(--sp-iris)";
  }
}

function EventIcon({ kind }: { kind: LedgerDayEvent["kind"] }) {
  if (kind === "PAYMENT") return <IndianRupee className="h-3.5 w-3.5" />;
  if (kind === "REVERSAL") return <RotateCcw className="h-3.5 w-3.5" />;
  if (kind === "DUE") return <AlertCircle className="h-3.5 w-3.5" />;
  if (kind === "QUOTE") return <Scale className="h-3.5 w-3.5" />;
  return <ShoppingBag className="h-3.5 w-3.5" />;
}

export function LedgerCalendar({
  snapshot,
  initialSelectedDate,
  onClearInitialDate,
}: {
  snapshot: DashboardSnapshot;
  initialSelectedDate?: string | null;
  onClearInitialDate?: () => void;
}) {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toLocalDateKey(today), [today]);

  const [zoom, setZoom] = useState<CalendarZoom>("month");
  const [anchorDate, setAnchorDate] = useState<Date>(() =>
    initialSelectedDate ? parseDateKey(initialSelectedDate) : today
  );
  const [selectedKey, setSelectedKey] = useState<string>(
    initialSelectedDate || todayKey
  );

  useEffect(() => {
    if (initialSelectedDate) {
      setSelectedKey(initialSelectedDate);
      setAnchorDate(parseDateKey(initialSelectedDate));
      onClearInitialDate?.();
    }
  }, [initialSelectedDate, onClearInitialDate]);

  const events = useMemo(() => buildLedgerEvents(snapshot, today), [snapshot, today]);
  const eventsByDate = useMemo(() => groupEventsByDate(events), [events]);

  const stepRange = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      const next = new Date(prev.getFullYear(), prev.getMonth(), prev.getDate());
      if (zoom === "week") next.setDate(next.getDate() + dir * 7);
      else if (zoom === "month") next.setMonth(next.getMonth() + dir);
      else next.setMonth(next.getMonth() + dir * 3);
      return next;
    });
  };

  const jumpToday = () => {
    setAnchorDate(today);
    setSelectedKey(todayKey);
  };

  const rangeLabel = useMemo(() => {
    if (zoom === "week") {
      const start = getStartOfWeek(anchorDate);
      const end = addDays(start, 6);
      const sameMonth = start.getMonth() === end.getMonth();
      if (sameMonth) {
        return `${start.getDate()} – ${end.getDate()} ${end.toLocaleDateString("en-IN", {
          month: "short",
          year: "numeric",
        })}`;
      }
      return `${start.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      })} – ${end.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}`;
    }
    if (zoom === "month") {
      return anchorDate.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      });
    }
    const qStartMonth = Math.floor(anchorDate.getMonth() / 3) * 3;
    const qStart = new Date(anchorDate.getFullYear(), qStartMonth, 1);
    const qEnd = new Date(anchorDate.getFullYear(), qStartMonth + 2, 1);
    return `${qStart.toLocaleDateString("en-IN", {
      month: "short",
    })} – ${qEnd.toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    })}`;
  }, [zoom, anchorDate]);

  const weekDays = useMemo(() => {
    const start = getStartOfWeek(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [anchorDate]);

  const monthCells = useMemo(() => {
    const first = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const last = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0);
    const startOffset = (first.getDay() + 6) % 7; // Mon=0
    const cells: Array<{ date: Date; inMonth: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ date: addDays(first, -(i + 1)), inMonth: false });
    }
    for (let d = 1; d <= last.getDate(); d++) {
      cells.push({
        date: new Date(anchorDate.getFullYear(), anchorDate.getMonth(), d),
        inMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({
        date: addDays(last, cells.length - startOffset - last.getDate() + 1),
        inMonth: false,
      });
    }
    return cells;
  }, [anchorDate]);

  const quarterMonths = useMemo(() => {
    const qStartMonth = Math.floor(anchorDate.getMonth() / 3) * 3;
    return [0, 1, 2].map((offset) => {
      const first = new Date(anchorDate.getFullYear(), qStartMonth + offset, 1);
      const last = new Date(anchorDate.getFullYear(), qStartMonth + offset + 1, 0);
      const startOffset = (first.getDay() + 6) % 7;
      const days: Array<{ date: Date | null }> = [];
      for (let i = 0; i < startOffset; i++) days.push({ date: null });
      for (let d = 1; d <= last.getDate(); d++) {
        days.push({
          date: new Date(first.getFullYear(), first.getMonth(), d),
        });
      }
      return { first, days };
    });
  }, [anchorDate]);

  const selectedEvents = eventsByDate.get(selectedKey) ?? [];
  const selectedDateObj = parseDateKey(selectedKey);

  const selectedTotals = useMemo(() => {
    let purchases = 0;
    let payments = 0;
    let dues = 0;
    for (const ev of selectedEvents) {
      if (ev.kind === "PURCHASE") purchases += ev.amount;
      if (ev.kind === "PAYMENT") payments += ev.amount;
      if (ev.kind === "DUE") dues += ev.amount;
    }
    return { purchases, payments, dues };
  }, [selectedEvents]);

  return (
    <div className="space-y-4">
      {/* Scheduling Control Bar: Range Stepper + Week | Month | Quarter ONLY */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="sch-range">
          <button
            type="button"
            onClick={() => stepRange(-1)}
            aria-label="Previous period"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--sp-line-2)] bg-[var(--surface-solid)] hover:bg-[var(--sp-well)] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <b>{rangeLabel}</b>
          <button
            type="button"
            onClick={() => stepRange(1)}
            aria-label="Next period"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--sp-line-2)] bg-[var(--surface-solid)] hover:bg-[var(--sp-well)] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={jumpToday}
            className="ml-1 rounded-full border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3.5 py-1.5 text-[12px] font-bold hover:bg-[var(--sp-well)] cursor-pointer"
          >
            Today
          </button>
        </div>

        <div className="sch-seg" role="group" aria-label="Calendar range">
          {(
            [
              { id: "week", label: "Week" },
              { id: "month", label: "Month" },
              { id: "quarter", label: "Quarter" },
            ] as const
          ).map((opt) => {
            const active = zoom === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setZoom(opt.id)}
                className="sch-seg__btn"
              >
                {active && (
                  <motion.span
                    layoutId="ledgerCalZoom"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--sp-raised)] shadow-sm"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid + Selected Day Inspector */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px] xl:items-start">
        <div className="sp-card overflow-hidden !p-3 sm:!p-4">
          {/* Legend */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-[var(--sp-sky)]" />
                Purchases
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-[var(--sp-teal)]" />
                Payments
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-[var(--sp-amber)]" />
                Upcoming Dues
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-[var(--sp-coral)]" />
                Due Today / Overdue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-[var(--sp-rose)]" />
                Reversals
              </span>
            </div>
            <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
              Tap any day to inspect entries
            </span>
          </div>

          {/* WEEK VIEW */}
          {zoom === "week" && (
            <div className="grid gap-2 sm:grid-cols-7">
              {weekDays.map((date) => {
                const key = toLocalDateKey(date);
                const list = eventsByDate.get(key) ?? [];
                const isToday = key === todayKey;
                const isSelected = key === selectedKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedKey(key)}
                    className={`flex min-h-[180px] flex-col rounded-2xl border p-2.5 text-left transition cursor-pointer ${
                      isSelected
                        ? "border-[var(--ink)] bg-[var(--surface-solid)] shadow-sm"
                        : isToday
                        ? "border-[#c8553d]/55 bg-[#c8553d]/[0.05]"
                        : "border-[var(--sp-line)] bg-[var(--sp-surface-2)] hover:border-[var(--sp-line-2)]"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-[var(--sp-line)] pb-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        {date.toLocaleDateString("en-IN", { weekday: "short" })}
                      </span>
                      <span
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12px] font-bold tabular-nums ${
                          isToday
                            ? "bg-[#c8553d] text-white"
                            : "text-[var(--ink)]"
                        }`}
                      >
                        {date.getDate()}
                      </span>
                    </div>

                    <div className="mt-2 flex-1 space-y-1.5">
                      {list.length === 0 ? (
                        <p className="pt-2 text-[11px] text-[var(--ink-muted)]/60">
                          No entries
                        </p>
                      ) : (
                        list.slice(0, 4).map((ev) => (
                          <div
                            key={ev.id}
                            className={`rounded-xl px-2 py-1.5 text-[11px] font-semibold leading-tight ${eventBadgeColor(
                              ev.tone
                            )}`}
                          >
                            <p className="truncate">{ev.title}</p>
                            {ev.amount > 0 && (
                              <p className="mt-0.5 font-bold tabular-nums opacity-90">
                                {formatINR(ev.amount)}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                      {list.length > 4 && (
                        <p className="text-[10px] font-bold text-[var(--ink-muted)]">
                          +{list.length - 4} more
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* MONTH VIEW */}
          {zoom === "month" && (
            <div>
              <div className="mb-1.5 grid grid-cols-7 gap-1.5 px-1">
                {WEEKDAYS.map((wd) => (
                  <div
                    key={wd}
                    className="text-center text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                  >
                    {wd}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map(({ date, inMonth }) => {
                  const key = toLocalDateKey(date);
                  const list = eventsByDate.get(key) ?? [];
                  const isToday = key === todayKey;
                  const isSelected = key === selectedKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedKey(key)}
                      className={`flex min-h-[78px] sm:min-h-[96px] flex-col rounded-2xl border p-1.5 sm:p-2 text-left transition cursor-pointer ${
                        isSelected
                          ? "border-[var(--ink)] bg-[var(--surface-solid)] shadow-sm"
                          : isToday
                          ? "border-[#c8553d]/55 bg-[#c8553d]/[0.06]"
                          : "border-[var(--sp-line)] bg-[var(--sp-surface-2)] hover:border-[var(--sp-line-2)]"
                      } ${!inMonth ? "opacity-45" : ""}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                            isToday ? "bg-[#c8553d] text-white" : "text-[var(--ink)]"
                          }`}
                        >
                          {date.getDate()}
                        </span>
                        {list.length > 0 && (
                          <span className="hidden sm:inline text-[10px] font-bold text-[var(--ink-muted)] tabular-nums">
                            {list.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 hidden sm:flex flex-col gap-1">
                        {list.slice(0, 2).map((ev) => (
                          <span
                            key={ev.id}
                            className={`truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold ${eventBadgeColor(
                              ev.tone
                            )}`}
                          >
                            {ev.amount > 0 ? formatINR(ev.amount) : ev.title}
                          </span>
                        ))}
                        {list.length > 2 && (
                          <span className="px-1 text-[10px] font-bold text-[var(--ink-muted)]">
                            +{list.length - 2} more
                          </span>
                        )}
                      </div>

                      {/* Compact dots on mobile */}
                      <div className="mt-auto flex flex-wrap gap-1 sm:hidden">
                        {list.slice(0, 4).map((ev) => (
                          <i
                            key={ev.id}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: eventDotColor(ev.tone) }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* QUARTER VIEW */}
          {zoom === "quarter" && (
            <div className="grid gap-4 md:grid-cols-3">
              {quarterMonths.map(({ first, days }) => (
                <div
                  key={first.toISOString()}
                  className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-[14px] font-bold">
                      {first.toLocaleDateString("en-IN", {
                        month: "long",
                        year: "numeric",
                      })}
                    </h3>
                  </div>

                  <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[var(--ink-muted)]">
                    {["M", "T", "W", "T", "F", "S", "S"].map((l, idx) => (
                      <span key={idx}>{l}</span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {days.map((cell, idx) => {
                      if (!cell.date) return <span key={`empty_${idx}`} />;
                      const key = toLocalDateKey(cell.date);
                      const list = eventsByDate.get(key) ?? [];
                      const isToday = key === todayKey;
                      const isSelected = key === selectedKey;
                      const hasDue = list.some((e) => e.kind === "DUE");
                      const hasPay = list.some((e) => e.kind === "PAYMENT");
                      const hasPur = list.some((e) => e.kind === "PURCHASE");
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setSelectedKey(key);
                          }}
                          className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-[11px] font-bold tabular-nums transition cursor-pointer ${
                            isSelected
                              ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                              : isToday
                              ? "bg-[#c8553d]/15 text-[#c8553d] ring-1 ring-[#c8553d]/45"
                              : list.length > 0
                              ? "bg-[var(--surface-solid)] text-[var(--ink)] hover:ring-1 hover:ring-[var(--sp-line-2)]"
                              : "text-[var(--ink-muted)] hover:bg-[var(--sp-well)]"
                          }`}
                        >
                          <span>{cell.date.getDate()}</span>
                          {list.length > 0 && (
                            <span className="mt-0.5 flex gap-0.5">
                              {hasPur && (
                                <i className="h-1 w-1 rounded-full bg-[var(--sp-sky)]" />
                              )}
                              {hasPay && (
                                <i className="h-1 w-1 rounded-full bg-[var(--sp-teal)]" />
                              )}
                              {hasDue && (
                                <i className="h-1 w-1 rounded-full bg-[var(--sp-coral)]" />
                              )}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Selected Day Ledger Inspector */}
        <aside className="sp-card space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#c8553d]">
                {selectedKey === todayKey ? "Today" : "Selected Day"}
              </p>
              <h3 className="mt-0.5 text-[18px] font-bold">
                {selectedDateObj.toLocaleDateString("en-IN", {
                  weekday: "short",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </h3>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--sp-well)]">
              <CalendarIcon className="h-4 w-4" />
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-2.5">
              <span className="block text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                Billed
              </span>
              <b className="text-[13px] tabular-nums">{formatINR(selectedTotals.purchases)}</b>
            </div>
            <div className="rounded-xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-2.5">
              <span className="block text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                Paid
              </span>
              <b className="text-[13px] text-[#2f7a53] tabular-nums">
                {formatINR(selectedTotals.payments)}
              </b>
            </div>
            <div className="rounded-xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-2.5">
              <span className="block text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                Due
              </span>
              <b className="text-[13px] text-[#c8553d] tabular-nums">
                {formatINR(selectedTotals.dues)}
              </b>
            </div>
          </div>

          <div className="space-y-2">
            {selectedEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--sp-line-2)] px-4 py-6 text-center text-[13px] text-[var(--ink-muted)]">
                No ledger activity recorded for this day.
              </div>
            ) : (
              selectedEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-2.5 rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3"
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${eventBadgeColor(
                      ev.tone
                    )}`}
                  >
                    <EventIcon kind={ev.kind} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-[13px] font-bold">{ev.title}</p>
                      {ev.amount > 0 && (
                        <b className="shrink-0 text-[13px] tabular-nums">
                          {formatINR(ev.amount)}
                        </b>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                      {ev.subtitle}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
