"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { BarChart3, BookOpen, Scale, Users } from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";
import { SupplierContactsTab } from "./suppliers/SupplierContactsTab";
import { SupplierAnalyticsTab } from "./suppliers/SupplierAnalyticsTab";
import { SupplierQuotesTab } from "./suppliers/SupplierQuotesTab";
import { SupplierLedgerTab } from "./suppliers/SupplierLedgerTab";
import { formatINR } from "./suppliers/supplier-utils";

type SuppliersSubTab = "contacts" | "analytics" | "quotes" | "ledger";

export function SuppliersView({
  snapshot,
  onPaySupplier,
  onSnapshotUpdate,
  onToast,
  onOpenNewSupplier,
  onQuickPurchase,
}: {
  snapshot: DashboardSnapshot;
  onPaySupplier: (supplierId: string) => void;
  onSnapshotUpdate: (s: DashboardSnapshot) => void;
  onToast: (msg: string) => void;
  onOpenNewSupplier: () => void;
  onQuickPurchase: (prefillText: string) => void;
}) {
  const [subTab, setSubTab] = useState<SuppliersSubTab>("contacts");
  const [focusedSupplierId, setFocusedSupplierId] = useState<string | null>(null);
  const [prefillQuoteProductId, setPrefillQuoteProductId] = useState<string | null>(null);

  const openRfqsCount = (snapshot.quoteRequests || []).filter(
    (q) => q.status === "OPEN"
  ).length;
  const dueSuppliersCount = snapshot.suppliers.filter((s) => s.currentDue > 0).length;

  const subTabs: Array<{
    id: SuppliersSubTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
  }> = [
    {
      id: "contacts",
      label: "Contacts",
      icon: <Users className="h-3.5 w-3.5" />,
      badge: snapshot.suppliers.length,
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: <BarChart3 className="h-3.5 w-3.5" />,
    },
    {
      id: "quotes",
      label: "Quotes & Bids",
      icon: <Scale className="h-3.5 w-3.5" />,
      badge: openRfqsCount > 0 ? openRfqsCount : undefined,
    },
    {
      id: "ledger",
      label: "Ledger",
      icon: <BookOpen className="h-3.5 w-3.5" />,
      badge: dueSuppliersCount > 0 ? dueSuppliersCount : undefined,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Page Title & Cadra 4-way Sub-Pill Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            Supplier Management & Procurement
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <h1 className="text-[28px] font-bold tracking-tight">Suppliers</h1>
            <span className="text-[13px] font-semibold text-[var(--ink-muted)]">
              {snapshot.suppliers.length} suppliers · Total due{" "}
              <strong
                className={
                  snapshot.metrics.totalSupplierDue > 0
                    ? "text-[#c8553d]"
                    : "text-[#2f7a53]"
                }
              >
                {formatINR(snapshot.metrics.totalSupplierDue)}
              </strong>
            </span>
          </div>
        </div>

        <nav
          aria-label="Suppliers sections"
          className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] p-1 backdrop-blur-md shadow-sm"
        >
          {subTabs.map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-bold transition-colors cursor-pointer ${
                  active ? "text-[var(--pill-ink)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="suppliersSubTab"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--pill-bg)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                        active
                          ? "bg-white/20 text-current"
                          : "bg-[var(--sp-well)] text-[var(--ink)]"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Sub-View */}
      {subTab === "contacts" && (
        <SupplierContactsTab
          snapshot={snapshot}
          onSnapshotUpdate={onSnapshotUpdate}
          onToast={onToast}
          onOpenNewSupplier={onOpenNewSupplier}
          onPaySupplier={onPaySupplier}
          onQuickPurchase={onQuickPurchase}
          onOpenAnalyticsFor={(supId) => {
            setFocusedSupplierId(supId);
            setSubTab("analytics");
          }}
          onOpenLedgerFor={(supId) => {
            setFocusedSupplierId(supId);
            setSubTab("ledger");
          }}
        />
      )}

      {subTab === "analytics" && (
        <SupplierAnalyticsTab
          snapshot={snapshot}
          focusedSupplierId={focusedSupplierId}
          onClearFocus={() => setFocusedSupplierId(null)}
          onSnapshotUpdate={onSnapshotUpdate}
          onToast={onToast}
          onPaySupplier={onPaySupplier}
          onQuickPurchase={onQuickPurchase}
          onRequestQuoteFor={(productId) => {
            setPrefillQuoteProductId(productId ?? null);
            setSubTab("quotes");
          }}
        />
      )}

      {subTab === "quotes" && (
        <SupplierQuotesTab
          snapshot={snapshot}
          prefillProductId={prefillQuoteProductId}
          onClearPrefill={() => setPrefillQuoteProductId(null)}
          onSnapshotUpdate={onSnapshotUpdate}
          onToast={onToast}
          onCreatePurchaseFromQuote={onQuickPurchase}
        />
      )}

      {subTab === "ledger" && (
        <SupplierLedgerTab
          snapshot={snapshot}
          focusedSupplierId={focusedSupplierId}
          onClearFocus={() => setFocusedSupplierId(null)}
          onPaySupplier={onPaySupplier}
          onQuickPurchase={onQuickPurchase}
        />
      )}
    </div>
  );
}
