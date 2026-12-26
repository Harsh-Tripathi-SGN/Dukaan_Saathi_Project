"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Brain, Building2, Check, Plus, ShieldCheck, Star, Trash2, X } from "lucide-react";
import { deleteAccount } from "@/lib/auth/client";
import { DashboardSnapshot, ParsedSupplierDraft, SupplierDTO, SupplierKind } from "@/lib/types";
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
  const [rawAlias, setRawAlias] = useState("");
  const [targetType, setTargetType] = useState<"PRODUCT" | "SUPPLIER">("PRODUCT");
  const [targetId, setTargetId] = useState("");
  const [savingAlias, setSavingAlias] = useState(false);
  const [aliasError, setAliasError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAliasError(null);
    if (targetType === "PRODUCT") {
      setTargetId(snapshot.products[0]?.id ?? "");
    } else {
      setTargetId(snapshot.suppliers[0]?.id ?? "");
    }
  }, [open, targetType, snapshot.products, snapshot.suppliers]);

  const handleAddAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = rawAlias.trim();
    if (!cleaned || !targetId) {
      setAliasError("Enter a spoken nickname and choose a target.");
      return;
    }
    setSavingAlias(true);
    setAliasError(null);
    try {
      const res = await fetch("/api/aliases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: snapshot.business.id,
          rawAlias: cleaned,
          targetType,
          targetId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save nickname.");
      setRawAlias("");
      onSnapshotUpdate(data.snapshot, `Saved “${cleaned}” to Shop Adaptive Memory.`);
    } catch (err) {
      setAliasError(err instanceof Error ? err.message : "Could not save nickname.");
    } finally {
      setSavingAlias(false);
    }
  };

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

  const targets =
    targetType === "PRODUCT"
      ? snapshot.products.map((p) => ({ id: p.id, label: `${p.name} (${p.unit})` }))
      : snapshot.suppliers.map((s) => ({ id: s.id, label: s.name }));

  const modalBody = (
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

          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="glass-card relative z-10 max-h-[88dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c7dbf7] text-[#0f2942]">
                  <Brain className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-[19px] font-bold">Shop Adaptive Memory</h2>
                  <p className="truncate text-[12px] text-[var(--ink-muted)]">
                    Isolated to <strong>{snapshot.business.name}</strong> only
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Shop Adaptive Memory"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-track)] sm:h-9 sm:w-9 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-[13px] text-[var(--ink-muted)]">
              Add shop-specific nicknames or let Dukaan Saathi learn automatically when you confirm voice entries (e.g., “Chhoti Coke” → Coke 250 ml).
            </p>

            <form
              onSubmit={handleAddAlias}
              className="mt-4 space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-track)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Teach a new nickname
                </span>
                <div className="inline-flex rounded-full bg-[var(--surface-solid)] p-0.5 border border-[var(--border-subtle)]">
                  {(["PRODUCT", "SUPPLIER"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTargetType(t)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                        targetType === t
                          ? "bg-[var(--pill-bg)] text-[var(--pill-ink)]"
                          : "text-[var(--ink-muted)]"
                      }`}
                    >
                      {t === "PRODUCT" ? "Product" : "Supplier"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={rawAlias}
                  onChange={(e) => setRawAlias(e.target.value)}
                  placeholder={targetType === "PRODUCT" ? "e.g. Chhoti Coke" : "e.g. Shukla ji"}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] font-medium outline-none"
                />
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] font-medium outline-none"
                >
                  {targets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              {aliasError && (
                <p className="text-[12px] font-semibold text-[#c8553d]">{aliasError}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingAlias}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-3.5 py-1.5 text-[12px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{savingAlias ? "Saving..." : "Add to Memory"}</span>
                </button>
              </div>
            </form>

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
                      aria-label={`Remove ${a.rawAlias}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#c8553d] hover:bg-[#c8553d]/10 sm:h-8 sm:w-8 cursor-pointer"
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

  if (typeof document === "undefined") return modalBody;
  return createPortal(modalBody, document.body);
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

  const onboardingNode = (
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
            onSubmit={handleSave}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="glass-card relative z-10 max-h-[90dvh] w-full max-w-xl space-y-4 overflow-y-auto overscroll-contain rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[20px] font-bold">Shop Setup & Opening Balances</h2>
                <p className="text-[12px] text-[var(--ink-muted)]">
                  Enter starting stock & existing supplier dues without recreating past bills
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Shop Setup"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-track)] sm:h-9 sm:w-9 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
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

  if (typeof document === "undefined") return onboardingNode;
  return createPortal(onboardingNode, document.body);
}

export function SupplierFormModal({
  open,
  snapshot,
  initialDraft,
  editingSupplier,
  onClose,
  onSaved,
}: {
  open: boolean;
  snapshot: DashboardSnapshot;
  initialDraft?: ParsedSupplierDraft | null;
  editingSupplier?: SupplierDTO | null;
  onClose: () => void;
  onSaved: (snapshot: DashboardSnapshot, msg: string, supplier?: SupplierDTO) => void;
}) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<SupplierKind>("SUPPLIER");
  const [contactPerson, setContactPerson] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("15");
  const [leadTimeDays, setLeadTimeDays] = useState("2");
  const [openingDue, setOpeningDue] = useState("");
  const [rating, setRating] = useState(4);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingSupplier) {
      setName(editingSupplier.name);
      setKind(editingSupplier.kind ?? "SUPPLIER");
      setContactPerson(editingSupplier.contactPerson ?? "");
      setRole(editingSupplier.role ?? "");
      setPhone(editingSupplier.phone ?? "");
      setWhatsapp(editingSupplier.whatsapp ?? "");
      setEmail(editingSupplier.email ?? "");
      setCity(editingSupplier.city ?? "");
      setCategory(editingSupplier.category ?? "");
      setPaymentTerms(String(editingSupplier.paymentTerms ?? 15));
      setLeadTimeDays(String(editingSupplier.leadTimeDays ?? 2));
      setOpeningDue("");
      setRating(editingSupplier.rating ?? 4);
    } else if (initialDraft) {
      setName(initialDraft.name ?? "");
      setKind(initialDraft.kind ?? "SUPPLIER");
      setContactPerson(initialDraft.contactPerson ?? "");
      setRole(initialDraft.role ?? "");
      setPhone(initialDraft.phone ?? "");
      setWhatsapp(initialDraft.whatsapp ?? initialDraft.phone ?? "");
      setEmail(initialDraft.email ?? "");
      setCity(initialDraft.city ?? "");
      setCategory(initialDraft.category ?? "");
      setPaymentTerms(String(initialDraft.paymentTerms ?? 15));
      setLeadTimeDays("2");
      setOpeningDue(initialDraft.openingDue ? String(initialDraft.openingDue) : "");
      setRating(4);
    } else {
      setName("");
      setKind("SUPPLIER");
      setContactPerson("");
      setRole("");
      setPhone("");
      setWhatsapp("");
      setEmail("");
      setCity("");
      setCategory("");
      setPaymentTerms("15");
      setLeadTimeDays("2");
      setOpeningDue("");
      setRating(4);
    }
  }, [open, editingSupplier, initialDraft]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Supplier name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const cleanPhone = phone.trim() || null;
      const cleanWa = whatsapp.trim() || cleanPhone;
      const parsedLead = Math.max(1, Math.round(Number(leadTimeDays) || 2));
      const parsedTerms = Math.max(0, Math.round(Number(paymentTerms) || 0));

      if (editingSupplier) {
        const res = await fetch(`/api/suppliers/${encodeURIComponent(editingSupplier.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId: snapshot.business.id,
            name: name.trim(),
            kind,
            contactPerson: contactPerson.trim() || null,
            role: role.trim() || null,
            phone: cleanPhone,
            whatsapp: cleanWa,
            email: email.trim() || null,
            city: city.trim() || null,
            category: category.trim() || null,
            paymentTerms: parsedTerms,
            leadTimeDays: parsedLead,
            rating,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not update supplier.");
        onSaved(data.snapshot, `Updated ${name.trim()}`, data.supplier);
      } else {
        const res = await fetch("/api/suppliers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId: snapshot.business.id,
            name: name.trim(),
            kind,
            contactPerson: contactPerson.trim() || null,
            role: role.trim() || null,
            phone: cleanPhone,
            whatsapp: cleanWa,
            email: email.trim() || null,
            city: city.trim() || null,
            category: category.trim() || null,
            paymentTerms: parsedTerms,
            leadTimeDays: parsedLead,
            openingDue: Number(openingDue) || 0,
            rating,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not add supplier.");
        onSaved(data.snapshot, `Saved ${name.trim()} to Suppliers`, data.supplier);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save supplier.");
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
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            onSubmit={handleSubmit}
            className="glass-card relative z-10 max-h-[90dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hero-sky)] text-[var(--hero-sky-ink)]">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-[19px] font-bold">
                    {editingSupplier ? `Edit ${editingSupplier.name}` : "New Supplier"}
                  </h2>
                  <p className="text-[12px] text-[var(--ink-muted)]">
                    {initialDraft &&
                    !editingSupplier &&
                    (initialDraft.name?.trim() || initialDraft.phone || initialDraft.city)
                      ? "Pre-filled from your voice command — review and save."
                      : "Keep phone, WhatsApp, terms, and supply category in one place."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close supplier modal"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-track)] sm:h-9 sm:w-9 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Supplier / Business Name *
                  </span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Tripathi Traders"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2.5 text-[14px] font-semibold outline-none"
                    required
                  />
                </label>

                <div className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Type
                  </span>
                  <div className="inline-flex rounded-xl bg-[var(--surface-track)] p-1 border border-[var(--border-subtle)]">
                    {(
                      [
                        { id: "SUPPLIER", label: "Supplier" },
                        { id: "WHOLESALER", label: "Wholesaler" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setKind(opt.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-[12px] font-bold cursor-pointer transition-colors ${
                          kind === opt.id
                            ? "bg-[var(--surface-solid)] text-[var(--ink)] shadow-sm"
                            : "text-[var(--ink-muted)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Contact Person
                  </span>
                  <input
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="e.g. Ramesh Verma"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Role
                  </span>
                  <input
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Proprietor / Sales Rep"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Phone Number
                  </span>
                  <input
                    value={phone}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPhone(v);
                      if (!whatsapp || whatsapp === phone) setWhatsapp(v);
                    }}
                    placeholder="+91 98765 43210"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    WhatsApp Number
                  </span>
                  <input
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="Same as phone if blank"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Email
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="orders@supplier.in"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    City / Market Area
                  </span>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Kanpur · Nayaganj Mandi"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid min-w-0 gap-1 sm:col-span-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Category / Supplies
                  </span>
                  <input
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Dairy, Butter, Beverages"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Delivery (days)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={leadTimeDays}
                    onKeyDown={handleDecimalKeyDown}
                    onChange={(e) => setLeadTimeDays(sanitizeDecimalInput(e.target.value))}
                    placeholder="2"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Payment Terms (days)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={paymentTerms}
                    onKeyDown={handleDecimalKeyDown}
                    onChange={(e) => setPaymentTerms(sanitizeDecimalInput(e.target.value))}
                    placeholder="15 (0 = Cash)"
                    className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                  />
                </label>

                {!editingSupplier ? (
                  <label className="grid min-w-0 gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Opening Due (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={openingDue}
                      onKeyDown={handleDecimalKeyDown}
                      onChange={(e) => setOpeningDue(sanitizeDecimalInput(e.target.value))}
                      placeholder="0"
                      className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-semibold outline-none"
                    />
                  </label>
                ) : (
                  <div className="grid min-w-0 gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Current Balance
                    </span>
                    <div className="flex w-full min-w-0 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2 text-[13px] font-bold">
                      ₹{editingSupplier.currentDue.toLocaleString("en-IN")}
                    </div>
                  </div>
                )}

                <div className="grid min-w-0 gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Rating
                  </span>
                  <div className="flex w-full min-w-0 items-center justify-between gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3 py-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        aria-label={`Rate ${n} stars`}
                        className="cursor-pointer"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            n <= rating
                              ? "fill-[#e2a44c] text-[#e2a44c]"
                              : "text-[var(--ink-muted)]/40"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <p className="mt-3 rounded-xl bg-[#c8553d]/12 px-3 py-2 text-[12px] font-semibold text-[#c8553d]">
                {error}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-[13px] font-semibold text-[var(--ink-muted)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-5 py-2 text-[13px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                <span>{saving ? "Saving..." : editingSupplier ? "Update Supplier" : "Save Supplier"}</span>
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return modalNode;
  return createPortal(modalNode, document.body);
}

export function DeleteAccountModal({
  open,
  shopName,
  onClose,
}: {
  open: boolean;
  shopName: string;
  onClose: () => void;
}) {
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    setConfirmText("");
    setError(null);
    onClose();
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (confirmText.trim() !== "DELETE") {
      setError('Type "DELETE" in capital letters to confirm.');
      return;
    }
    setDeleting(true);
    try {
      const res = await deleteAccount();
      if ("error" in res) {
        setError(res.error);
        return;
      }
      window.location.assign("/signup");
    } finally {
      setDeleting(false);
    }
  };

  const node = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-[#0e1a1c]/45 backdrop-blur-[6px]"
          />
          <motion.form
            onSubmit={handleDelete}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            className="glass-card relative z-10 w-full max-w-md space-y-4 rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#c8553d]/12 text-[#c8553d]">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-[18px] font-bold">Delete account &amp; shop data</h2>
                  <p className="text-[12px] text-[var(--ink-muted)]">
                    Permanently erases {shopName} and your login.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-track)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="rounded-2xl bg-[#c8553d]/10 p-3 text-[12.5px] font-medium text-[#c8553d]">
              This permanently removes your stock, purchases, supplier dues, aliases, and account. It cannot be undone.
            </p>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Type DELETE to confirm
              </label>
              <input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3.5 py-2.5 text-[14px] font-bold outline-none"
                required
              />
            </div>

            {error && (
              <p className="text-[12.5px] font-semibold text-[#c8553d]">{error}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting || confirmText.trim() !== "DELETE"}
                className="rounded-full bg-[#c8553d] px-5 py-2 text-[13px] font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                {deleting ? "Deleting..." : "Permanently delete"}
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
