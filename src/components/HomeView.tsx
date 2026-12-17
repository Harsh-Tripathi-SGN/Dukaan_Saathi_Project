"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  IndianRupee,
  Mic,
  Package,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { AlertDTO, DashboardSnapshot } from "@/lib/types";
import { formatINR } from "@/lib/erp/calculations";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function HomeView({
  snapshot,
  onOpenSmartEntry,
  onOpenPayment,
  onAlertAction,
  onQuickRestock,
  onQuickPaySupplier,
  onNavigateTab,
}: {
  snapshot: DashboardSnapshot;
  onOpenSmartEntry: (prefillText?: string) => void;
  onOpenPayment: (supplierId?: string) => void;
  onAlertAction: (alertId: string, action: "DONE" | "IGNORED" | "SNOOZED") => void;
  onQuickRestock: (productName: string) => void;
  onQuickPaySupplier: (supplierId: string) => void;
  onNavigateTab: (tab: "stock" | "suppliers" | "purchases") => void;
}) {
  const { business, metrics, alerts } = snapshot;
  const activeAlerts = alerts.filter((a) => a.status === "ACTIVE");

  const todayFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="space-y-5">
      {/* Greeting & Quick Actions Hero Card (Cadra-inspired, Zero-ERP clutter) */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="glass-card p-5 md:p-7"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#c8553d]">
              {todayFormatted}
            </p>
            <h1 className="mt-1 text-[28px] font-bold tracking-tight md:text-[34px]">
              {getGreeting()}, {business.ownerName}.
            </h1>
            <p className="mt-1 text-[14px] font-medium text-[var(--ink-muted)]">
              {activeAlerts.length === 0
                ? "Everything looks smooth today. Tap below to record a bill."
                : `${metrics.lowStockCount} item${metrics.lowStockCount === 1 ? "" : "s"} running low · ${activeAlerts.filter((a) => a.type === "PAYMENT_DUE").length} supplier payment${activeAlerts.filter((a) => a.type === "PAYMENT_DUE").length === 1 ? "" : "s"} due soon.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onOpenSmartEntry()}
              className="inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[var(--hero-obsidian)] px-5 py-3 text-[15px] font-semibold text-[var(--hero-obsidian-ink)] shadow-md transition hover:opacity-90 cursor-pointer"
            >
              <Mic className="h-4 w-4" />
              <span>+ Add Purchase</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onOpenPayment()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-5 py-3 text-[15px] font-semibold transition hover:bg-[var(--surface-track)] cursor-pointer"
            >
              <IndianRupee className="h-4 w-4" />
              <span>Record Supplier Payment</span>
            </motion.button>
          </div>
        </div>

        {/* 1-Tap Voice/Text Prompt Hint */}
        <button
          type="button"
          onClick={() =>
            onOpenSmartEntry("Gupta se 10 packet coffee aaye. Total 2000. 500 de diye. Baaki Monday.")
          }
          className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-track)] px-4 py-3 text-left transition hover:opacity-85 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 text-[13px] font-medium text-[var(--ink-muted)]">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--ink)]" />
            <span>
              Try speaking or typing:{" "}
              <em className="not-italic font-semibold text-[var(--ink)]">
                “Gupta se 10 packet coffee aaye. Total ₹2,000. ₹500 de diye. Baaki Monday.”
              </em>
            </span>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
        </button>
      </motion.section>

      {/* 4 Clean KPI Cards (Cadra Contrast Hierarchy: Obsidian -> Sky -> Frosted Glass) */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => onNavigateTab("purchases")}
          className="hero-obsidian flex flex-col justify-between p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <span className="text-[12px] font-medium opacity-75">Today</span>
          </div>
          <div className="mt-4">
            <p className="text-[13px] font-medium opacity-80">Purchases Today</p>
            <p className="mt-1 text-[26px] font-bold tracking-tight tabular-nums md:text-[30px]">
              {formatINR(metrics.purchasesToday)}
            </p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => onNavigateTab("purchases")}
          className="hero-sky flex flex-col justify-between p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/10">
              <Wallet className="h-4 w-4" />
            </span>
            <span className="text-[12px] font-medium opacity-75">Outflow</span>
          </div>
          <div className="mt-4">
            <p className="text-[13px] font-medium opacity-80">Paid to Suppliers</p>
            <p className="mt-1 text-[26px] font-bold tracking-tight tabular-nums md:text-[30px]">
              {formatINR(metrics.paymentsToday)}
            </p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => onNavigateTab("suppliers")}
          className="glass-card flex flex-col justify-between p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#c8553d]/12 text-[#c8553d]">
              <IndianRupee className="h-4 w-4" />
            </span>
            {metrics.paymentsDueSoonCount > 0 && (
              <span className="rounded-full bg-[#c8553d]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#c8553d]">
                {metrics.paymentsDueSoonCount} due soon
              </span>
            )}
          </div>
          <div className="mt-4">
            <p className="text-[13px] font-medium text-[var(--ink-muted)]">
              Money You Have to Pay
            </p>
            <p className="mt-1 text-[26px] font-bold tracking-tight tabular-nums md:text-[30px]">
              {formatINR(metrics.totalSupplierDue)}
            </p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => onNavigateTab("stock")}
          className="glass-card flex flex-col justify-between p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#a86b1a]/12 text-[#a86b1a]">
              <Package className="h-4 w-4" />
            </span>
            <span className="rounded-full bg-[var(--surface-track)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
              {snapshot.products.length} items
            </span>
          </div>
          <div className="mt-4">
            <p className="text-[13px] font-medium text-[var(--ink-muted)]">Low Stock</p>
            <p className="mt-1 text-[26px] font-bold tracking-tight tabular-nums md:text-[30px]">
              {metrics.lowStockCount}{" "}
              <span className="text-[16px] font-semibold text-[var(--ink-muted)]">
                Products
              </span>
            </p>
          </div>
        </motion.button>
      </section>

      {/* Needs Attention Proactive Feed */}
      <section className="glass-card p-5 md:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#c8553d]/12 text-[#c8553d]">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[18px] font-bold tracking-tight">Needs Attention</h2>
              <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                Actionable reminders—no digging through reports
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--surface-track)] px-3 py-1 text-[12px] font-bold tabular-nums">
            {activeAlerts.length} active
          </span>
        </div>

        {activeAlerts.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-[var(--surface-track)] p-6 text-center">
            <p className="text-[15px] font-semibold">All caught up!</p>
            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
              No low-stock items or urgent supplier payments right now.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {activeAlerts.map((alert) => (
              <AttentionRow
                key={alert.id}
                alert={alert}
                onAction={onAlertAction}
                onRestock={() => {
                  const prod = snapshot.products.find((p) => p.id === alert.entityId);
                  if (prod) onQuickRestock(prod.name);
                }}
                onPay={() => onQuickPaySupplier(alert.entityId)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function AttentionRow({
  alert,
  onAction,
  onRestock,
  onPay,
}: {
  alert: AlertDTO;
  onAction: (id: string, action: "DONE" | "IGNORED" | "SNOOZED") => void;
  onRestock: () => void;
  onPay: () => void;
}) {
  const [confirmDismiss, setConfirmDismiss] = useState(false);
  const dismissBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!confirmDismiss) return;
    const handlePointerDownOutside = (event: PointerEvent) => {
      if (
        dismissBtnRef.current &&
        !dismissBtnRef.current.contains(event.target as Node)
      ) {
        setConfirmDismiss(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDownOutside, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDownOutside, true);
    };
  }, [confirmDismiss]);
  const dotColor =
    alert.severity === "URGENT"
      ? "bg-[#c8553d]"
      : alert.severity === "WARNING"
      ? "bg-[#a86b1a]"
      : "bg-[#2f7a53]";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dotColor}`} />
        <div>
          <p className="text-[15px] font-semibold leading-snug">{alert.message}</p>
          <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
            {alert.type === "LOW_STOCK" ? "Stock alert" : "Supplier payment reminder"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {alert.type === "PAYMENT_DUE" ? (
          <button
            type="button"
            onClick={onPay}
            className="rounded-full bg-[var(--hero-obsidian)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--hero-obsidian-ink)] transition active:scale-95 cursor-pointer"
          >
            Pay Now
          </button>
        ) : (
          <button
            type="button"
            onClick={onRestock}
            className="rounded-full bg-[var(--hero-obsidian)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--hero-obsidian-ink)] transition active:scale-95 cursor-pointer"
          >
            Order Stock
          </button>
        )}

        <button
          type="button"
          onClick={() => onAction(alert.id, "DONE")}
          title="Mark as done"
          className="inline-flex items-center gap-1 rounded-full bg-[#2f7a53]/12 px-3 py-1.5 text-[12px] font-semibold text-[#2f7a53] transition active:scale-95 cursor-pointer"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Done</span>
        </button>

        <button
          type="button"
          onClick={() => onAction(alert.id, "SNOOZED")}
          title="Remind tomorrow"
          className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-track)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink-muted)] transition active:scale-95 cursor-pointer"
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Later</span>
        </button>

        <motion.button
          ref={dismissBtnRef}
          layout
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          type="button"
          onClick={() => {
            if (confirmDismiss) {
              onAction(alert.id, "IGNORED");
            } else {
              setConfirmDismiss(true);
            }
          }}
          title={confirmDismiss ? "Confirm dismiss" : "Ignore"}
          className={`inline-flex h-8 shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full text-[12px] font-semibold transition-colors active:scale-95 cursor-pointer ${
            confirmDismiss
              ? "bg-[#c8553d] px-3 text-white"
              : "w-8 bg-[var(--surface-track)] text-[var(--ink-muted)]"
          }`}
        >
          <X className="h-3.5 w-3.5 shrink-0" />
          <AnimatePresence initial={false}>
            {confirmDismiss && (
              <motion.span
                key="dismiss-label"
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.18 }}
                className="whitespace-nowrap"
              >
                Dismiss
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>
    </motion.div>
  );
}
