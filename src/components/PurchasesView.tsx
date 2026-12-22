"use client";

import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { CalendarDays, List, RotateCcw, ShieldAlert } from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";
import { formatINR } from "@/lib/erp/calculations";
import { LedgerCalendar } from "./LedgerCalendar";

export function PurchasesView({
  snapshot,
  onSnapshotUpdate,
  initialViewMode = "list",
  initialSelectedDate = null,
  onConsumedInitialView,
}: {
  snapshot: DashboardSnapshot;
  onSnapshotUpdate: (s: DashboardSnapshot, msg: string) => void;
  initialViewMode?: "list" | "calendar";
  initialSelectedDate?: string | null;
  onConsumedInitialView?: () => void;
}) {
  const [viewMode, setViewMode] = useState<"list" | "calendar">(initialViewMode);
  const [calendarDate, setCalendarDate] = useState<string | null>(initialSelectedDate);
  const [filter, setFilter] = useState<"ALL" | "CONFIRMED" | "REVERSED">("ALL");
  const [reversingId, setReversingId] = useState<string | null>(null);
  const [confirmReverseId, setConfirmReverseId] = useState<string | null>(null);

  useEffect(() => {
    if (initialViewMode === "calendar" || initialSelectedDate) {
      setViewMode("calendar");
      if (initialSelectedDate) setCalendarDate(initialSelectedDate);
      onConsumedInitialView?.();
    }
  }, [initialViewMode, initialSelectedDate, onConsumedInitialView]);

  const filtered = snapshot.purchases.filter((p) =>
    filter === "ALL" ? true : p.status === filter
  );

  const handleReverse = async (purchaseId: string) => {
    setReversingId(purchaseId);
    try {
      const res = await fetch(`/api/purchases/${purchaseId}/reverse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: snapshot.business.id,
          reason: "Reversed by shopkeeper",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reversal failed");
      onSnapshotUpdate(
        data.snapshot,
        "Purchase reversed — stock & supplier balance updated safely."
      );
      setConfirmReverseId(null);
    } finally {
      setReversingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Purchases & Payments</h1>
          <p className="text-[13px] font-medium text-[var(--ink-muted)]">
            Purchase-side outflow, supplier dues & reversible transaction history
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-[var(--surface-track)] p-1" role="group" aria-label="View mode">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                viewMode === "list"
                  ? "bg-[var(--surface-solid)] shadow-sm text-[var(--ink)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                viewMode === "calendar"
                  ? "bg-[var(--surface-solid)] shadow-sm text-[var(--ink)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Calendar</span>
            </button>
          </div>

          {viewMode === "list" && (
            <div className="inline-flex rounded-full bg-[var(--surface-track)] p-1">
              {(["ALL", "CONFIRMED", "REVERSED"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                    filter === f
                      ? "bg-[var(--surface-solid)] shadow-sm"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  {f === "ALL" ? "All" : f === "CONFIRMED" ? "Confirmed" : "Reversed"}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Purchase-Side Summary Cards (No Sales / Money In per Yash Email 5 Q9) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="hero-obsidian p-4">
          <p className="text-[12px] font-medium opacity-75">Total Purchases</p>
          <p className="mt-1 text-[22px] font-bold tabular-nums">
            {formatINR(snapshot.metrics.totalPurchasesAllTime)}
          </p>
        </div>
        <div className="hero-sky p-4">
          <p className="text-[12px] font-medium opacity-75">Paid to Suppliers</p>
          <p className="mt-1 text-[22px] font-bold tabular-nums">
            {formatINR(snapshot.metrics.totalPaidAllTime)}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[12px] font-medium text-[var(--ink-muted)]">Still Due</p>
          <p className="mt-1 text-[22px] font-bold text-[#c8553d] tabular-nums">
            {formatINR(snapshot.metrics.totalSupplierDue)}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[12px] font-medium text-[var(--ink-muted)]">Upcoming Due</p>
          <p className="mt-1 text-[22px] font-bold tabular-nums">
            {snapshot.metrics.paymentsDueSoonCount}{" "}
            <span className="text-[13px] font-semibold text-[var(--ink-muted)]">
              suppliers
            </span>
          </p>
        </div>
      </div>

      {viewMode === "calendar" ? (
        <LedgerCalendar
          snapshot={snapshot}
          initialSelectedDate={calendarDate}
          onClearInitialDate={() => setCalendarDate(null)}
        />
      ) : (
      /* Purchase History List */
      <div className="space-y-3">
        {filtered.map((p) => {
          const isReversed = p.status === "REVERSED";
          return (
            <motion.div
              key={p.id}
              layout
              className={`glass-card p-5 ${isReversed ? "opacity-70" : ""}`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[17px] font-bold">{p.supplierName}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isReversed
                          ? "bg-[#c8553d]/15 text-[#c8553d]"
                          : "bg-[#2f7a53]/15 text-[#2f7a53]"
                      }`}
                    >
                      {isReversed ? "REVERSED" : "CONFIRMED"}
                    </span>
                    <span className="rounded-full bg-[var(--surface-track)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                      {p.sourceType}
                    </span>
                  </div>

                  {p.rawInputText && (
                    <p className="mt-1 text-[12px] italic text-[var(--ink-muted)]">
                      “{p.rawInputText}”
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {p.items.map((item) => (
                      <span
                        key={item.id}
                        className="rounded-full bg-[var(--surface-track)] px-3 py-1 text-[12px] font-semibold"
                      >
                        {item.quantity} {item.unit} {item.productName} ·{" "}
                        {formatINR(item.lineTotal)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="text-right">
                    <p
                      className={`text-[20px] font-bold tabular-nums ${
                        isReversed ? "line-through" : ""
                      }`}
                    >
                      {formatINR(p.totalAmount)}
                    </p>
                    <p className="text-[12px] font-medium text-[var(--ink-muted)] tabular-nums">
                      Paid {formatINR(p.paidAmount)} · Due {formatINR(p.dueAmount)}
                    </p>
                  </div>

                  {!isReversed && (
                    <>
                      {confirmReverseId === p.id ? (
                        <div className="inline-flex max-w-full flex-nowrap items-center gap-1.5 rounded-full bg-[#c8553d]/12 px-2.5 py-1.5 text-[12px]">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#c8553d]" />
                          <span className="whitespace-nowrap font-semibold text-[#c8553d]">
                            Undo stock &amp; due?
                          </span>
                          <button
                            type="button"
                            disabled={reversingId === p.id}
                            onClick={() => handleReverse(p.id)}
                            className="shrink-0 whitespace-nowrap rounded-full bg-[#c8553d] px-2.5 py-1 font-bold text-white transition active:scale-95 cursor-pointer"
                          >
                            {reversingId === p.id ? "Reversing..." : "Yes, Reverse"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReverseId(null)}
                            className="shrink-0 whitespace-nowrap rounded-full bg-[var(--surface-solid)] px-2.5 py-1 font-semibold transition active:scale-95 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmReverseId(p.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-track)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink-muted)] transition hover:text-[#c8553d] cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reverse Bill</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
      )}
    </div>
  );
}
