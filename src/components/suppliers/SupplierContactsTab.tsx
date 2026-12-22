"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  Copy,
  Edit3,
  Grid,
  List,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Sparkles,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { DashboardSnapshot, SupplierDTO, SupplierKind } from "@/lib/types";
import { handleDecimalKeyDown, sanitizeDecimalInput } from "@/lib/input-validation";
import {
  formatINR,
  formatPaymentTerms,
  getInitials,
  getKindLabel,
  getKindToneClass,
  getTelHref,
  getWhatsAppHref,
  patchSupplierApi,
} from "./supplier-utils";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const VIEW_STORAGE_KEY = "ds_suppliers_contacts_view";

export function SupplierContactsTab({
  snapshot,
  onSnapshotUpdate,
  onToast,
  onOpenNewSupplier,
  onPaySupplier,
  onQuickPurchase,
  onOpenAnalyticsFor,
  onOpenLedgerFor,
}: {
  snapshot: DashboardSnapshot;
  onSnapshotUpdate: (s: DashboardSnapshot) => void;
  onToast: (msg: string) => void;
  onOpenNewSupplier: () => void;
  onPaySupplier: (supplierId: string) => void;
  onQuickPurchase: (prefillText: string) => void;
  onOpenAnalyticsFor: (supplierId: string) => void;
  onOpenLedgerFor: (supplierId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"ALL" | SupplierKind>("ALL");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [starredSavingId, setStarredSavingId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY);
      if (saved === "grid" || saved === "list") setViewMode(saved);
    } catch {
      // ignore storage failure
    }
  }, []);

  const changeViewMode = (next: "list" | "grid") => {
    setViewMode(next);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // ignore storage failure
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.suppliers
      .filter((s) => {
        if (kindFilter !== "ALL" && s.kind !== kindFilter) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          (s.contactPerson || "").toLowerCase().includes(q) ||
          (s.city || "").toLowerCase().includes(q) ||
          (s.category || "").toLowerCase().includes(q) ||
          (s.phone || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [snapshot.suppliers, search, kindFilter]);

  const letterGroups = useMemo(() => {
    const map = new Map<string, SupplierDTO[]>();
    for (const s of filtered) {
      const ch = s.name.trim()[0]?.toUpperCase() || "#";
      const letter = /[A-Z]/.test(ch) ? ch : "#";
      const arr = map.get(letter) ?? [];
      arr.push(s);
      map.set(letter, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const activeLetters = useMemo(
    () => new Set(letterGroups.map(([l]) => l)),
    [letterGroups]
  );

  const starredSuppliers = useMemo(
    () =>
      snapshot.suppliers
        .filter((s) => s.starred)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [snapshot.suppliers]
  );

  const bookCounts = useMemo(() => {
    const counts = { SUPPLIER: 0, WHOLESALER: 0 };
    for (const s of snapshot.suppliers) {
      if (s.kind === "WHOLESALER") counts.WHOLESALER += 1;
      else counts.SUPPLIER += 1;
    }
    return counts;
  }, [snapshot.suppliers]);

  const newestSuppliers = useMemo(
    () =>
      [...snapshot.suppliers]
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        )
        .slice(0, 4),
    [snapshot.suppliers]
  );

  const selectedSupplier = useMemo(
    () => snapshot.suppliers.find((s) => s.id === selectedId) ?? null,
    [snapshot.suppliers, selectedId]
  );

  const handleToggleStar = async (
    e: React.MouseEvent,
    sup: SupplierDTO
  ) => {
    e.stopPropagation();
    if (starredSavingId) return;
    setStarredSavingId(sup.id);
    try {
      const data = await patchSupplierApi(snapshot.business.id, sup.id, {
        starred: !sup.starred,
      });
      onSnapshotUpdate(data.snapshot);
      onToast(
        !sup.starred
          ? `${sup.name} starred for quick calling.`
          : `Removed ${sup.name} from Starred.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not update star.");
    } finally {
      setStarredSavingId(null);
    }
  };

  const scrollToLetter = (letter: string) => {
    const el = document.getElementById(`ct-group-${letter}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const totalContacts = snapshot.suppliers.length;
  const donutSegs = useMemo(() => {
    const r = 46;
    const c = 2 * Math.PI * r;
    const rows = [
      { kind: "SUPPLIER" as SupplierKind, label: "Suppliers", count: bookCounts.SUPPLIER, color: "var(--sp-teal)" },
      { kind: "WHOLESALER" as SupplierKind, label: "Wholesalers", count: bookCounts.WHOLESALER, color: "var(--sp-sky)" },
    ];
    let offset = 0;
    return rows.map((row) => {
      const len = totalContacts > 0 ? (row.count / totalContacts) * c : 0;
      const seg = { ...row, dasharray: `${len} ${c - len}`, dashoffset: -offset };
      offset += len;
      return seg;
    });
  }, [bookCounts, totalContacts]);

  return (
    <div className="contacts space-y-4">
      {/* Search, Kind Filter & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ct-lead">
          <div className="ct-search relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier, contact, city, supply..."
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass)] py-2.5 pl-10 pr-4 text-[13px] font-medium outline-none backdrop-blur-md focus:border-[var(--ink)]"
            />
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-[var(--sp-well)] p-1">
            {(
              [
                { id: "ALL", label: "All" },
                { id: "SUPPLIER", label: "Suppliers" },
                { id: "WHOLESALER", label: "Wholesalers" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKindFilter(opt.id)}
                className={`rounded-xl px-3 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                  kindFilter === opt.id
                    ? "bg-[var(--sp-raised)] text-[var(--ink)] shadow-sm"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="ct-views" role="group" aria-label="Directory layout">
            <button
              type="button"
              className="ct-vbtn cursor-pointer"
              aria-pressed={viewMode === "list"}
              aria-label="List view"
              onClick={() => changeViewMode("list")}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="ct-vbtn cursor-pointer"
              aria-pressed={viewMode === "grid"}
              aria-label="Card grid view"
              onClick={() => changeViewMode("grid")}
            >
              <Grid className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenNewSupplier}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-4 py-2.5 text-[13px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer shadow-sm transition-transform hover:scale-[1.01]"
          >
            <Plus className="h-4 w-4" />
            <span>New Supplier</span>
          </button>
        </div>
      </div>

      {/* Main Directory + Right Sidebar */}
      <div className="ct-layout">
        {/* Directory Card */}
        <section className="sp-card ct-dir">
          <div className="ct-az" aria-label="Jump to letter">
            {ALPHABET.map((letter) => (
              <button
                key={letter}
                type="button"
                disabled={!activeLetters.has(letter)}
                onClick={() => scrollToLetter(letter)}
                className="ct-az__l cursor-pointer"
              >
                {letter}
              </button>
            ))}
          </div>

          {letterGroups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--sp-line-2)] p-8 text-center">
              <p className="text-[14px] font-semibold">No matching suppliers</p>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                Try clearing your filter or add a new supplier.
              </p>
              <button
                type="button"
                onClick={onOpenNewSupplier}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-4 py-2 text-[12px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Supplier</span>
              </button>
            </div>
          ) : (
            <div className={`ct-groups ${viewMode === "grid" ? "is-grid" : ""}`}>
              {letterGroups.map(([letter, items]) => (
                <div key={letter} id={`ct-group-${letter}`} className="ct-group">
                  <div className="ct-letter">
                    <span>{letter}</span>
                    <small>{items.length}</small>
                  </div>
                  <div className="ct-items">
                    {items.map((sup) => {
                      const telHref = getTelHref(sup);
                      const waHref = getWhatsAppHref(sup);
                      const emailHref = sup.email ? `mailto:${sup.email}` : null;
                      return (
                        <div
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
                          className="ct-item"
                        >
                          <button
                            type="button"
                            className="ct-star cursor-pointer"
                            aria-pressed={sup.starred}
                            aria-label={sup.starred ? `Unstar ${sup.name}` : `Star ${sup.name}`}
                            onClick={(e) => handleToggleStar(e, sup)}
                          >
                            <Star
                              className={`h-[17px] w-[17px] ${
                                sup.starred ? "fill-[var(--sp-amber)] text-[var(--sp-amber)]" : ""
                              }`}
                            />
                          </button>

                          <div className={`ct-av ${getKindToneClass(sup.kind)}`}>
                            {getInitials(sup.name)}
                          </div>

                          <div className="ct-main">
                            <b>{sup.name}</b>
                            <small>
                              {sup.contactPerson
                                ? `${sup.contactPerson}${sup.role ? ` · ${sup.role}` : ""}`
                                : sup.phone || "Tap to add phone & details"}
                            </small>
                          </div>

                          <span
                            className={`ct-kind inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              sup.kind === "WHOLESALER"
                                ? "bg-[var(--hero-sky)] text-[var(--hero-sky-ink)]"
                                : "bg-[#e3f2e8] text-[#1f5c3a] dark:bg-[#1f3b2c] dark:text-[#86d9a8]"
                            }`}
                          >
                            {getKindLabel(sup.kind)}
                          </span>

                          <div className="ct-city">
                            {sup.city ? (
                              <>
                                <MapPin className="h-3.5 w-3.5 shrink-0" />
                                <span>{sup.city}</span>
                              </>
                            ) : (
                              <span className="text-[var(--ink-muted)]/60">Local</span>
                            )}
                          </div>

                          <div className="ct-cat">
                            {sup.category || "General Kirana"}
                          </div>

                          <div className="ct-reach" onClick={(e) => e.stopPropagation()}>
                            {telHref ? (
                              <a
                                href={telHref}
                                title={`Call ${sup.phone}`}
                                aria-label={`Call ${sup.name}`}
                                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--sp-line)] hover:bg-[var(--sp-well)] sm:h-8 sm:w-8"
                              >
                                <Phone className="h-3.5 w-3.5" />
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedId(sup.id)}
                                title="Add phone number"
                                aria-label={`Add phone number for ${sup.name}`}
                                className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-[var(--sp-line-2)] text-[var(--ink-muted)]/55 hover:text-[var(--ink)] sm:h-8 sm:w-8 cursor-pointer"
                              >
                                <Phone className="h-3.5 w-3.5" />
                              </button>
                            )}

                            {waHref ? (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noreferrer"
                                title="WhatsApp"
                                aria-label={`WhatsApp ${sup.name}`}
                                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--sp-line)] text-[#2f7a53] hover:bg-[#e3f2e8] dark:hover:bg-[#1f3b2c] sm:h-8 sm:w-8"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            ) : null}

                            {emailHref ? (
                              <a
                                href={emailHref}
                                title={`Email ${sup.email}`}
                                aria-label={`Email ${sup.name}`}
                                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full border border-[var(--sp-line)] hover:bg-[var(--sp-well)]"
                              >
                                <Mail className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Sidebar */}
        <aside className="ct-aside">
          {/* Starred quick-call */}
          <section className="sp-card ct-favs">
            <div className="sp-card__head">
              <div className="sp-card__title">
                <span className="sp-card__ico">
                  <Star className="h-4 w-4 text-[var(--sp-amber)]" />
                </span>
                <span>Starred</span>
                {starredSuppliers.length > 0 && (
                  <span className="ct-favs-n">{starredSuppliers.length}</span>
                )}
              </div>
            </div>

            {starredSuppliers.length === 0 ? (
              <div className="ct-favempty">
                <Star className="h-5 w-5 shrink-0 text-[var(--sp-amber)]" />
                <div>
                  <b>Pin your go-to suppliers</b>
                  <span>Star any supplier to keep their number one tap away every morning.</span>
                </div>
              </div>
            ) : (
              <div className="ct-favlist">
                {starredSuppliers.map((sup) => {
                  const telHref = getTelHref(sup);
                  const waHref = getWhatsAppHref(sup);
                  return (
                    <div key={sup.id} className="ct-fav">
                      <button
                        type="button"
                        onClick={() => setSelectedId(sup.id)}
                        className="ct-fav__open cursor-pointer"
                      >
                        <span className={`ct-av !h-8 !w-8 !text-[11px] ${getKindToneClass(sup.kind)}`}>
                          {getInitials(sup.name)}
                        </span>
                        <span>
                          <b>{sup.name}</b>
                          <small>{sup.phone || sup.city || getKindLabel(sup.kind)}</small>
                        </span>
                      </button>
                      <div className="flex items-center gap-1 pr-1">
                        {telHref && (
                          <a
                            href={telHref}
                            title="Call"
                            className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--sp-surface-solid)]"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp"
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[#2f7a53] hover:bg-[var(--sp-surface-solid)]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Who's in the book */}
          <section className="sp-card ct-mix">
            <div className="sp-card__head">
              <div className="sp-card__title">
                <span className="sp-card__ico">
                  <Sparkles className="h-4 w-4" />
                </span>
                <span>Who’s in the book</span>
              </div>
            </div>

            <div className="ct-mixbody">
              <div className="relative flex h-[126px] w-[126px] shrink-0 items-center justify-center">
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="var(--sp-well)"
                    strokeWidth="12"
                  />
                  {donutSegs.map((seg) => (
                    <circle
                      key={seg.kind}
                      cx="60"
                      cy="60"
                      r="46"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="12"
                      strokeDasharray={seg.dasharray}
                      strokeDashoffset={seg.dashoffset}
                      strokeLinecap="round"
                      className="cursor-pointer transition-opacity hover:opacity-80"
                      onClick={() =>
                        setKindFilter((prev) =>
                          prev === seg.kind ? "ALL" : seg.kind
                        )
                      }
                    />
                  ))}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Total
                  </span>
                  <b className="text-[24px] font-bold leading-none">
                    {totalContacts}
                  </b>
                </div>
              </div>

              <div className="ct-mixlegend">
                {donutSegs.map((seg) => (
                  <button
                    key={seg.kind}
                    type="button"
                    aria-pressed={kindFilter === seg.kind}
                    onClick={() =>
                      setKindFilter((prev) =>
                        prev === seg.kind ? "ALL" : seg.kind
                      )
                    }
                    className="ct-mixrow cursor-pointer"
                  >
                    <span
                      className="!flex-none h-2.5 w-2.5 rounded-full"
                      style={{ background: seg.color }}
                    />
                    <span>{seg.label}</span>
                    <b>{seg.count}</b>
                  </button>
                ))}
                <div className="ct-mixnote">
                  <span>Click any slice to filter</span>
                </div>
              </div>
            </div>
          </section>

          {/* Newest relationships */}
          <section className="sp-card ct-recent">
            <div className="sp-card__head">
              <div className="sp-card__title">
                <span className="sp-card__ico">
                  <UserRound className="h-4 w-4" />
                </span>
                <span>Newest relationships</span>
              </div>
            </div>

            <div className="space-y-1">
              {newestSuppliers.map((sup) => (
                <button
                  key={sup.id}
                  type="button"
                  onClick={() => setSelectedId(sup.id)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-[var(--sp-well)] cursor-pointer"
                >
                  <span className={`ct-av !h-8 !w-8 !text-[11px] ${getKindToneClass(sup.kind)}`}>
                    {getInitials(sup.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold">{sup.name}</p>
                    <p className="truncate text-[11px] text-[var(--ink-muted)]">
                      {sup.city || getKindLabel(sup.kind)} · {formatPaymentTerms(sup.paymentTerms)}
                    </p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {/* Contact Detail Drawer */}
      <ContactDetailDrawer
        supplier={selectedSupplier}
        snapshot={snapshot}
        onClose={() => setSelectedId(null)}
        onSnapshotUpdate={onSnapshotUpdate}
        onToast={onToast}
        onPaySupplier={onPaySupplier}
        onQuickPurchase={onQuickPurchase}
        onOpenAnalyticsFor={onOpenAnalyticsFor}
        onOpenLedgerFor={onOpenLedgerFor}
      />
    </div>
  );
}

function ContactDetailDrawer({
  supplier,
  snapshot,
  onClose,
  onSnapshotUpdate,
  onToast,
  onPaySupplier,
  onQuickPurchase,
  onOpenAnalyticsFor,
  onOpenLedgerFor,
}: {
  supplier: SupplierDTO | null;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onSnapshotUpdate: (s: DashboardSnapshot) => void;
  onToast: (msg: string) => void;
  onPaySupplier: (supplierId: string) => void;
  onQuickPurchase: (prefillText: string) => void;
  onOpenAnalyticsFor: (supplierId: string) => void;
  onOpenLedgerFor: (supplierId: string) => void;
}) {
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const [form, setForm] = useState({
    contactPerson: "",
    role: "",
    phone: "",
    whatsapp: "",
    email: "",
    city: "",
    category: "",
    kind: "SUPPLIER" as SupplierKind,
    paymentTerms: "15",
  });

  useEffect(() => {
    if (!supplier) return;
    setEditingProfile(false);
    setCopiedPhone(false);
    setForm({
      contactPerson: supplier.contactPerson ?? "",
      role: supplier.role ?? "",
      phone: supplier.phone ?? "",
      whatsapp: supplier.whatsapp ?? supplier.phone ?? "",
      email: supplier.email ?? "",
      city: supplier.city ?? "",
      category: supplier.category ?? "",
      kind: supplier.kind ?? "SUPPLIER",
      paymentTerms: String(supplier.paymentTerms ?? 15),
    });
  }, [supplier]);

  const relatedBills = useMemo(() => {
    if (!supplier) return [];
    return snapshot.purchases
      .filter((p) => p.supplierId === supplier.id && p.status === "CONFIRMED")
      .slice(0, 4);
  }, [snapshot.purchases, supplier]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplier) return;
    setSavingProfile(true);
    try {
      const data = await patchSupplierApi(snapshot.business.id, supplier.id, {
        contactPerson: form.contactPerson.trim() || null,
        role: form.role.trim() || null,
        phone: form.phone.trim() || null,
        whatsapp: (form.whatsapp.trim() || form.phone.trim()) || null,
        email: form.email.trim() || null,
        city: form.city.trim() || null,
        category: form.category.trim() || null,
        kind: form.kind,
        paymentTerms: Math.max(0, Math.round(Number(form.paymentTerms) || 0)),
      });
      onSnapshotUpdate(data.snapshot);
      setEditingProfile(false);
      onToast(`Updated profile for ${supplier.name}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRate = async (rating: number) => {
    if (!supplier) return;
    try {
      const data = await patchSupplierApi(snapshot.business.id, supplier.id, { rating });
      onSnapshotUpdate(data.snapshot);
      onToast(`Rated ${supplier.name} ${rating}/5 stars.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not save rating.");
    }
  };

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPhone(true);
      onToast("Copied contact details.");
      setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      onToast("Could not copy to clipboard.");
    }
  };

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
                    {getKindLabel(supplier.kind)}
                    {supplier.city ? ` · ${supplier.city}` : ""}
                    {supplier.category ? ` · ${supplier.category}` : ""}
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
              {/* Edit + Star */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sp-line-2)] px-2.5 py-1 text-[12px] font-bold hover:bg-[var(--sp-well)] cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>{editingProfile ? "Cancel Edit" : "Edit Profile"}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={supplier.starred}
                  onClick={async () => {
                    const data = await patchSupplierApi(
                      snapshot.business.id,
                      supplier.id,
                      { starred: !supplier.starred }
                    );
                    onSnapshotUpdate(data.snapshot);
                  }}
                  className="ct-star--lg cursor-pointer"
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      supplier.starred ? "fill-[var(--sp-amber)] text-[var(--sp-amber)]" : ""
                    }`}
                  />
                  <span>{supplier.starred ? "Starred" : "Star"}</span>
                </button>
              </div>

              {/* Inline Edit Profile Form */}
              {editingProfile ? (
                <form
                  onSubmit={handleSaveProfile}
                  className="space-y-2.5 rounded-2xl border border-[var(--sp-line-2)] bg-[var(--sp-surface-2)] p-4"
                >
                  <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Edit Contact & Terms
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      value={form.contactPerson}
                      onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                      placeholder="Contact person"
                      className="rounded-xl border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] outline-none"
                    />
                    <input
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      placeholder="Role (e.g. Proprietor)"
                      className="rounded-xl border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] outline-none"
                    />
                    <input
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="Phone number"
                      className="rounded-xl border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] outline-none"
                    />
                    <input
                      value={form.whatsapp}
                      onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                      placeholder="WhatsApp number"
                      className="rounded-xl border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] outline-none"
                    />
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="Email"
                      className="rounded-xl border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] outline-none"
                    />
                    <input
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="City / Market"
                      className="rounded-xl border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] outline-none"
                    />
                    <input
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      placeholder="Supply category"
                      className="rounded-xl border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] outline-none"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.paymentTerms}
                      onKeyDown={handleDecimalKeyDown}
                      onChange={(e) =>
                        setForm({ ...form, paymentTerms: sanitizeDecimalInput(e.target.value) })
                      }
                      placeholder="Terms (days, 0=Cash)"
                      className="rounded-xl border border-[var(--sp-line-2)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex gap-1">
                      {(["SUPPLIER", "WHOLESALER"] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setForm({ ...form, kind: k })}
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                            form.kind === k
                              ? "bg-[var(--pill-bg)] text-[var(--pill-ink)]"
                              : "bg-[var(--sp-well)] text-[var(--ink-muted)]"
                          }`}
                        >
                          {getKindLabel(k)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="rounded-full bg-[var(--hero-obsidian)] px-4 py-1.5 text-[12px] font-bold text-[var(--hero-obsidian-ink)] cursor-pointer"
                    >
                      {savingProfile ? "Saving..." : "Save Profile"}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {/* Person Card */}
                  <div className="ct-person">
                    <div className={`ct-av ${getKindToneClass(supplier.kind)}`}>
                      {getInitials(supplier.contactPerson || supplier.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-[15px] font-bold">
                        {supplier.contactPerson || supplier.name}
                      </b>
                      <small className="block text-[12px] text-[var(--ink-muted)]">
                        {supplier.role || "Primary Supplier Contact"}
                      </small>
                    </div>
                  </div>

                  {/* Reach Row (Call / WhatsApp / Email / Copy) */}
                  {telHref || waHref || supplier.email ? (
                    <div className="ct-reachrow">
                      {telHref ? (
                        <a href={telHref} className="ct-reachbtn">
                          <span className="ct-reachbtn__ico">
                            <Phone className="h-4 w-4" />
                          </span>
                          <span className="min-w-0">
                            <small>Phone</small>
                            <b>{supplier.phone}</b>
                          </span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditingProfile(true)}
                          className="ct-reachbtn cursor-pointer"
                        >
                          <span className="ct-reachbtn__ico">
                            <Phone className="h-4 w-4" />
                          </span>
                          <span className="min-w-0">
                            <small>Phone</small>
                            <b>+ Add phone</b>
                          </span>
                        </button>
                      )}

                      {waHref ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="ct-reachbtn"
                        >
                          <span className="ct-reachbtn__ico !text-[#2f7a53]">
                            <MessageCircle className="h-4 w-4" />
                          </span>
                          <span className="min-w-0">
                            <small>WhatsApp</small>
                            <b>Message directly</b>
                          </span>
                        </a>
                      ) : (
                        <a
                          href={supplier.email ? `mailto:${supplier.email}` : undefined}
                          onClick={(e) => {
                            if (!supplier.email) {
                              e.preventDefault();
                              setEditingProfile(true);
                            }
                          }}
                          className="ct-reachbtn cursor-pointer"
                        >
                          <span className="ct-reachbtn__ico">
                            <Mail className="h-4 w-4" />
                          </span>
                          <span className="min-w-0">
                            <small>Email</small>
                            <b>{supplier.email || "+ Add email"}</b>
                          </span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            [supplier.name, supplier.phone, supplier.email]
                              .filter(Boolean)
                              .join(" · ")
                          )
                        }
                        title="Copy contact info"
                        className="ct-copy flex items-center justify-center rounded-2xl border border-[var(--sp-line-2)] px-3 hover:bg-[var(--sp-well)] cursor-pointer"
                      >
                        {copiedPhone ? (
                          <Check className="h-4 w-4 text-[var(--sp-good)]" />
                        ) : (
                          <Copy className="h-4 w-4 text-[var(--ink-muted)]" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingProfile(true)}
                      className="flex w-full items-center justify-between rounded-2xl border border-dashed border-[var(--sp-line-2)] bg-[var(--sp-surface-2)] px-4 py-3 text-left text-[13px] font-semibold hover:border-[var(--ink)] cursor-pointer"
                    >
                      <span>No phone or WhatsApp number saved yet. Add contact details now.</span>
                      <Plus className="h-4 w-4 shrink-0" />
                    </button>
                  )}
                </>
              )}

              {/* 4 Stat Tiles */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Payment Terms
                  </span>
                  <p className="mt-0.5 text-[15px] font-bold">
                    {formatPaymentTerms(supplier.paymentTerms)}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Current Balance
                  </span>
                  <p
                    className={`mt-0.5 text-[15px] font-bold ${
                      supplier.currentDue > 0 ? "text-[#c8553d]" : "text-[#2f7a53]"
                    }`}
                  >
                    {supplier.currentDue > 0 ? formatINR(supplier.currentDue) : "Settled"}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Reliability Rating
                  </span>
                  <div className="mt-1 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleRate(n)}
                        aria-label={`Set rating to ${n}`}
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
                </div>

                <div className="rounded-2xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Avg Delivery
                  </span>
                  <p className="mt-0.5 text-[15px] font-bold">
                    {supplier.leadTimeDays}d ({Math.round(supplier.onTimeRate * 100)}% on-time)
                  </p>
                </div>
              </div>

              {/* Recent Bills */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Recent Bills ({relatedBills.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLedgerFor(supplier.id);
                    }}
                    className="text-[12px] font-bold text-[var(--ink)] underline-offset-2 hover:underline cursor-pointer"
                  >
                    Full ledger
                  </button>
                </div>
                {relatedBills.length === 0 ? (
                  <p className="rounded-xl bg-[var(--sp-well)] px-3.5 py-3 text-[12px] text-[var(--ink-muted)]">
                    No confirmed purchase bills logged yet for {supplier.name}.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {relatedBills.map((bill) => (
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
                            })}
                          </p>
                        </div>
                        <div className="text-right font-bold">
                          <p>{formatINR(bill.totalAmount)}</p>
                          {bill.dueAmount > 0 && (
                            <p className="text-[10px] text-[#c8553d]">
                              Due {formatINR(bill.dueAmount)}
                            </p>
                          )}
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
                  <span>Add Bill</span>
                </button>
                {supplier.currentDue > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onPaySupplier(supplier.id);
                    }}
                    className="rounded-full bg-[#2f7a53] px-3.5 py-2 text-[12px] font-bold text-white cursor-pointer"
                  >
                    Pay {formatINR(supplier.currentDue)}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAnalyticsFor(supplier.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sp-line-2)] px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>Analytics</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLedgerFor(supplier.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sp-line-2)] px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Ledger</span>
                </button>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return drawer;
  return createPortal(drawer, document.body);
}
