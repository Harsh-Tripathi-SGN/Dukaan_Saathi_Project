"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Ban, Brain, Check, Sparkles, Sun, X } from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";

interface MemoryPromptCandidate {
  key: string;
  targetType: "PRODUCT" | "SUPPLIER";
  targetId: string;
  targetName: string;
  question: string;
  suggestions: string[];
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildSuggestions(name: string, targetType: "PRODUCT" | "SUPPLIER"): string[] {
  const lower = name.toLowerCase();
  if (targetType === "SUPPLIER") {
    const firstWord = name.trim().split(/\s+/)[0] || name;
    return [
      `${firstWord} ji`,
      `${firstWord} bhai`,
      `${firstWord} uncle`,
    ];
  }
  if (lower.includes("sugar")) return ["Cheeni", "Sakar", "Khandsari"];
  if (lower.includes("coke 250")) return ["Chhoti Coke", "20 wali Coke"];
  if (lower.includes("oil")) return ["Tel", "Fortune tel", "Peela tel"];
  if (lower.includes("atta")) return ["Bada atta", "Gehu atta", "Pisi atta"];
  if (lower.includes("milk") || lower.includes("taaza")) return ["Doodh", "Taaza thaili"];
  if (lower.includes("butter")) return ["Makhan", "Chhoti tikki"];
  if (lower.includes("paneer")) return ["Fresh paneer", "Dahi paneer"];
  if (lower.includes("salt")) return ["Namak", "Tata namak"];
  if (lower.includes("rice")) return ["Chawal", "Basmati"];
  if (lower.includes("dal")) return ["Pili dal", "Toor dal"];
  const words = name.trim().split(/\s+/);
  return [words.slice(0, 2).join(" "), words[0]].filter(
    (v, i, arr) => Boolean(v) && arr.indexOf(v) === i
  );
}

export function MorningMemoryCard({
  snapshot,
  onSnapshotUpdate,
  onToast,
  onOpenMemoryModal,
}: {
  snapshot: DashboardSnapshot;
  onSnapshotUpdate?: (s: DashboardSnapshot) => void;
  onToast?: (msg: string) => void;
  onOpenMemoryModal?: () => void;
}) {
  const [dismissedToday, setDismissedToday] = useState(false);
  const [skippedKeys, setSkippedKeys] = useState<string[]>([]);
  const [aliasInput, setAliasInput] = useState("");
  const [saving, setSaving] = useState(false);

  const storageKey = `ds_morning_memory_done_${snapshot.business.id}_${getTodayKey()}`;

  useEffect(() => {
    try {
      setDismissedToday(localStorage.getItem(storageKey) === "1");
    } catch {
      setDismissedToday(false);
    }
  }, [storageKey]);

  const candidates = useMemo<MemoryPromptCandidate[]>(() => {
    const aliasedTargets = new Set(
      snapshot.aliases.map((a) => `${a.targetType}:${a.targetId}`)
    );

    const out: MemoryPromptCandidate[] = [];

    // Prefer suppliers added without an alias first
    for (const sup of snapshot.suppliers) {
      if (!aliasedTargets.has(`SUPPLIER:${sup.id}`)) {
        out.push({
          key: `SUPPLIER:${sup.id}`,
          targetType: "SUPPLIER",
          targetId: sup.id,
          targetName: sup.name,
          question: `What short name do you speak for supplier "${sup.name}"?`,
          suggestions: buildSuggestions(sup.name, "SUPPLIER"),
        });
      }
    }

    // Then top or low-stock products without an alias
    const sortedProducts = [...snapshot.products].sort((a, b) => {
      const aLow = a.currentStock <= a.lowStockThreshold ? 0 : 1;
      const bLow = b.currentStock <= b.lowStockThreshold ? 0 : 1;
      return aLow - bLow;
    });

    for (const prod of sortedProducts) {
      if (!aliasedTargets.has(`PRODUCT:${prod.id}`)) {
        out.push({
          key: `PRODUCT:${prod.id}`,
          targetType: "PRODUCT",
          targetId: prod.id,
          targetName: prod.name,
          question: `Any local nickname you use for "${prod.name}" (${prod.unit})?`,
          suggestions: buildSuggestions(prod.name, "PRODUCT"),
        });
      }
    }

    return out.filter((c) => !skippedKeys.includes(c.key));
  }, [snapshot.aliases, snapshot.products, snapshot.suppliers, skippedKeys]);

  const current = candidates[0] ?? null;

  useEffect(() => {
    setAliasInput("");
  }, [current?.key]);

  if (dismissedToday || !current) {
    return null;
  }

  const isMorning = new Date().getHours() < 12;

  const markDoneToday = () => {
    setDismissedToday(true);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // ignore storage errors
    }
  };

