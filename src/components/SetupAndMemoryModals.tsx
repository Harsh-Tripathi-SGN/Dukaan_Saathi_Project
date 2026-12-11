"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Brain, Plus, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";
import { handleDecimalKeyDown, sanitizeDecimalInput } from "@/lib/input-validation";

export function MemoryModal({
  open,
  snapshot,
  onClose,
  onSnapshotUpdate,
}: {
  open: boolean;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onSnapshotUpdate: (s: DashboardSnapshot, msg: string) => void;
}) {
  const handleDelete = async (id: string) => {
    const res = await fetch(
      `/api/aliases/${id}?businessId=${encodeURIComponent(snapshot.business.id)}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (res.ok) {
      onSnapshotUpdate(data.snapshot, "Removed learned shop nickname.");
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="glass-card relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-6 sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#c7dbf7] text-[#0f2942]">
                  <Brain className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-[19px] font-bold">Shop Adaptive Memory</h2>
                  <p className="text-[12px] text-[var(--ink-muted)]">
                    Isolated to <strong>{snapshot.business.name}</strong> only
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-track)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-[13px] text-[var(--ink-muted)]">
              Whenever you correct or pick a nickname (e.g., “Chhoti Coke” → Coke 250 ml), Dukaan Saathi remembers it for future voice & text entries—never mixed with other shops.
            </p>

            <div className="mt-4 space-y-2">
              {snapshot.aliases.length === 0 ? (
                <div className="rounded-2xl bg-[var(--surface-track)] p-5 text-center text-[13px] text-[var(--ink-muted)]">
                  No nicknames learned for this shop yet.
                </div>
              ) : (
                snapshot.aliases.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-4 py-3"
                  >
                    <div>
                      <p className="text-[14px] font-bold">
                        “{a.rawAlias}” → {a.targetName}
                      </p>
                      <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                        {a.targetType} · Used {a.usageCount}x
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(a.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#c8553d] hover:bg-[#c8553d]/10 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function OnboardingModal({
  open,
  snapshot,
  onClose,
  onSnapshotUpdate,
}: {
  open: boolean;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onSnapshotUpdate: (s: DashboardSnapshot, msg: string) => void;
}) {
  const [shopName, setShopName] = useState(snapshot.business.name);
  const [ownerName, setOwnerName] = useState(snapshot.business.ownerName);
  const [aiConsent, setAiConsent] = useState(true);
  const [stockRows, setStockRows] = useState<
    Array<{ name: string; unit: string; currentStock: string; lowStockThreshold: string }>
  >([]);
  const [supRows, setSupRows] = useState<
    Array<{ name: string; phone: string; existingDue: string }>
  >([]);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: snapshot.business.id,
          shopName,
          ownerName,
          businessType: snapshot.business.businessType,
          aiConsentAccepted: aiConsent,
          openingStock: stockRows
            .filter((r) => r.name.trim())
            .map((r) => ({
              name: r.name,
              unit: r.unit,
              currentStock: Number(r.currentStock) || 0,
              lowStockThreshold: Number(r.lowStockThreshold) || 5,
            })),
          openingSuppliers: supRows
            .filter((s) => s.name.trim())
            .map((s) => ({
              name: s.name,
              phone: s.phone,
              existingDue: Number(s.existingDue) || 0,
            })),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        onSnapshotUpdate(data.snapshot, "Shop setup & opening balances saved!");
        setStockRows([]);
        setSupRows([]);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    setSaving(true);
    try {
      await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESET_DEMO" }),
      });
      const res = await fetch("/api/snapshot");
      const fresh = await res.json();
      onSnapshotUpdate(fresh, "Reset to fresh 25-item Kirana demo store.");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-sm"
          />

          <motion.form
            onSubmit={handleSave}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="glass-card relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-6 space-y-4 sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[20px] font-bold">Shop Setup & Opening Balances</h2>
                <p className="text-[12px] text-[var(--ink-muted)]">
                  Enter starting stock & existing supplier dues without recreating past bills
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-track)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                  Shop Name
                </label>
                <input
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3 py-2 text-[14px] font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                  Owner Name
                </label>
                <input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3 py-2 text-[14px] font-semibold outline-none"
                />
              </div>
            </div>

            {/* Opening Stock */}
            <div className="rounded-2xl bg-[var(--surface-track)] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Add Opening Stock
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setStockRows((r) => [
                      ...r,
                      { name: "", unit: "packet", currentStock: "0", lowStockThreshold: "5" },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-solid)] px-3 py-1 text-[12px] font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Product</span>
                </button>
              </div>
              {stockRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-4 gap-2">
                  <input
                    placeholder="Product name"
                    value={row.name}
                    onChange={(e) =>
                      setStockRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                      )
                    }
                    className="col-span-2 rounded-xl bg-[var(--surface-solid)] px-2.5 py-1.5 text-[13px] font-semibold outline-none"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Qty"
                    value={row.currentStock}
                    onKeyDown={handleDecimalKeyDown}
                    onChange={(e) => {
                      const val = sanitizeDecimalInput(e.target.value);
                      setStockRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, currentStock: val } : x))
                      );
                    }}
                    className="rounded-xl bg-[var(--surface-solid)] px-2.5 py-1.5 text-[13px] font-bold outline-none"
                  />
                  <select
                    value={row.unit}
                    onChange={(e) =>
                      setStockRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x))
                      )
                    }
                    className="rounded-xl bg-[var(--surface-solid)] px-2 py-1.5 text-[12px] font-semibold outline-none"
                  >
                    {["packet", "kg", "bottle", "box", "litre", "piece"].map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {/* Opening Supplier Balance */}
            <div className="rounded-2xl bg-[var(--surface-track)] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Add Opening Supplier Balance
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSupRows((r) => [...r, { name: "", phone: "", existingDue: "0" }])
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-solid)] px-3 py-1 text-[12px] font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Supplier</span>
                </button>
              </div>
              {supRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2">
                  <input
                    placeholder="Supplier name"
                    value={row.name}
                    onChange={(e) =>
                      setSupRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                      )
                    }
                    className="rounded-xl bg-[var(--surface-solid)] px-2.5 py-1.5 text-[13px] font-semibold outline-none"
                  />
                  <input
                    placeholder="Phone"
                    value={row.phone}
                    onChange={(e) =>
                      setSupRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, phone: e.target.value } : x))
                      )
                    }
                    className="rounded-xl bg-[var(--surface-solid)] px-2.5 py-1.5 text-[13px] outline-none"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Existing Due ₹"
                    value={row.existingDue}
                    onKeyDown={handleDecimalKeyDown}
                    onChange={(e) => {
                      const val = sanitizeDecimalInput(e.target.value);
                      setSupRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, existingDue: val } : x))
                      );
                    }}
                    className="rounded-xl bg-[var(--surface-solid)] px-2.5 py-1.5 text-[13px] font-bold outline-none"
                  />
                </div>
              ))}
            </div>

            <label className="flex items-start gap-2.5 rounded-2xl bg-[#2f7a53]/10 p-3 text-[12px] text-[#2f7a53] cursor-pointer">
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(e) => setAiConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span className="flex items-start gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  I understand AI helps interpret my typed/spoken transaction text (never bank passwords, PINs, or Aadhaar).
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-[12px] font-semibold text-[var(--ink-muted)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset 25-Item Demo</span>
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[var(--hero-obsidian)] px-5 py-2.5 text-[14px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
