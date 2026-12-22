"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Award,
  Clock,
  FileText,
  Mail,
  MessageCircle,
  Package,
  Phone,
  Pin,
  Plus,
  Search,
  Star,
  TrendingUp,
  X,
} from "lucide-react";
import { DashboardSnapshot, SupplierDTO } from "@/lib/types";
import {
  computeSuppliedProducts,
  computeVendorSpendSeries,
  formatINR,
  formatPaymentTerms,
  getInitials,
  getKindLabel,
  getKindToneClass,
  getTelHref,
  getWhatsAppHref,
  patchSupplierApi,
} from "./supplier-utils";

type SortKey = "spend" | "rating" | "lead" | "name";

export function SupplierAnalyticsTab({
  snapshot,
  focusedSupplierId,
  onClearFocus,
  onSnapshotUpdate,
  onToast,
  onPaySupplier,
  onQuickPurchase,
  onRequestQuoteFor,
}: {
  snapshot: DashboardSnapshot;
  focusedSupplierId?: string | null;
  onClearFocus?: () => void;
  onSnapshotUpdate: (s: DashboardSnapshot) => void;
  onToast: (msg: string) => void;
  onPaySupplier: (supplierId: string) => void;
  onQuickPurchase: (prefillText: string) => void;
  onRequestQuoteFor: (productId?: string | null) => void;
}) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("spend");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (focusedSupplierId) {
      setSelectedId(focusedSupplierId);
      onClearFocus?.();
    }
  }, [focusedSupplierId, onClearFocus]);

  const totalSpend = useMemo(
    () =>
      snapshot.suppliers.reduce(
        (sum, s) => sum + Math.max(0, s.totalPurchases),
        0
      ),
    [snapshot.suppliers]
  );

  const rankedBySpend = useMemo(
    () =>
      [...snapshot.suppliers]
        .sort((a, b) => b.totalPurchases - a.totalPurchases || a.name.localeCompare(b.name)),
    [snapshot.suppliers]
  );

  const maxSpend = rankedBySpend[0]?.totalPurchases || 1;

  const avgOnTimePct = useMemo(() => {
    if (snapshot.suppliers.length === 0) return 95;
    const sum = snapshot.suppliers.reduce(
      (acc, s) => acc + (s.onTimeRate ?? 0.95) * 100,
      0
    );
    return Math.round(sum / snapshot.suppliers.length);
  }, [snapshot.suppliers]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = snapshot.suppliers.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.city || "").toLowerCase().includes(q) ||
        (s.category || "").toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (a.starred !== b.starred) return a.starred ? -1 : 1;
      if (sortBy === "spend") return b.totalPurchases - a.totalPurchases;
      if (sortBy === "rating") return b.rating - a.rating || b.totalPurchases - a.totalPurchases;
      if (sortBy === "lead") return a.leadTimeDays - b.leadTimeDays;
      return a.name.localeCompare(b.name);
    });
  }, [snapshot.suppliers, search, sortBy]);

  const selectedSupplier = useMemo(
    () => snapshot.suppliers.find((s) => s.id === selectedId) ?? null,
    [snapshot.suppliers, selectedId]
  );

  const handleTogglePin = async (
    e: React.MouseEvent,
    sup: SupplierDTO
  ) => {
    e.stopPropagation();
    try {
      const data = await patchSupplierApi(snapshot.business.id, sup.id, {
        starred: !sup.starred,
      });
      onSnapshotUpdate(data.snapshot);
      onToast(!sup.starred ? `Pinned ${sup.name}` : `Unpinned ${sup.name}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not update pin.");
    }
  };

  // Gauge needle math: -90deg (0%) -> +90deg (100%)
  const needleAngle = -90 + (Math.min(100, Math.max(0, avgOnTimePct)) / 100) * 180;

  return (
    <div className="pu-sub space-y-4">
      {/* Top Row: Spend Ranking + On-Time Gauge Dial */}
      <div className="pu-vtop">
        <section className="sp-card">
          <div className="sp-card__head">
            <div className="sp-card__title">
              <span className="sp-card__ico">
                <TrendingUp className="h-4 w-4" />
              </span>
              <span>Spend by supplier</span>
            </div>
            <span className="text-[12px] font-bold text-[var(--ink-muted)]">
              Total {formatINR(totalSpend)}
            </span>
          </div>

          <div className="pu-rank__list">
            {rankedBySpend.slice(0, 6).map((sup, idx) => {
              const pct = totalSpend > 0 ? Math.round((sup.totalPurchases / totalSpend) * 100) : 0;
              const barPct = maxSpend > 0 ? Math.max(4, Math.round((sup.totalPurchases / maxSpend) * 100)) : 4;
              return (
                <button
                  key={sup.id}
                  type="button"
                  onClick={() => setSelectedId(sup.id)}
                  className="pu-rank__row cursor-pointer"
                >
                  <span className="pu-rank__n">{idx + 1}</span>
                  <span className="pu-rank__name">{sup.name}</span>
                  <span className="pu-rank__bar">
                    <i style={{ width: `${barPct}%` }} />
                  </span>
                  <b className="text-right text-[13px] font-semibold">
                    {formatINR(sup.totalPurchases)}
                  </b>
                  <small className="text-right text-[11px] font-bold text-[var(--ink-muted)]">
                    {pct}%
                  </small>
                </button>
              );
            })}
          </div>
        </section>

        <section className="sp-card pu-dial">
          <div className="sp-card__head">
            <div className="sp-card__title">
              <span className="sp-card__ico">
                <Clock className="h-4 w-4" />
              </span>
              <span>Delivered on time</span>
            </div>
          </div>

          <div className="pu-dial__g">
            <svg viewBox="0 0 220 130" className="w-full overflow-visible">
              <path
                d="M 22 110 A 88 88 0 0 1 198 110"
                fill="none"
                stroke="var(--sp-well)"
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                d="M 22 110 A 88 88 0 0 1 198 110"
                fill="none"
                stroke="var(--sp-teal)"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={`${(avgOnTimePct / 100) * 276.5} 276.5`}
              />
              <g transform={`translate(110 110) rotate(${needleAngle})`}>
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="-72"
                  stroke="var(--ink)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="0" cy="0" r="6" fill="var(--ink)" />
              </g>
              <text
                x="110"
                y="88"
                textAnchor="middle"
                fill="var(--ink)"
                fontSize="26"
                fontWeight="700"
              >
                {avgOnTimePct}%
              </text>
            </svg>
          </div>
          <p className="pu-dial__note">
            <b>{avgOnTimePct}% on-time average</b> across {snapshot.suppliers.length} suppliers
          </p>
        </section>
      </div>

      {/* Filter + Sort Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-[340px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter suppliers by name, city, or supply..."
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass)] py-2.5 pl-10 pr-4 text-[13px] font-medium outline-none backdrop-blur-md focus:border-[var(--ink)]"
          />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-[var(--sp-well)] p-1">
          {(
            [
              { id: "spend", label: "Spend" },
              { id: "rating", label: "Rating" },
              { id: "lead", label: "Lead time" },
              { id: "name", label: "A–Z" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id)}
              className={`rounded-xl px-3 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                sortBy === opt.id
                  ? "bg-[var(--sp-raised)] text-[var(--ink)] shadow-sm"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vendor Analytics Grid */}
      <div className="pu-vgrid">
        {filteredAndSorted.map((sup) => {
          const onTimePct = Math.round((sup.onTimeRate ?? 0.95) * 100);
          const radius = 19;
          const circumference = 2 * Math.PI * radius;
          const arcLen = (onTimePct / 100) * circumference;
          const series = computeVendorSpendSeries(sup, snapshot.purchases);
          const sMax = Math.max(1, ...series);
          const pts = series
            .map((v, i) => {
              const x = (i / Math.max(1, series.length - 1)) * 240;
              const y = 32 - (v / sMax) * 26;
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(" ");
          const areaPts = `0,36 ${pts} 240,36`;

          return (
            <article
              key={sup.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedId(sup.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedId(sup.id);
                }
              }}
              className="sp-card pu-vcard cursor-pointer transition-transform hover:-translate-y-[1px]"
            >
              <button
                type="button"
                aria-pressed={sup.starred}
                aria-label={sup.starred ? `Unpin ${sup.name}` : `Pin ${sup.name}`}
                onClick={(e) => handleTogglePin(e, sup)}
                className="pu-fav cursor-pointer"
              >
                <Pin className={`h-3.5 w-3.5 ${sup.starred ? "fill-current" : ""}`} />
              </button>

              <div className="pu-vcard__head">
                <div className={`ct-av ${getKindToneClass(sup.kind)}`}>
                  {getInitials(sup.name)}
                </div>
                <div className="pu-vcard__name">
                  <h2>{sup.name}</h2>
                  <small>
                    {sup.city || getKindLabel(sup.kind)} · {formatPaymentTerms(sup.paymentTerms)}
                  </small>
                </div>
                <div className="pu-ring" title={`${onTimePct}% on-time delivery`}>
                  <svg viewBox="0 0 46 46">
                    <circle cx="23" cy="23" r={radius} className="pu-ring__track" />
                    <circle
                      cx="23"
                      cy="23"
                      r={radius}
                      className="pu-ring__arc"
                      style={{
                        stroke: onTimePct >= 90 ? "var(--sp-good)" : "var(--sp-amber)",
                      }}
                      strokeDasharray={`${arcLen} ${circumference - arcLen}`}
                    />
                  </svg>
                  <b>{onTimePct}%</b>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <div className="pu-stars ml-auto">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`h-3.5 w-3.5 ${
                        n <= sup.rating
                          ? "fill-[var(--sp-amber)] text-[var(--sp-amber)]"
                          : "text-[var(--sp-line-2)]"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <dl className="pu-vcard__stats">
                <div>
                  <dt>Total Spend</dt>
                  <dd>{formatINR(sup.totalPurchases)}</dd>
                </div>
                <div>
                  <dt>Lead Time</dt>
                  <dd>{sup.leadTimeDays}d</dd>
                </div>
                <div>
                  <dt>Balance Due</dt>
                  <dd className={sup.currentDue > 0 ? "text-[#c8553d]" : "text-[#2f7a53]"}>
                    {sup.currentDue > 0 ? formatINR(sup.currentDue) : "₹0"}
                  </dd>
                </div>
              </dl>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--sp-faint)]">
                  <span>Recent Spend Trend</span>
                  <span>{sup.category || "General"}</span>
                </div>
                <svg viewBox="0 0 240 36" className="pu-spark">
                  <polygon points={areaPts} className="pu-spark__area" />
                  <polyline points={pts} className="pu-spark__line" />
                </svg>
              </div>
            </article>
          );
        })}
      </div>

      {/* Vendor Analytics Drawer */}
      <VendorAnalyticsDrawer
        supplier={selectedSupplier}
        snapshot={snapshot}
        onClose={() => setSelectedId(null)}
        onSnapshotUpdate={onSnapshotUpdate}
        onToast={onToast}
        onPaySupplier={onPaySupplier}
        onQuickPurchase={onQuickPurchase}
        onRequestQuoteFor={onRequestQuoteFor}
      />
    </div>
  );
}

function VendorAnalyticsDrawer({
  supplier,
  snapshot,
  onClose,
  onSnapshotUpdate,
  onToast,
  onPaySupplier,
  onQuickPurchase,
  onRequestQuoteFor,
}: {
  supplier: SupplierDTO | null;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onSnapshotUpdate: (s: DashboardSnapshot) => void;
  onToast: (msg: string) => void;
  onPaySupplier: (supplierId: string) => void;
  onQuickPurchase: (prefillText: string) => void;
  onRequestQuoteFor: (productId?: string | null) => void;
}) {
  const suppliedProducts = useMemo(() => {
    if (!supplier) return [];
    return computeSuppliedProducts(supplier, snapshot.purchases, snapshot.products);
  }, [supplier, snapshot.purchases, snapshot.products]);

  const recentBills = useMemo(() => {
    if (!supplier) return [];
    return snapshot.purchases
      .filter((p) => p.supplierId === supplier.id && p.status === "CONFIRMED")
      .slice(0, 6);
  }, [supplier, snapshot.purchases]);

  const handleRate = async (rating: number) => {
    if (!supplier) return;
    try {
      const data = await patchSupplierApi(snapshot.business.id, supplier.id, { rating });
      onSnapshotUpdate(data.snapshot);
      onToast(`Updated rating to ${rating}/5.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not rate supplier.");
    }
  };

  const onTimePct = supplier ? Math.round((supplier.onTimeRate ?? 0.95) * 100) : 95;
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const arcLen = (onTimePct / 100) * circumference;

  const telHref = supplier ? getTelHref(supplier) : null;
  const waHref = supplier ? getWhatsAppHref(supplier) : null;

  const drawer = (
    <AnimatePresence>
      {supplier && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0e1a1c]/30 backdrop-blur-[6px]"
          />

          <motion.aside
            initial={{ opacity: 0, x: 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 36 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="fixed inset-x-0 bottom-0 z-10 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[26px] border border-[var(--sp-rim)] bg-[var(--surface-solid)] shadow-2xl md:inset-[12px_12px_12px_auto] md:max-h-[calc(100dvh-24px)] md:w-[min(520px,calc(100vw-24px))] md:rounded-[22px]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--sp-line)] px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`ct-av !h-11 !w-11 !text-[15px] ${getKindToneClass(supplier.kind)}`}>
                  {getInitials(supplier.name)}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-[19px] font-bold">{supplier.name}</h2>
                  <p className="truncate text-[12px] text-[var(--ink-muted)]">
                    {supplier.category || getKindLabel(supplier.kind)}
                    {supplier.city ? ` · ${supplier.city}` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--sp-well)] md:h-8 md:w-8 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
              {/* Rating & On-Time Head */}
              <div className="flex items-center gap-3 rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3.5">
                <div className="pu-ring">
                  <svg viewBox="0 0 46 46">
                    <circle cx="23" cy="23" r={radius} className="pu-ring__track" />
                    <circle
                      cx="23"
                      cy="23"
                      r={radius}
                      className="pu-ring__arc"
                      style={{
                        stroke: onTimePct >= 90 ? "var(--sp-good)" : "var(--sp-amber)",
                      }}
                      strokeDasharray={`${arcLen} ${circumference - arcLen}`}
                    />
                  </svg>
                  <b>{onTimePct}%</b>
                </div>

                <div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleRate(n)}
                        className="cursor-pointer"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            n <= supplier.rating
                              ? "fill-[var(--sp-amber)] text-[var(--sp-amber)]"
                              : "text-[var(--sp-line-2)]"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                    Click stars to update supplier scorecard
                  </p>
                </div>

                <div className="ml-auto text-right">
                  <span className="block text-[13px] font-bold">
                    {formatPaymentTerms(supplier.paymentTerms)}
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    {supplier.leadTimeDays}d lead
                  </span>
                </div>
              </div>

              {/* 4 KPIs */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3">
                  <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                    Spend
                  </span>
                  <p className="mt-0.5 text-[14px] font-bold">
                    {formatINR(supplier.totalPurchases)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3">
                  <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                    Paid
                  </span>
                  <p className="mt-0.5 text-[14px] font-bold text-[#2f7a53]">
                    {formatINR(supplier.totalPaid)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3">
                  <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                    Current Due
                  </span>
                  <p
                    className={`mt-0.5 text-[14px] font-bold ${
                      supplier.currentDue > 0 ? "text-[#c8553d]" : ""
                    }`}
                  >
                    {formatINR(supplier.currentDue)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3">
                  <span className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                    Bills
                  </span>
                  <p className="mt-0.5 text-[14px] font-bold">{recentBills.length}</p>
                </div>
              </div>

              {/* Quick Reach */}
              {(telHref || waHref || supplier.email) && (
                <div className="flex flex-wrap items-center gap-2">
                  {telHref && (
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sp-line-2)] px-3 py-1.5 text-[12px] font-bold hover:bg-[var(--sp-well)]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{supplier.phone}</span>
                    </a>
                  )}
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sp-line-2)] px-3 py-1.5 text-[12px] font-bold text-[#2f7a53] hover:bg-[var(--sp-well)]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  {supplier.email && (
                    <a
                      href={`mailto:${supplier.email}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sp-line-2)] px-3 py-1.5 text-[12px] font-bold hover:bg-[var(--sp-well)]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Email</span>
                    </a>
                  )}
                </div>
              )}

              {/* They Supply */}
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  <Package className="h-3.5 w-3.5" />
                  <span>Items They Supply ({suppliedProducts.length})</span>
                </h3>
                {suppliedProducts.length === 0 ? (
                  <p className="rounded-xl bg-[var(--sp-well)] px-3.5 py-3 text-[12px] text-[var(--ink-muted)]">
                    No itemized history recorded yet. Log a bill to link items here.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {suppliedProducts.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] px-3.5 py-2.5 text-[12px]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-bold">{item.name}</p>
                            {item.isLow && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#c8553d]/15 px-2 py-0.5 text-[10px] font-bold text-[#c8553d]">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                Low stock
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--ink-muted)]">
                            Last rate ₹{item.lastUnitPrice}/{item.unit} · Bought {item.totalQtyBought} {item.unit}
                            {item.currentStock !== null
                              ? ` · Shop stock: ${item.currentStock}`
                              : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onQuickPurchase(`${supplier.name} se ${item.name} `);
                          }}
                          className="shrink-0 rounded-full border border-[var(--sp-line-2)] px-2.5 py-1 text-[11px] font-bold hover:bg-[var(--sp-well)] cursor-pointer"
                        >
                          Reorder
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Purchase Bills */}
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  <FileText className="h-3.5 w-3.5" />
                  <span>Recent Purchase Orders</span>
                </h3>
                {recentBills.length === 0 ? (
                  <p className="rounded-xl bg-[var(--sp-well)] px-3.5 py-3 text-[12px] text-[var(--ink-muted)]">
                    No purchases logged yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {recentBills.map((bill) => (
                      <div
                        key={bill.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] px-3.5 py-2 text-[12px]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold">
                            {bill.items.map((i) => `${i.quantity} ${i.productName}`).join(", ")}
                          </p>
                          <p className="text-[11px] text-[var(--ink-muted)]">
                            {new Date(bill.purchasedAt).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                        <div className="text-right font-bold">
                          <span>{formatINR(bill.totalAmount)}</span>
                          <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                            {bill.dueAmount > 0 ? `Due ${formatINR(bill.dueAmount)}` : "Paid"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sp-line)] bg-[var(--surface-solid)] px-5 py-3.5 pb-[max(16px,env(safe-area-inset-bottom))] md:pb-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onQuickPurchase(`${supplier.name} se `);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-3.5 py-2 text-[12px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Purchase</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestQuoteFor(suppliedProducts[0]?.productId ?? null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sp-line-2)] px-3.5 py-2 text-[12px] font-bold cursor-pointer"
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>Request Quote</span>
                </button>
              </div>
              {supplier.currentDue > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPaySupplier(supplier.id);
                  }}
                  className="rounded-full bg-[#2f7a53] px-3.5 py-2 text-[12px] font-bold text-white cursor-pointer"
                >
                  Pay Due
                </button>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return drawer;
  return createPortal(drawer, document.body);
}