  const handleSave = async (phraseToSave: string) => {
    const clean = phraseToSave.trim();
    if (!clean) return;
    setSaving(true);
    try {
      const res = await fetch("/api/aliases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: snapshot.business.id,
          rawAlias: clean,
          targetType: current.targetType,
          targetId: current.targetId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save memory.");
      onSnapshotUpdate?.(data.snapshot);
      onToast?.(`Learned "${clean}" → ${current.targetName}`);
      markDoneToday();
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Could not save nickname.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="glass-card border border-[var(--hero-sky)]/70 p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--hero-sky)] text-[var(--hero-sky-ink)]">
            {isMorning ? <Sun className="h-4 w-4" /> : <Brain className="h-4 w-4" />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--hero-sky)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--hero-sky-ink)]">
                <Sparkles className="h-3 w-3" />
                {isMorning ? "Morning Memory Check-in" : "Shop Adaptive Memory Check-in"}
              </span>
              <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                Trains your shop’s voice dictionary
              </span>
            </div>
            <h3 className="mt-1.5 text-[15px] font-bold">{current.question}</h3>
          </div>
        </div>

        <button
          type="button"
          onClick={markDoneToday}
          aria-label="Skip for today"
          className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-track)] px-3 py-1 text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-3 w-3" />
          <span>Skip today</span>
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {current.suggestions.map((sug) => (
          <button
            key={sug}
            type="button"
            disabled={saving}
            onClick={() => handleSave(sug)}
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-1.5 text-[12px] font-semibold hover:border-[var(--ink)] cursor-pointer"
          >
            + “{sug}”
          </button>
        ))}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave(aliasInput);
          }}
          className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-1 sm:flex-row sm:items-center"
        >
          <input
            value={aliasInput}
            onChange={(e) => setAliasInput(e.target.value)}
            placeholder={`Or type your nickname for ${current.targetName}...`}
            className="w-full min-w-0 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3.5 py-2 text-[14px] font-medium outline-none focus:border-[var(--ink)] sm:py-1.5 sm:text-[12.5px]"
          />

          <div className="flex w-full items-center gap-2 sm:w-auto sm:justify-start">
            <button
              type="submit"
              disabled={saving || !aliasInput.trim()}
              aria-label="Teach nickname"
              title="Teach / Save nickname"
              className="inline-flex h-11 min-w-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-3 text-[13px] font-bold text-[var(--hero-obsidian-ink)] disabled:opacity-45 sm:h-9 sm:min-w-9 sm:flex-initial sm:text-[12px] cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span className="sr-only sm:not-sr-only">
                {saving ? "Saving..." : "Teach"}
              </span>
            </button>

            {candidates.length > 1 && (
              <button
                type="button"
                onClick={() => setSkippedKeys((prev) => [...prev, current.key])}
                aria-label="Skip to another item"
                title="Skip this item"
                className="inline-flex h-11 min-w-11 flex-1 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] text-[var(--ink-muted)] hover:text-[var(--ink)] sm:h-9 sm:w-9 sm:flex-initial cursor-pointer"
              >
                <Ban className="h-4 w-4" />
              </button>
            )}

            {onOpenMemoryModal && (
              <button
                type="button"
                onClick={onOpenMemoryModal}
                aria-label={`Manage Shop Adaptive Memory (${snapshot.aliases.length})`}
                title={`Manage Memory (${snapshot.aliases.length})`}
                className="relative inline-flex h-11 min-w-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 text-[var(--ink-muted)] hover:text-[var(--ink)] sm:h-9 sm:flex-initial cursor-pointer"
              >
                <Brain className="h-4 w-4" />
                <span className="text-[11px] font-bold tabular-nums">
                  {snapshot.aliases.length}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
