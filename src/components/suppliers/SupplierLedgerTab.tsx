"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  IndianRupee,
  MessageCircle,
  Phone,
  Plus,
  Search,
} from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";
import {
  formatINR,
  getTelHref,
  getWhatsAppHref,
} from "./supplier-utils";

export function SupplierLedgerTab({
  snapshot,
  focusedSupplierId,
  onClearFocus,
  onPaySupplier,
  onQuickPurchase,
}: {
  snapshot: DashboardSnapshot;
  focusedSupplierId?: string | null;
  onClearFocus?: () => void;
  onPaySupplier: (supplierId: string) => void;
  onQuickPurchase: (prefillText: string) => void;
}) {
  const [filterMode, setFilterMode] = useState<"ALL" | "DUE" | "SETTLED">("ALL");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(
    snapshot.suppliers[0]?.id ?? null
  );

  useEffect(() => {
    if (focusedSupplierId) {
      setExpandedId(focusedSupplierId);
      setFilterMode("ALL");
      onClearFocus?.();
    }
  }, [focusedSupplierId, onClearFocus]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.suppliers
      .filter((s) => {
        if (filterMode === "DUE" && s.currentDue <= 0) return false;
        if (filterMode === "SETTLED" && s.currentDue > 0) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          (s.phone || "").toLowerCase().includes(q) ||
          (s.city || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.currentDue - a.currentDue || a.name.localeCompare(b.name));
  }, [snapshot.suppliers, filterMode, search]);

  const withDueCount = snapshot.suppliers.filter((s) => s.currentDue > 0).length;

  return (
    <div className="space-y-4">
      {/* Ledger Summary Banner */}
      <div className="glass-card rounded-[28px] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#c8553d]">
              Supplier Ledger
            </p>
            <h2 className="mt-1 text-[28px] font-bold tracking-tight">
              Total Payable: {formatINR(snapshot.metrics.totalSupplierDue)}
            </h2>
            <p className="text-[13px] text-[var(--ink-muted)]">
              Track credit balances, partial payments, and chronological purchase bills across all suppliers.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-right">
            <div className="rounded-2xl bg-[var(--surface-track)] px-4 py-2.5">
              <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Total Purchases</p>
              <p className="text-[16px] font-bold">
                {formatINR(snapshot.metrics.totalPurchasesAllTime)}
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--surface-track)] px-4 py-2.5">
              <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Paid to Date</p>
              <p className="text-[16px] font-bold text-[#2f7a53]">
                {formatINR(snapshot.metrics.totalPaidAllTime)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-2xl bg-[var(--sp-well)] p-1">
          {(
            [
              { id: "ALL", label: `All (${snapshot.suppliers.length})` },
              { id: "DUE", label: `With Due (${withDueCount})` },
              { id: "SETTLED", label: `Settled (${snapshot.suppliers.length - withDueCount})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilterMode(opt.id)}
              className={`rounded-xl px-3.5 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                filterMode === opt.id
                  ? "bg-[var(--sp-raised)] text-[var(--ink)] shadow-sm"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-[280px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter ledger by supplier..."
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass)] py-2 pl-10 pr-4 text-[13px] font-medium outline-none backdrop-blur-md focus:border-[var(--ink)]"
          />
        </div>
      </div>

      {/* Expandable Supplier Account Cards */}
      <div className="space-y-3">
        {filteredSuppliers.map((sup) => {
          const isExpanded = expandedId === sup.id;
          const supBills = snapshot.purchases.filter((p) => p.supplierId === sup.id);
          const supPayments = snapshot.payments.filter((p) => p.supplierId === sup.id);

          const ledgerEvents = [
            ...supBills.map((b) => ({
              id: b.id,
              kind: "BILL" as const,
              date: b.purchasedAt,
              title: b.items.map((it) => `${it.quantity} ${it.productName}`).join(", "),
              subtitle: `Total ₹${b.totalAmount} · Paid at receipt ₹${b.paidAmount} · ${b.status}`,
              delta: b.totalAmount - b.paidAmount,
              status: b.status,
            })),
            ...supPayments.map((pay) => ({
              id: pay.id,
              kind: "PAYMENT" as const,
              date: pay.paidAt,
              title:
                pay.paymentType === "REVERSAL_CREDIT"
                  ? "Bill Reversal Credit"
                  : `Payment via ${pay.paymentMode}`,
              subtitle: pay.note || pay.paymentType,
              delta: -pay.amount,
              status: "POSTED",
            })),
          ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

          const telHref = getTelHref(sup);
          const waHref = getWhatsAppHref(sup);

          return (
            <div key={sup.id} className="glass-card overflow-hidden rounded-[24px]">
              <div
                onClick={() => setExpandedId(isExpanded ? null : sup.id)}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-3 p-5 hover:bg-[var(--surface-track)]/45"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[16px] font-bold">{sup.name}</h3>
                    {sup.currentDue > 0 && sup.nextDueDate && (
                      <span className="rounded-full bg-[#c8553d]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#c8553d]">
                        Due by{" "}
                        {new Date(sup.nextDueDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
                    Total Billed {formatINR(sup.totalPurchases)} · Paid {formatINR(sup.totalPaid)}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="text-right">
                    <p
                      className={`text-[18px] font-bold ${
                        sup.currentDue > 0 ? "text-[#c8553d]" : "text-[#2f7a53]"
                      }`}
                    >
                      {sup.currentDue > 0 ? formatINR(sup.currentDue) : "Settled"}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {sup.currentDue > 0 ? "Outstanding" : "No balance"}
                    </p>
                  </div>

                  {sup.currentDue > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPaySupplier(sup.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--hero-obsidian)] px-3.5 py-2 text-[12px] font-semibold text-[var(--hero-obsidian-ink)] cursor-pointer"
                    >
                      <IndianRupee className="h-3.5 w-3.5" />
                      <span>Pay</span>
                    </button>
                  )}

                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5 text-[var(--ink-muted)]" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-[var(--ink-muted)]" />
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-track)]/40 px-5 py-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {telHref && (
                        <a
                          href={telHref}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-solid)] px-3 py-1.5 text-[12px] font-semibold border border-[var(--border-subtle)]"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          <span>Call</span>
                        </a>
                      )}
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#e3f2e8] px-3 py-1.5 text-[12px] font-semibold text-[#1f5c3a] dark:bg-[#1f3b2c] dark:text-[#86d9a8]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onQuickPurchase(`${sup.name} se `)}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-solid)] px-3 py-1.5 text-[12px] font-semibold border border-[var(--border-subtle)] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Log Bill</span>
                      </button>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                      {ledgerEvents.length} entries
                    </span>
                  </div>

                  {ledgerEvents.length === 0 ? (
                    <p className="py-3 text-[12px] text-[var(--ink-muted)]">
                      No bills or payments recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {ledgerEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className={`flex items-center justify-between gap-2 rounded-2xl bg-[var(--surface-solid)] px-4 py-2.5 text-[12px] border border-[var(--border-subtle)] ${
                            ev.status === "REVERSED" ? "opacity-55 line-through" : ""
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{ev.title}</p>
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              {new Date(ev.date).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                              })}{" "}
                              · {ev.subtitle}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 font-bold ${
                              ev.delta > 0 ? "text-[#c8553d]" : "text-[#2f7a53]"
                            }`}
                          >
                            {ev.delta > 0
                              ? `+${formatINR(ev.delta)} due`
                              : ev.delta < 0
                              ? `-${formatINR(Math.abs(ev.delta))}`
                              : "Paid in full"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
