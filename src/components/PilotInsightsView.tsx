"use client";

import React from "react";
import { Download } from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";

export function PilotInsightsView({ snapshot }: { snapshot: DashboardSnapshot }) {
  const events = snapshot.pilotEvents;
  const aiEvents = events.filter((e) => e.aiGenerated && e.intentType !== "ALERT_ACTION");
  const unchangedCount = aiEvents.filter((e) => e.confirmedWithoutEdit && !e.wasRejected).length;
  const correctedCount = aiEvents.filter((e) => !e.confirmedWithoutEdit && !e.wasRejected).length;
  const rejectedCount = aiEvents.filter((e) => e.wasRejected).length;
  const accuracyPct =
    aiEvents.length > 0 ? Math.round((unchangedCount / aiEvents.length) * 100) : 0;

  const voiceCount = events.filter((e) => e.inputMode === "VOICE").length;
  const textCount = events.filter((e) => e.inputMode === "TEXT").length;
  const manualCount = events.filter((e) => e.inputMode === "MANUAL" && e.intentType !== "ALERT_ACTION").length;
  const alertActions = events.filter((e) => e.alertAction !== null).length;

  const durations = events
    .map((e) => e.durationMs)
    .filter((d): d is number => typeof d === "number" && d > 0);
  const avgSec =
    durations.length > 0
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length / 100) / 10
      : 0;

  const activeDays = new Set(
    events.map((e) => new Date(e.createdAt).toISOString().slice(0, 10))
  ).size;

  const fieldCounts: Record<string, number> = {};
  for (const ev of aiEvents) {
    for (const f of ev.editedFields) {
      fieldCounts[f] = (fieldCounts[f] || 0) + 1;
    }
  }

  const exportReport = (format: "json" | "csv") => {
    let content = "";
    let mime = "application/json";
    let ext = "json";

    if (format === "json") {
      content = JSON.stringify(
        {
          business: snapshot.business.name,
          exportedAt: new Date().toISOString(),
          summary: {
            aiEntries: aiEvents.length,
            confirmedWithoutEdit: unchangedCount,
            corrected: correctedCount,
            rejected: rejectedCount,
            firstPassAccuracyPct: accuracyPct,
            avgSecondsToConfirm: avgSec,
            activeDays,
            voiceCount,
            textCount,
            manualCount,
            alertActions,
            fieldCounts,
          },
          events,
        },
        null,
        2
      );
    } else {
      mime = "text/csv";
      ext = "csv";
      const header =
        "id,createdAt,inputMode,intentType,aiGenerated,confirmedWithoutEdit,editedFields,wasRejected,durationMs,alertAction";
      const rows = events.map((e) =>
        [
          e.id,
          e.createdAt,
          e.inputMode,
          e.intentType,
          e.aiGenerated,
          e.confirmedWithoutEdit,
          `"${e.editedFields.join(";")}"`,
          e.wasRejected,
          e.durationMs ?? "",
          e.alertAction ?? "",
        ].join(",")
      );
      content = [header, ...rows].join("\n");
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dukaan-saathi-pilot-${snapshot.business.id}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Pilot Evaluation Metrics</h1>
          <p className="text-[13px] font-medium text-[var(--ink-muted)]">
            Evidence-based validation telemetry for the 2–3 business pilot (Email 5 Q12)
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => exportReport("csv")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-4 py-2 text-[13px] font-semibold cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => exportReport("json")}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-obsidian)] px-4 py-2 text-[13px] font-semibold text-[var(--hero-obsidian-ink)] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="hero-obsidian p-5">
          <p className="text-[12px] font-medium opacity-75">AI First-Pass Accuracy</p>
          <p className="mt-1 text-[28px] font-bold tabular-nums">{accuracyPct}%</p>
          <p className="mt-1 text-[11px] opacity-75">
            {unchangedCount} unchanged / {aiEvents.length} AI entries
          </p>
        </div>

        <div className="hero-sky p-5">
          <p className="text-[12px] font-medium opacity-75">Avg Time to Confirm</p>
          <p className="mt-1 text-[28px] font-bold tabular-nums">{avgSec}s</p>
          <p className="mt-1 text-[11px] opacity-75">From start to confirmation</p>
        </div>

        <div className="glass-card p-5">
          <p className="text-[12px] font-medium text-[var(--ink-muted)]">Input Mix</p>
          <p className="mt-1 text-[20px] font-bold tabular-nums">
            {voiceCount} Voice · {textCount} Text
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
            {manualCount} manual form entries
          </p>
        </div>

        <div className="glass-card p-5">
          <p className="text-[12px] font-medium text-[var(--ink-muted)]">Engagement</p>
          <p className="mt-1 text-[20px] font-bold tabular-nums">
            {activeDays} Active Day{activeDays === 1 ? "" : "s"}
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
            {alertActions} alerts acted · {rejectedCount} rejected
          </p>
        </div>
      </div>

      <div className="glass-card p-5">
        <h2 className="text-[16px] font-bold">Correction Breakdown by Field</h2>
        {Object.keys(fieldCounts).length === 0 ? (
          <p className="mt-2 text-[13px] text-[var(--ink-muted)]">
            No field edits recorded yet.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(fieldCounts).map(([field, count]) => (
              <span
                key={field}
                className="rounded-full bg-[var(--surface-track)] px-3.5 py-1.5 text-[13px] font-semibold"
              >
                {field}: <strong className="tabular-nums">{count}</strong>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
