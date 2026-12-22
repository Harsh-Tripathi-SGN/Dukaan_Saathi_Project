"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  Award,
  Check,
  Clock,
  Info,
  Package,
  Plus,
  RotateCcw,
  Scale,
  ShoppingCart,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { DashboardSnapshot, QuoteRequestDTO } from "@/lib/types";
import { handleDecimalKeyDown, sanitizeDecimalInput } from "@/lib/input-validation";
import {
  computeBestSavings,
  formatINR,
  getInitials,
  scoreQuoteBid,
} from "./supplier-utils";

export function SupplierQuotesTab({
  snapshot,
  prefillProductId,
  onClearPrefill,
  onSnapshotUpdate,
  onToast,
  onCreatePurchaseFromQuote,
}: {
  snapshot: DashboardSnapshot;
  prefillProductId?: string | null;
  onClearPrefill?: () => void;
  onSnapshotUpdate: (s: DashboardSnapshot) => void;
  onToast: (msg: string) => void;
  onCreatePurchaseFromQuote: (prefillText: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<"OPEN" | "AWARDED" | "ALL">("OPEN");
  const [newRfqOpen, setNewRfqOpen] = useState(false);
  const [addBidQuote, setAddBidQuote] = useState<QuoteRequestDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (prefillProductId) {
      setNewRfqOpen(true);
    }
  }, [prefillProductId]);

  const supplierMap = useMemo(
    () => new Map(snapshot.suppliers.map((s) => [s.id, s])),
    [snapshot.suppliers]
  );

  const quotes = snapshot.quoteRequests || [];

  const openQuotes = useMemo(
    () => quotes.filter((q) => q.status === "OPEN"),
    [quotes]
  );

  const totalBidsOpen = useMemo(
    () => openQuotes.reduce((sum, q) => sum + q.bids.length, 0),
    [openQuotes]
  );

  const totalPotentialSavings = useMemo(
    () => openQuotes.reduce((sum, q) => sum + computeBestSavings(q), 0),
    [openQuotes]
  );

  const visibleQuotes = useMemo(() => {
    if (statusFilter === "ALL") return quotes;
    return quotes.filter((q) => q.status === statusFilter);
  }, [quotes, statusFilter]);

  const handleAward = async (quoteId: string, supplierId: string | null) => {
    setBusyId(quoteId);
    try {
      const res = await fetch("/api/rfqs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "award",
          businessId: snapshot.business.id,
          quoteId,
          supplierId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update award.");
      onSnapshotUpdate(data.snapshot);
      if (supplierId) {
        const supName = supplierMap.get(supplierId)?.name || "Supplier";
        onToast(`Awarded quote to ${supName}.`);
      } else {
        onToast("Award reversed — quote reopened for bids.");
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update quote.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="pu-sub space-y-4">
      {/* Summary Strip */}
      <section className="sp-card pu-rsum">
        <div className="pu-rsum__fig">
          <small>Open requests</small>
          <b>{openQuotes.length}</b>
        </div>
        <div className="pu-rsum__fig">
          <small>Bids in</small>
          <b>{totalBidsOpen}</b>
        </div>
        <div className="pu-rsum__fig is-good">
          <small>Cheapest bids would save</small>
          <b>{formatINR(totalPotentialSavings)}</b>
        </div>
        <div className="pu-rsum__note">
          <Info className="h-4 w-4 shrink-0 text-[var(--ink)]" />
          <span>
            Ranked by <strong>70% unit price + 30% lead time</strong>. Dashed marker shows your current unit rate; substitute brands appear inline.
          </span>
        </div>
      </section>

      {/* Filter Pills + New Request CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-2xl bg-[var(--sp-well)] p-1">
          {(
            [
              { id: "OPEN", label: `Open (${openQuotes.length})` },
              {
                id: "AWARDED",
                label: `Awarded (${quotes.filter((q) => q.status === "AWARDED").length})`,
              },
              { id: "ALL", label: `All (${quotes.length})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`rounded-xl px-3.5 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                statusFilter === opt.id
                  ? "bg-[var(--sp-raised)] text-[var(--ink)] shadow-sm"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setNewRfqOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-4 py-2.5 text-[13px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New Request</span>
        </button>
      </div>

      {/* Quotes Grid */}
      <div className="pu-rgrid">
        {visibleQuotes.length === 0 ? (
          <div className="sp-card col-span-full border border-dashed border-[var(--sp-line-2)] p-10 text-center">
            <Scale className="mx-auto h-7 w-7 text-[var(--ink-muted)]" />
            <p className="mt-2 text-[15px] font-bold">No quote requests in this view</p>
            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
              Create a quote request to compare competing mandi prices or substitute brands side by side.
            </p>
          </div>
        ) : (
          visibleQuotes.map((rfq) => {
            const baselineCost = rfq.currentUnitCost ?? 0;
            const maxPrice = Math.max(
              baselineCost || 1,
              ...rfq.bids.map((b) => b.unitPrice)
            );
            const maxLead = Math.max(1, ...rfq.bids.map((b) => b.leadDays));
            const rankedBids = [...rfq.bids].sort(
              (a, b) =>
                scoreQuoteBid(a, maxPrice, maxLead) - scoreQuoteBid(b, maxPrice, maxLead)
            );
            const bestBidId = rankedBids[0]?.id ?? null;
            const currentMarkerPct =
              baselineCost > 0
                ? Math.min(96, Math.max(8, (baselineCost / maxPrice) * 100))
                : null;
            const potentialSave = computeBestSavings(rfq);
            const awardedBid = rfq.bids.find((b) => b.supplierId === rfq.awardedSupplierId);

            return (
              <article key={rfq.id} className="sp-card pu-rfq">
                {rfq.status === "AWARDED" && (
                  <div className="pu-stamp" aria-hidden="true">
                    <span>AWARDED</span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[var(--sp-well)] px-2 py-0.5 font-mono text-[11px] font-bold">
                        {rfq.number}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          rfq.status === "AWARDED"
                            ? "bg-[#e3f2e8] text-[#1f5c3a] dark:bg-[#1f3b2c] dark:text-[#86d9a8]"
                            : "bg-[var(--hero-sky)] text-[var(--hero-sky-ink)]"
                        }`}
                      >
                        {rfq.status === "AWARDED"
                          ? "Awarded"
                          : `Closes in ${rfq.dueDays}d`}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-[17px] font-bold leading-snug">
                      {rfq.title}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-semibold text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5" />
                    {rfq.productName} × {rfq.quantity} {rfq.productUnit}
                  </span>
                  {baselineCost > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" />
                      Today {formatINR(baselineCost)} / {rfq.productUnit}
                    </span>
                  )}
                </div>

                {rankedBids.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--sp-line-2)] p-4 text-[13px] text-[var(--ink-muted)]">
                    <strong className="block text-[var(--ink)]">Waiting for supplier quotes</strong>
                    <span>
                      Log bids as suppliers quote on phone or WhatsApp — including alternate brands.
                    </span>
                  </div>
                ) : (
                  <div className="pu-bids">
                    <div className="pu-bids__legend">
                      <span>Supplier / Substitute</span>
                      <span>Unit Price</span>
                      <span>Lead Time</span>
                      <span className="text-right">Decision</span>
                    </div>

                    {rankedBids.map((bid) => {
                      const sup = supplierMap.get(bid.supplierId);
                      const isWon =
                        rfq.status === "AWARDED" && rfq.awardedSupplierId === bid.supplierId;
                      const isLost = rfq.status === "AWARDED" && !isWon;
                      const isBest = rfq.status === "OPEN" && bid.id === bestBidId;
                      const pricePct = Math.max(10, Math.round((bid.unitPrice / maxPrice) * 100));
                      const leadPct = Math.max(12, Math.round((bid.leadDays / maxLead) * 100));
                      const totalOrderCost = Math.round(bid.unitPrice * rfq.quantity);

                      return (
                        <div
                          key={bid.id}
                          className={`pu-bid ${
                            isWon ? "is-won" : isBest ? "is-best" : isLost ? "is-lost" : ""
                          }`}
                        >
                          <div className="pu-bid__who">
                            <span className="ct-av !h-8 !w-8 !text-[11px]">
                              {getInitials(sup?.name || "SP")}
                            </span>
                            <span className="min-w-0 grid">
                              <b className="truncate text-[13px]">
                                {sup?.name || "Unknown Supplier"}
                              </b>
                              {isBest && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--sp-good)]">
                                  <Sparkles className="h-3 w-3" />
                                  Best value
                                </span>
                              )}
                              {isWon && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2f7a53]">
                                  <Check className="h-3 w-3" />
                                  Awarded
                                </span>
                              )}
                              {bid.substituteOf && (
                                <span className="mt-0.5 inline-flex w-fit items-center gap-1 rounded-full bg-[var(--hero-sky)]/70 px-2 py-0.5 text-[10px] font-bold text-[var(--hero-sky-ink)]">
                                  Substitute: {bid.substituteOf}
                                </span>
                              )}
                              {bid.note && (
                                <small className="mt-0.5 line-clamp-1 text-[11px] text-[var(--ink-muted)]">
                                  {bid.note}
                                </small>
                              )}
                            </span>
                          </div>

                          <div className="pu-bar" title={`Unit price ₹${bid.unitPrice}`}>
                            <div className="pu-bar__track">
                              <div className="pu-bar__fill" style={{ width: `${pricePct}%` }} />
                              {currentMarkerPct !== null && (
                                <span
                                  className="pu-bar__mark"
                                  style={{ left: `${currentMarkerPct}%` }}
                                  title={`Today's cost: ₹${rfq.currentUnitCost}`}
                                />
                              )}
                            </div>
                            <b>₹{bid.unitPrice}</b>
                          </div>

                          <div className="pu-bar pu-bar--lead" title={`Delivery in ${bid.leadDays} days`}>
                            <div className="pu-bar__track">
                              <div className="pu-bar__fill" style={{ width: `${leadPct}%` }} />
                            </div>
                            <b>{bid.leadDays}d</b>
                          </div>

                          <div className="pu-bid__end">
                            <b className="text-[13px]">{formatINR(totalOrderCost)}</b>
                            {rfq.status === "OPEN" ? (
                              <button
                                type="button"
                                disabled={busyId === rfq.id}
                                onClick={() => handleAward(rfq.id, bid.supplierId)}
                                className="rounded-full bg-[var(--hero-obsidian)] px-3 py-1 text-[11px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer disabled:opacity-50"
                              >
                                Award
                              </button>
                            ) : isWon ? (
                              <button
                                type="button"
                                disabled={busyId === rfq.id}
                                onClick={() => handleAward(rfq.id, null)}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--sp-line-2)] px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Undo</span>
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sp-line)] pt-2.5">
                  <div className="text-[12px] font-semibold text-[var(--ink-muted)]">
                    {rfq.status === "AWARDED" && awardedBid ? (
                      <span className="text-[#2f7a53] font-bold">
                        Selected {supplierMap.get(awardedBid.supplierId)?.name} at ₹{awardedBid.unitPrice}/{rfq.productUnit}
                      </span>
                    ) : potentialSave > 0 ? (
                      <span className="text-[#2f7a53] font-bold">
                        Best bid saves {formatINR(potentialSave)} vs today’s rate
                      </span>
                    ) : (
                      <span>Compare substitutes and lead times</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {rfq.status === "AWARDED" && awardedBid && (
                      <button
                        type="button"
                        onClick={() => {
                          const supName = supplierMap.get(awardedBid.supplierId)?.name || "";
                          const itemLabel = awardedBid.substituteOf || rfq.productName;
                          onCreatePurchaseFromQuote(
                            `${supName} se ${rfq.quantity} ${rfq.productUnit} ${itemLabel} ${awardedBid.unitPrice} rupaye ke rate se aaya`
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#2f7a53] px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                      >
                        <ShoppingCart className="h-3 w-3" />
                        <span>Create Bill</span>
                      </button>
                    )}

                    {rfq.status === "OPEN" && (
                      <button
                        type="button"
                        onClick={() => setAddBidQuote(rfq)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--sp-line-2)] px-3 py-1.5 text-[12px] font-bold hover:bg-[var(--sp-well)] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Bid</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* New Request Modal */}
      <NewRfqModal
        open={newRfqOpen}
        snapshot={snapshot}
        prefillProductId={prefillProductId}
        onClose={() => {
          setNewRfqOpen(false);
          onClearPrefill?.();
        }}
        onCreated={(s, msg) => {
          onSnapshotUpdate(s);
          onToast(msg);
        }}
      />

      {/* Add Bid Modal */}
      <AddBidModal
        quote={addBidQuote}
        snapshot={snapshot}
        onClose={() => setAddBidQuote(null)}
        onAdded={(s, msg) => {
          onSnapshotUpdate(s);
          onToast(msg);
        }}
      />
    </div>
  );
}

function NewRfqModal({
  open,
  snapshot,
  prefillProductId,
  onClose,
  onCreated,
}: {
  open: boolean;
  snapshot: DashboardSnapshot;
  prefillProductId?: string | null;
  onClose: () => void;
  onCreated: (s: DashboardSnapshot, msg: string) => void;
}) {
  const [productId, setProductId] = useState("");
  const [title, setTitle] = useState("");
  const [quantity, setQuantity] = useState("25");
  const [dueDays, setDueDays] = useState("3");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const initialProd =
      snapshot.products.find((p) => p.id === prefillProductId) ?? snapshot.products[0];
    if (initialProd) {
      setProductId(initialProd.id);
      setTitle(`${initialProd.name} — alternate supplier quotes`);
    }
    setQuantity("25");
    setDueDays("3");
  }, [open, prefillProductId, snapshot.products]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/rfqs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_quote",
          businessId: snapshot.business.id,
          title,
          productId,
          quantity: Number(quantity) || 0,
          dueDays: Math.max(1, Math.round(Number(dueDays) || 3)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create request.");
      onCreated(data.snapshot, `Created ${data.quote?.number || "quote request"}.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create request.");
    } finally {
      setSaving(false);
    }
  };

  const node = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0e1a1c]/35 backdrop-blur-[6px]"
          />
          <motion.form
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 32 }}
            onSubmit={handleSubmit}
            className="glass-card relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hero-sky)] text-[var(--hero-sky-ink)]">
                  <Award className="h-4 w-4" />
                </span>
                <h2 className="text-[18px] font-bold">New Quote Request</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quote request modal"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--sp-well)] sm:h-8 sm:w-8 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Item / SKU
                </span>
                <select
                  value={productId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setProductId(id);
                    const prod = snapshot.products.find((p) => p.id === id);
                    if (prod) setTitle(`${prod.name} — competitive supplier quotes`);
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2.5 text-[13px] font-semibold outline-none"
                >
                  {snapshot.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stock: {p.currentStock} {p.unit} · ₹{p.defaultBuyPrice})
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Request Title
                </span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  required
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Quantity
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={quantity}
                    onKeyDown={handleDecimalKeyDown}
                    onChange={(e) => setQuantity(sanitizeDecimalInput(e.target.value))}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                    required
                  />
                </label>

                <label className="grid gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Valid For (days)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={dueDays}
                    onKeyDown={handleDecimalKeyDown}
                    onChange={(e) => setDueDays(sanitizeDecimalInput(e.target.value))}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                    required
                  />
                </label>
              </div>
            </div>

            {error && (
              <p className="mt-3 text-[12px] font-semibold text-[#c8553d]">{error}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-[12px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[var(--hero-obsidian)] px-5 py-2 text-[12px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Request"}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return node;
  return createPortal(node, document.body);
}

function AddBidModal({
  quote,
  snapshot,
  onClose,
  onAdded,
}: {
  quote: QuoteRequestDTO | null;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onAdded: (s: DashboardSnapshot, msg: string) => void;
}) {
  const [supplierId, setSupplierId] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [leadDays, setLeadDays] = useState("2");
  const [substituteOf, setSubstituteOf] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!quote) return;
    setError(null);
    const existingIds = new Set(quote.bids.map((b) => b.supplierId));
    const preferred =
      snapshot.suppliers.find((s) => !existingIds.has(s.id)) ?? snapshot.suppliers[0];
    setSupplierId(preferred?.id ?? "");
    setUnitPrice(
      quote.currentUnitCost && quote.currentUnitCost > 0
        ? String(quote.currentUnitCost)
        : ""
    );
    setLeadDays(String(preferred?.leadTimeDays ?? 2));
    setSubstituteOf("");
    setNote("");
  }, [quote, snapshot.suppliers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote || !supplierId) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/rfqs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_bid",
          businessId: snapshot.business.id,
          quoteId: quote.id,
          supplierId,
          unitPrice: Number(unitPrice) || 0,
          leadDays: Math.max(1, Math.round(Number(leadDays) || 1)),
          substituteOf: substituteOf.trim() || null,
          note: note.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not record bid.");
      onAdded(data.snapshot, "Supplier bid recorded.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record bid.");
    } finally {
      setSaving(false);
    }
  };

  const node = (
    <AnimatePresence>
      {quote && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0e1a1c]/35 backdrop-blur-[6px]"
          />
          <motion.form
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 32 }}
            onSubmit={handleSubmit}
            className="glass-card relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[18px] font-bold">Add Supplier Bid</h2>
                <p className="text-[12px] text-[var(--ink-muted)]">
                  {quote.number} · {quote.productName} ({quote.quantity} {quote.productUnit})
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close add bid modal"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--sp-well)] sm:h-8 sm:w-8 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Supplier
                </span>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2.5 text-[13px] font-semibold outline-none"
                >
                  {snapshot.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.leadTimeDays}d typical)
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Quoted Unit Price (₹)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={unitPrice}
                    onKeyDown={handleDecimalKeyDown}
                    onChange={(e) => setUnitPrice(sanitizeDecimalInput(e.target.value))}
                    placeholder="0"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                    required
                  />
                </label>

                <label className="grid gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Delivery (days)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={leadDays}
                    onKeyDown={handleDecimalKeyDown}
                    onChange={(e) => setLeadDays(sanitizeDecimalInput(e.target.value))}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                    required
                  />
                </label>
              </div>

              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Substitute Item Name (Optional)
                </span>
                <input
                  value={substituteOf}
                  onChange={(e) => setSubstituteOf(e.target.value)}
                  placeholder="e.g. Emami Healthy & Tasty 1L (if alternate brand)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Notes
                </span>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Credit days, morning drop, pack size note..."
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-medium outline-none"
                />
              </label>
            </div>

            {error && (
              <p className="mt-3 text-[12px] font-semibold text-[#c8553d]">{error}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-[12px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[var(--hero-obsidian)] px-5 py-2 text-[12px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Bid"}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return node;
  return createPortal(node, document.body);
}
