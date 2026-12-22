"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, Loader2, X } from "lucide-react";
import { DashboardSnapshot, PaymentMode } from "@/lib/types";
import { formatINR } from "@/lib/erp/calculations";
import { handleDecimalKeyDown, sanitizeDecimalInput } from "@/lib/input-validation";

export function PaymentSheet({
  open,
  initialSupplierId,
  snapshot,
  onClose,
  onSuccess,
}: {
  open: boolean;
  initialSupplierId?: string;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onSuccess: (newSnapshot: DashboardSnapshot, toastMessage: string) => void;
}) {
  const suppliersWithDue = snapshot.suppliers.filter((s) => s.currentDue > 0);
  const [supplierId, setSupplierId] = useState(
    initialSupplierId || suppliersWithDue[0]?.id || snapshot.suppliers[0]?.id || ""
  );
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      const target =
        initialSupplierId ||
        suppliersWithDue[0]?.id ||
        snapshot.suppliers[0]?.id ||
        "";
      setSupplierId(target);
      const sup = snapshot.suppliers.find((s) => s.id === target);
      setAmount(sup && sup.currentDue > 0 ? String(sup.currentDue) : "");
      setNote("");
    }
  }, [open, initialSupplierId, snapshot.suppliers]);

  const selectedSupplier = snapshot.suppliers.find((s) => s.id === supplierId);
  const currentDue = selectedSupplier?.currentDue ?? 0;
  const payNum = Number(amount) || 0;
  const remainingDue = Math.max(0, currentDue - payNum);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!supplierId) {
      setError("Please select a supplier.");
      return;
    }
    if (payNum <= 0) {
      setError("Enter a payment amount greater than ₹0.");
      return;
    }
    if (payNum > currentDue) {
      setError(`Payment cannot exceed current due (${formatINR(currentDue)}).`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: snapshot.business.id,
          supplierId,
          amount: payNum,
          paymentMode,
          note: note.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment");
      onSuccess(
        data.snapshot,
        `Paid ${formatINR(payNum)} to ${selectedSupplier?.name}. Remaining due: ${formatINR(remainingDue)}`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save payment");
    } finally {
      setSaving(false);
    }
  };

  const modalNode = (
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
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="glass-card relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight">
                  Record Supplier Payment
                </h2>
                <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                  Partial or full settlement of money you owe
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close payment sheet"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-track)] sm:h-9 sm:w-9 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Supplier
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSupplierId(id);
                    const s = snapshot.suppliers.find((x) => x.id === id);
                    setAmount(s && s.currentDue > 0 ? String(s.currentDue) : "");
                  }}
                  className="mt-1 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-3 text-[15px] font-semibold outline-none"
                >
                  {snapshot.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — Due {formatINR(s.currentDue)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Amount Paying Now (₹)
                  </label>
                  {currentDue > 0 && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAmount(String(Math.round(currentDue / 2)))}
                        className="rounded-full bg-[var(--surface-track)] px-2.5 py-0.5 text-[11px] font-bold cursor-pointer"
                      >
                        Half ({formatINR(Math.round(currentDue / 2))})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAmount(String(currentDue))}
                        className="rounded-full bg-[#c7dbf7] px-2.5 py-0.5 text-[11px] font-bold text-[#0f2942] cursor-pointer"
                      >
                        Full ({formatINR(currentDue)})
                      </button>
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onKeyDown={handleDecimalKeyDown}
                  onChange={(e) => setAmount(sanitizeDecimalInput(e.target.value))}
                  placeholder="0"
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-4 py-3 text-[24px] font-bold tabular-nums outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Mode
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(["UPI", "CASH", "BANK"] as PaymentMode[]).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMode(pm)}
                      className={`rounded-2xl py-2.5 text-[13px] font-bold transition cursor-pointer ${
                        paymentMode === pm
                          ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                          : "bg-[var(--surface-track)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hero-sky flex items-center justify-between p-4">
                <div>
                  <p className="text-[11px] font-semibold opacity-75">Current Due</p>
                  <p className="text-[17px] font-bold tabular-nums">{formatINR(currentDue)}</p>
                </div>
                <span className="text-[18px] font-bold opacity-50">→</span>
                <div className="text-right">
                  <p className="text-[11px] font-semibold opacity-75">Remaining Due</p>
                  <p className="text-[17px] font-bold tabular-nums">{formatINR(remainingDue)}</p>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-2xl bg-[#c8553d]/12 px-3.5 py-2.5 text-[13px] font-semibold text-[#c8553d]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={saving || currentDue <= 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--hero-obsidian)] px-6 py-3.5 text-[15px] font-bold text-[var(--hero-obsidian-ink)] shadow-lg disabled:opacity-50 cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4 stroke-[2.5]" />
                    <span>Confirm Payment</span>
                  </>
                )}
              </motion.button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return modalNode;
  return createPortal(modalNode, document.body);
}
