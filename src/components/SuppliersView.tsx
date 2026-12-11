"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { ChevronDown, ChevronUp, IndianRupee, MessageCircle, Phone } from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";
import { formatINR } from "@/lib/erp/calculations";

export function SuppliersView({
  snapshot,
  onPaySupplier,
}: {
  snapshot: DashboardSnapshot;
  onPaySupplier: (supplierId: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(
    snapshot.suppliers[0]?.id ?? null
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">
            Suppliers <span className="text-[16px] font-medium text-[var(--ink-muted)]">(Paise Jo Dene Hain)</span>
          </h1>
          <p className="text-[13px] font-medium text-[var(--ink-muted)]">
            Total purchases, payments made, remaining dues & upcoming due dates
          </p>
        </div>

        <div className="hero-obsidian px-5 py-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
            Total Due
          </span>
          <p className="text-[20px] font-bold tabular-nums">
            {formatINR(snapshot.metrics.totalSupplierDue)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {snapshot.suppliers.map((sup) => {
          const isExpanded = expandedId === sup.id;
          const supPurchases = snapshot.purchases.filter((p) => p.supplierId === sup.id);
          const supPayments = snapshot.payments.filter((p) => p.supplierId === sup.id);

          return (
            <motion.div key={sup.id} layout className="glass-card overflow-hidden p-5">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-[18px] font-bold">{sup.name}</h2>
                    {sup.currentDue > 0 ? (
                      <span className="rounded-full bg-[#c8553d]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#c8553d]">
                        Due {formatINR(sup.currentDue)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#2f7a53]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#2f7a53]">
                        Settled
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[var(--ink-muted)]">
                    <span>
                      Total Purchases:{" "}
                      <strong className="text-[var(--ink)] tabular-nums">
                        {formatINR(sup.totalPurchases)}
                      </strong>
                    </span>
                    <span>
                      Total Paid:{" "}
                      <strong className="text-[var(--ink)] tabular-nums">
                        {formatINR(sup.totalPaid)}
                      </strong>
                    </span>
                    {sup.nextDueDate && sup.currentDue > 0 && (
                      <span>
                        Next Due:{" "}
                        <strong className="text-[#c8553d]">
                          {new Date(sup.nextDueDate).toLocaleDateString("en-IN", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                {/* 1-Tap Mobile Shortcuts: Call, WhatsApp, Pay Due */}
                <div className="flex flex-wrap items-center gap-2">
                  {sup.phone && (
                    <a
                      href={`tel:${sup.phone}`}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3.5 text-[13px] font-semibold transition hover:bg-[var(--surface-track)]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>Call</span>
                    </a>
                  )}
                  {sup.whatsapp && (
                    <a
                      href={`https://wa.me/${sup.whatsapp}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#2f7a53]/12 px-3.5 text-[13px] font-semibold text-[#2f7a53]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  {sup.currentDue > 0 && (
                    <button
                      type="button"
                      onClick={() => onPaySupplier(sup.id)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-4 text-[13px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer"
                    >
                      <IndianRupee className="h-3.5 w-3.5" />
                      <span>Pay Due</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : sup.id)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-track)] cursor-pointer"
                    aria-label="Toggle supplier ledger"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Itemized Purchase & Payment Ledger */}
              {isExpanded && (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-4 md:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Purchase Bills ({supPurchases.length})
                    </p>
                    <div className="mt-2 space-y-2">
                      {supPurchases.length === 0 ? (
                        <p className="text-[13px] text-[var(--ink-muted)]">
                          No bills recorded yet.
                        </p>
                      ) : (
                        supPurchases.map((p) => (
                          <div
                            key={p.id}
                            className="rounded-2xl bg-[var(--surface-track)] p-3 text-[13px]"
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span>
                                {p.items.map((i) => `${i.quantity} ${i.unit} ${i.productName}`).join(", ")}
                              </span>
                              <span className="tabular-nums">{formatINR(p.totalAmount)}</span>
                            </div>
                            <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                              <span>
                                Paid: {formatINR(p.paidAmount)} · Due: {formatINR(p.dueAmount)}
                              </span>
                              <span>{p.status}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Payments Made ({supPayments.length})
                    </p>
                    <div className="mt-2 space-y-2">
                      {supPayments.length === 0 ? (
                        <p className="text-[13px] text-[var(--ink-muted)]">
                          No payments recorded yet.
                        </p>
                      ) : (
                        supPayments.map((pay) => (
                          <div
                            key={pay.id}
                            className="flex items-center justify-between rounded-2xl bg-[var(--surface-track)] p-3 text-[13px]"
                          >
                            <div>
                              <p className="font-bold">
                                {pay.paymentType === "REVERSAL_CREDIT"
                                  ? "Bill Reversal Adjustment"
                                  : `${pay.paymentMode} Payment`}
                              </p>
                              <p className="text-[11px] text-[var(--ink-muted)]">
                                {new Date(pay.paidAt).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </p>
                            </div>
                            <span
                              className={`font-bold tabular-nums ${
                                pay.amount < 0 ? "text-[#c8553d]" : "text-[#2f7a53]"
                              }`}
                            >
                              {formatINR(pay.amount)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
