"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { ArrowDownLeft, ArrowUpRight, Edit3, Package, Plus, Search } from "lucide-react";
import { DashboardSnapshot, ProductDTO } from "@/lib/types";
import { handleDecimalKeyDown, sanitizeDecimalInput } from "@/lib/input-validation";

export function StockView({
  snapshot,
  onSnapshotUpdate,
}: {
  snapshot: DashboardSnapshot;
  onSnapshotUpdate: (s: DashboardSnapshot, msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<"stock" | "movements">("stock");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [newProductOpen, setNewProductOpen] = useState(false);

  const [formName, setFormName] = useState("");
  const [formUnit, setFormUnit] = useState("packet");
  const [formStock, setFormStock] = useState("0");
  const [formThreshold, setFormThreshold] = useState("5");
  const [saving, setSaving] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.products.filter((p) => {
      const matchesQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      if (!matchesQ) return false;
      if (filter === "out") return p.currentStock <= 0;
      if (filter === "low") return p.currentStock <= p.lowStockThreshold;
      return true;
    });
  }, [snapshot.products, query, filter]);

  const openEdit = (p: ProductDTO) => {
    setEditingProduct(p);
    setNewProductOpen(false);
    setFormName(p.name);
    setFormUnit(p.unit);
    setFormStock(String(p.currentStock));
    setFormThreshold(String(p.lowStockThreshold));
  };

  const openNew = () => {
    setEditingProduct(null);
    setNewProductOpen(true);
    setFormName("");
    setFormUnit("packet");
    setFormStock("0");
    setFormThreshold("5");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: snapshot.business.id,
          productId: editingProduct?.id ?? null,
          name: formName,
          unit: formUnit,
          newStock: Number(formStock) || 0,
          lowStockThreshold: Number(formThreshold) || 0,
          note: editingProduct ? "Manual stock update" : "Opening stock item",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onSnapshotUpdate(
        data.snapshot,
        editingProduct
          ? `Updated ${editingProduct.name} stock to ${formStock} ${formUnit}`
          : `Added ${formName} to stock`
      );
      setEditingProduct(null);
      setNewProductOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Segmented Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Stock</h1>
          <p className="text-[13px] font-medium text-[var(--ink-muted)]">
            Live product quantities & timestamped movement audit trail
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-[var(--surface-track)] p-1">
            <button
              type="button"
              onClick={() => setSubTab("stock")}
              className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition cursor-pointer ${
                subTab === "stock"
                  ? "bg-[var(--surface-solid)] shadow-sm"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              Items ({snapshot.products.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("movements")}
              className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition cursor-pointer ${
                subTab === "movements"
                  ? "bg-[var(--surface-solid)] shadow-sm"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              Audit Log ({snapshot.movements.length})
            </button>
          </div>

          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-4 py-2 text-[13px] font-semibold text-[var(--hero-obsidian-ink)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {subTab === "stock" && (
        <>
          {/* Search + Status Filter Chips */}
          <div className="glass-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 25+ Kirana items instantly..."
                className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] py-2.5 pl-10 pr-4 text-[14px] font-medium outline-none"
              />
            </div>

            <div className="flex gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "low", label: `Low (${snapshot.metrics.lowStockCount})` },
                  {
                    id: "out",
                    label: `Empty (${snapshot.products.filter((p) => p.currentStock <= 0).length})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-3.5 py-2 text-[12px] font-bold transition cursor-pointer ${
                    filter === f.id
                      ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                      : "bg-[var(--surface-track)] text-[var(--ink-muted)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => {
              const isOut = p.currentStock <= 0;
              const isLow = !isOut && p.currentStock <= p.lowStockThreshold;
              return (
                <motion.div
                  key={p.id}
                  layout
                  className="glass-card flex flex-col justify-between p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        {p.category}
                      </span>
                      <h3 className="mt-0.5 text-[16px] font-bold">{p.name}</h3>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        isOut
                          ? "bg-[#c8553d]/15 text-[#c8553d]"
                          : isLow
                          ? "bg-[#a86b1a]/15 text-[#a86b1a]"
                          : "bg-[#2f7a53]/15 text-[#2f7a53]"
                      }`}
                    >
                      {isOut ? "Out of stock" : isLow ? "Low stock" : "In stock"}
                    </span>
                  </div>

                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <p className="text-[24px] font-bold tracking-tight tabular-nums">
                        {p.currentStock}{" "}
                        <span className="text-[14px] font-semibold text-[var(--ink-muted)]">
                          {p.unit}
                        </span>
                      </p>
                      <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                        Alert when ≤ {p.lowStockThreshold} {p.unit}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-track)] px-3 py-1.5 text-[12px] font-semibold transition hover:opacity-80 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Adjust</span>
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </>
      )}

      {/* Inventory Movement Audit Log */}
      {subTab === "movements" && (
        <div className="glass-card divide-y divide-[var(--border-subtle)] overflow-hidden">
          {snapshot.movements.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-[var(--ink-muted)]">
              No stock movements recorded yet.
            </div>
          ) : (
            snapshot.movements.map((m) => {
              const isIn = m.deltaQuantity >= 0;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${
                        isIn
                          ? "bg-[#2f7a53]/12 text-[#2f7a53]"
                          : "bg-[#c8553d]/12 text-[#c8553d]"
                      }`}
                    >
                      {isIn ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <p className="text-[14px] font-bold">{m.productName}</p>
                      <p className="text-[12px] text-[var(--ink-muted)]">
                        {m.movementType.replaceAll("_", " ")} · {m.note || "Updated"}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p
                      className={`text-[15px] font-bold tabular-nums ${
                        isIn ? "text-[#2f7a53]" : "text-[#c8553d]"
                      }`}
                    >
                      {isIn ? `+${m.deltaQuantity}` : m.deltaQuantity} {m.unit}
                    </p>
                    <p className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums">
                      Bal: {m.balanceAfter} ·{" "}
                      {new Date(m.createdAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Adjust / Add Stock Modal */}
      {(editingProduct || newProductOpen) &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0e1a1c]/35 backdrop-blur-[6px] sm:items-center sm:p-4">
          <form
            onSubmit={handleSave}
            className="glass-card max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              <h3 className="text-[18px] font-bold">
                {editingProduct ? `Adjust ${editingProduct.name}` : "Add Opening Stock Item"}
              </h3>
            </div>

            {!editingProduct && (
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                    Product Name
                  </label>
                  <input
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Britannia Marie Gold"
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3 py-2 text-[14px] font-semibold outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                    Unit
                  </label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3 py-2 text-[14px] font-semibold outline-none"
                  >
                    {["packet", "kg", "bottle", "box", "litre", "piece", "bag"].map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                  Current Quantity
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={formStock}
                  onKeyDown={handleDecimalKeyDown}
                  onChange={(e) => setFormStock(sanitizeDecimalInput(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3 py-2 text-[16px] font-bold tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                  Alert when only ___ left
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={formThreshold}
                  onKeyDown={handleDecimalKeyDown}
                  onChange={(e) => setFormThreshold(sanitizeDecimalInput(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-3 py-2 text-[16px] font-bold tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setNewProductOpen(false);
                }}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[var(--hero-obsidian)] px-5 py-2 text-[13px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer"
              >
                {saving ? "Saving..." : "Save Stock"}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}
    </div>
  );
}
