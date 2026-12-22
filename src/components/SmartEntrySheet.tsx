"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Loader2,
  Mic,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import {
  DashboardSnapshot,
  InputSourceType,
  ParsedTransactionDraft,
  PaymentMode,
} from "@/lib/types";
import { formatINR } from "@/lib/erp/calculations";
import { convertAudioBlobToWav } from "@/lib/audio/wav-recorder";
import { handleDecimalKeyDown, sanitizeDecimalInput } from "@/lib/input-validation";

interface EditableLineItem {
  key: string;
  productId: string | null;
  productName: string;
  rawAlias: string | null;
  quantity: string;
  unit: string;
  lineTotal: string;
  needsDisambiguation: boolean;
  candidates: Array<{ id: string; label: string; subtitle?: string }>;
  manuallyEdited?: boolean;
}

const DEMO_PHRASES = [
  "Gupta se 10 packet coffee aaye. Total 2000. 500 de diye. Baaki Monday.",
  "Sharma ji se 20 packet Maggi aaye, 240 rupaye, payment Friday.",
  "Chhoti Coke 12 bottle aayi Sharma ji se 216 rupaye",
  "Coke 10 bottle aayi Gupta se 350 rupaye",
  "Ramesh ko 2000 diye UPI se",
  "Add supplier Tripathi Ji phone 9876543210 city Kanpur",
];

export function SmartEntrySheet({
  open,
  initialText,
  snapshot,
  onClose,
  onConfirmed,
  onVoiceAddSupplier,
}: {
  open: boolean;
  initialText?: string;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onConfirmed: (newSnapshot: DashboardSnapshot, toastMessage: string) => void;
  onVoiceAddSupplier?: (
    draft: NonNullable<ParsedTransactionDraft["newSupplierDraft"]>
  ) => void;
}) {
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [textInput, setTextInput] = useState(initialText || "");
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [smartVoiceAvailable, setSmartVoiceAvailable] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParsedTransactionDraft | null>(null);
  const [sourceType, setSourceType] = useState<InputSourceType>("TEXT");
  const [startTimeMs, setStartTimeMs] = useState<number>(Date.now());
  const [editedFields, setEditedFields] = useState<Set<string>>(new Set());

  // Editable confirmation state
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [supplierName, setSupplierName] = useState("");
  const [supplierRawAlias, setSupplierRawAlias] = useState<string | null>(null);
  const [items, setItems] = useState<EditableLineItem[]>([]);
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("CASH");
  const [dueDateIso, setDueDateIso] = useState<string | null>(null);
  const [dueDateLabel, setDueDateLabel] = useState<string | null>(null);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const livePreviewRef = useRef<string>("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const cursorPlacedRef = useRef<boolean>(false);
  const selectionRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const voiceSliceRef = useRef<{ before: string; after: string }>({ before: "", after: "" });
  const silenceIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioMonitorCtxRef = useRef<AudioContext | null>(null);
  const lastSpeechActivityRef = useRef<number>(Date.now());
  const preserveFormEditsRef = useRef<boolean>(false);

  useEffect(() => {
    if (open) {
      setStartTimeMs(Date.now());
      setError(null);
      setEditedFields(new Set());
      cursorPlacedRef.current = false;
      preserveFormEditsRef.current = false;
      fetch("/api/ai/transcribe")
        .then((r) => r.json())
        .then((d) => setSmartVoiceAvailable(Boolean(d?.smartVoiceAvailable)))
        .catch(() => setSmartVoiceAvailable(false));
      if (initialText) {
        setTextInput(initialText);
        setDraft(null);
        setMode("ai");
      }
    } else {
      stopVoice();
    }
  }, [open, initialText]);

  const markEdited = (field: string) => {
    setEditedFields((prev) => new Set(prev).add(field));
  };

  const loadDraftIntoForm = (d: ParsedTransactionDraft) => {
    if (d.intent === "ADD_SUPPLIER" && d.newSupplierDraft && onVoiceAddSupplier) {
      onVoiceAddSupplier(d.newSupplierDraft);
      onClose();
      return;
    }
    setDraft(d);
    const shouldPreserve =
      preserveFormEditsRef.current && (items.length > 0 || editedFields.size > 0);

    const mapParsedItem = (
      it: ParsedTransactionDraft["items"][number],
      idx: number
    ): EditableLineItem => ({
      key: `item_${idx}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      productId: it.productId,
      productName: it.productName,
      rawAlias: it.rawProductText || null,
      quantity: it.quantity !== null ? String(it.quantity) : "",
      unit: it.unit || "packet",
      lineTotal: it.lineTotal !== null ? String(it.lineTotal) : "",
      needsDisambiguation: it.needsDisambiguation,
      candidates: it.candidates,
      manuallyEdited: false,
    });

    if (!shouldPreserve) {
      setSupplierId(d.supplierId);
      setSupplierName(d.supplierName);
      setSupplierRawAlias(d.supplierRawText || null);
      setPaidAmount(String(d.paidAmount ?? 0));
      setPaymentMode(d.paymentMode || "CASH");
      setDueDateIso(d.dueDateIso);
      setDueDateLabel(d.dueDateLabel);
      setItems(d.items.map(mapParsedItem));
      return;
    }

    // Preserve manual edits & manually added rows when appending/editing from Re-speak
    if (!editedFields.has("supplier") && !supplierName.trim() && d.supplierName) {
      setSupplierId(d.supplierId);
      setSupplierName(d.supplierName);
      setSupplierRawAlias(d.supplierRawText || null);
    }
    if (!editedFields.has("paidAmount") && (Number(paidAmount) || 0) === 0 && d.paidAmount > 0) {
      setPaidAmount(String(d.paidAmount));
    }
    if (d.dueDateIso && !dueDateIso) {
      setDueDateIso(d.dueDateIso);
      setDueDateLabel(d.dueDateLabel);
    }

    setItems((prevItems) => {
      const merged = [...prevItems];
      d.items.forEach((incoming, idx) => {
        const incName = incoming.productName.trim().toLowerCase();
        const incAlias = (incoming.rawProductText || "").trim().toLowerCase();
        const matchIdx = merged.findIndex((existing) => {
          if (incoming.productId && existing.productId === incoming.productId) return true;
          const exName = existing.productName.trim().toLowerCase();
          const exAlias = (existing.rawAlias || "").trim().toLowerCase();
          return (
            (incName && exName === incName) ||
            (incAlias && exAlias && exAlias === incAlias) ||
            (incName && exAlias && exAlias === incName)
          );
        });

        if (matchIdx === -1) {
          merged.push(mapParsedItem(incoming, idx));
        } else if (!merged[matchIdx].manuallyEdited) {
          // Update only unfilled fields on non-edited AI rows
          const cur = merged[matchIdx];
          merged[matchIdx] = {
            ...cur,
            quantity: cur.quantity || (incoming.quantity !== null ? String(incoming.quantity) : ""),
            lineTotal: cur.lineTotal || (incoming.lineTotal !== null ? String(incoming.lineTotal) : ""),
          };
        }
      });
      return merged;
    });
  };

  const switchToManual = () => {
    preserveFormEditsRef.current = true;
    setMode("manual");
    setSourceType("MANUAL");
    setDraft(null);
    setError(null);
    if (items.length === 0) {
      setItems([
        {
          key: `m_${Date.now()}`,
          productId: null,
          productName: "",
          rawAlias: null,
          quantity: "1",
          unit: "packet",
          lineTotal: "",
          needsDisambiguation: false,
          candidates: [],
          manuallyEdited: true,
        },
      ]);
    }
  };

  const handleInterpret = async (overrideText?: string) => {
    const query = (overrideText ?? textInput).trim();
    if (!query) {
      setError("Please speak or type what happened.");
      return;
    }
    setParsing(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: query, businessId: snapshot.business.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not interpret");
      loadDraftIntoForm(data.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to interpret");
    } finally {
      setParsing(false);
    }
  };

  const clearSilenceMonitor = () => {
    if (silenceIntervalRef.current) {
      clearInterval(silenceIntervalRef.current);
      silenceIntervalRef.current = null;
    }
    if (audioMonitorCtxRef.current) {
      audioMonitorCtxRef.current.close().catch(() => {});
      audioMonitorCtxRef.current = null;
    }
  };

  const stopVoice = () => {
    clearSilenceMonitor();
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    setVoiceActive(false);
  };

  const startVoice = async () => {
    setError(null);
    setSourceType("VOICE");

    type SpeechCtor = new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: SpeechCtor;
      webkitSpeechRecognition?: SpeechCtor;
    };
    const SpeechAPI = win.SpeechRecognition || win.webkitSpeechRecognition;
    livePreviewRef.current = "";

    // Scenario 1 vs Scenario 2: cursor placed in textarea -> insert at cursor (preserve form edits); otherwise replace all
    if (cursorPlacedRef.current) {
      const { start, end } = selectionRef.current;
      const safeStart = Math.max(0, Math.min(start, textInput.length));
      const safeEnd = Math.max(safeStart, Math.min(end, textInput.length));
      voiceSliceRef.current = {
        before: textInput.slice(0, safeStart),
        after: textInput.slice(safeEnd),
      };
    } else {
      preserveFormEditsRef.current = false;
      voiceSliceRef.current = { before: "", after: "" };
      setTextInput("");
    }

    const mergeSpokenAtCursor = (spoken: string): string => {
      const clean = spoken.trim();
      const { before, after } = voiceSliceRef.current;
      if (!before && !after) return clean;
      if (!clean) return `${before}${after}`;
      const needsLeftSpace = Boolean(before && !/\s$/.test(before));
      const needsRightSpace = Boolean(after && !/^\s/.test(after));
      return `${before}${needsLeftSpace ? " " : ""}${clean}${needsRightSpace ? " " : ""}${after}`;
    };

    const startLiveSpeechPreview = (standalone: boolean) => {
      if (!SpeechAPI) return false;
      try {
        const rec = new SpeechAPI();
        rec.lang = voiceLang;
        rec.interimResults = true;
        rec.continuous = !standalone;
        rec.onresult = (event) => {
          lastSpeechActivityRef.current = Date.now();
          let full = "";
          for (let i = 0; i < event.results.length; i++) {
            full += event.results[i][0].transcript + " ";
          }
          const trimmed = full.trim();
          if (trimmed) {
            livePreviewRef.current = trimmed;
            setTextInput(mergeSpokenAtCursor(trimmed));
          }
        };
        rec.onerror = () => {
          if (standalone) {
            clearSilenceMonitor();
            setVoiceActive(false);
          }
        };
        rec.onend = () => {
          if (standalone) {
            clearSilenceMonitor();
            setVoiceActive(false);
            if (livePreviewRef.current) {
              const merged = mergeSpokenAtCursor(livePreviewRef.current);
              setTextInput(merged);
              void handleInterpret(merged);
            }
          }
        };
        recognitionRef.current = rec;
        rec.start();
        if (standalone) {
          lastSpeechActivityRef.current = Date.now();
          silenceIntervalRef.current = setInterval(() => {
            if (Date.now() - lastSpeechActivityRef.current >= 5000) {
              stopVoice();
            }
          }, 250);
          setVoiceActive(true);
        }
        return true;
      } catch {
        return false;
      }
    };

    // Offline / no-API-key path: standalone Web Speech API
    if (!smartVoiceAvailable) {
      if (startLiveSpeechPreview(true)) return;
    }

    // Smart AI Voice path: MediaRecorder (Gemini Smart Transcription) + live Web Speech preview in parallel
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const rawBlob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        setParsing(true);
        try {
          let uploadBlob: Blob = rawBlob;
          let filename = "voice.webm";
          try {
            uploadBlob = await convertAudioBlobToWav(rawBlob);
            filename = "voice.wav";
          } catch {
            // Fall back to raw blob if decodeAudioData fails on a short clip
          }

          const form = new FormData();
          form.append("audio", uploadBlob, filename);
          form.append("businessId", snapshot.business.id);
          const res = await fetch("/api/ai/transcribe", { method: "POST", body: form });
          const data = await res.json();
          if (!res.ok) {
            if (livePreviewRef.current) {
              const merged = mergeSpokenAtCursor(livePreviewRef.current);
              setTextInput(merged);
              await handleInterpret(merged);
              return;
            }
            throw new Error(data.error || "Voice transcription failed");
          }
          const finalSegment = data.transcript || livePreviewRef.current;
          if (finalSegment) {
            const merged = mergeSpokenAtCursor(finalSegment);
            setTextInput(merged);
            await handleInterpret(merged);
          } else {
            setError("No speech detected. Please speak clearly or type.");
          }
        } catch (err) {
          if (livePreviewRef.current) {
            const merged = mergeSpokenAtCursor(livePreviewRef.current);
            setTextInput(merged);
            await handleInterpret(merged);
          } else {
            setError(err instanceof Error ? err.message : "Voice transcription failed");
          }
        } finally {
          setParsing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setVoiceActive(true);

      // Monitor microphone RMS energy and auto-stop after 5s of continuous silence
      lastSpeechActivityRef.current = Date.now();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const monitorCtx = new AudioCtx();
        const source = monitorCtx.createMediaStreamSource(stream);
        const analyser = monitorCtx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.fftSize);
        audioMonitorCtxRef.current = monitorCtx;

        silenceIntervalRef.current = setInterval(() => {
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          if (rms > 0.015) {
            lastSpeechActivityRef.current = Date.now();
          } else if (Date.now() - lastSpeechActivityRef.current >= 5000) {
            stopVoice();
          }
        }, 150);
      } catch {
        silenceIntervalRef.current = setInterval(() => {
          if (Date.now() - lastSpeechActivityRef.current >= 5000) {
            stopVoice();
          }
        }, 250);
      }

      // Stream live words into the textarea while MediaRecorder records for Smart AI cleanup
      startLiveSpeechPreview(false);
    } catch {
      if (!startLiveSpeechPreview(true)) {
        setError("Microphone access denied or unavailable. You can type below instead.");
      }
    }
  };

  // Deterministic live totals
  const billTotal =
    draft?.intent === "SUPPLIER_PAYMENT"
      ? Number(paidAmount) || 0
      : items.reduce((sum, it) => sum + (Number(it.lineTotal) || 0), 0);
  const paidNum = Number(paidAmount) || 0;
  const dueNum = Math.max(0, Math.round((billTotal - paidNum) * 100) / 100);

  const hasUnresolvedDisambiguation =
    Boolean(draft?.supplierNeedsDisambiguation && !supplierId) ||
    items.some((it) => it.needsDisambiguation && !it.productId);

  const handleConfirm = async () => {
    setError(null);
    const durationMs = Date.now() - startTimeMs;

    if (draft?.intent === "SUPPLIER_PAYMENT") {
      if (!supplierId) {
        setError("Please select an existing supplier to record payment.");
        return;
      }
      if (paidNum <= 0) {
        setError("Payment amount must be greater than ₹0.");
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
            amount: paidNum,
            paymentMode,
            supplierRawAlias,
            pilotMeta: {
              inputMode: sourceType,
              aiGenerated: Boolean(draft),
              confirmedWithoutEdit: editedFields.size === 0,
              editedFields: Array.from(editedFields),
              durationMs,
            },
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Payment failed");
        onConfirmed(data.snapshot, `Recorded ${formatINR(paidNum)} payment to ${supplierName}`);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save payment");
      } finally {
        setSaving(false);
      }
      return;
    }

    // Purchase Confirmation
    if (!supplierName.trim()) {
      setError("Please enter or select a supplier.");
      return;
    }
    if (items.length === 0) {
      setError("Add at least one product item.");
      return;
    }
    for (const it of items) {
      if (!it.productName.trim() || Number(it.quantity) <= 0 || Number(it.lineTotal) <= 0) {
        setError("Every product needs a name, quantity > 0, and price > ₹0.");
        return;
      }
    }
    if (paidNum > billTotal) {
      setError("Paid amount cannot be more than the total bill.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: snapshot.business.id,
          supplierId,
          supplierName: supplierName.trim(),
          supplierRawAlias,
          items: items.map((it) => ({
            productId: it.productId,
            productName: it.productName.trim(),
            rawAlias: it.rawAlias,
            unit: it.unit,
            quantity: Number(it.quantity),
            lineTotal: Number(it.lineTotal),
          })),
          paidAmount: paidNum,
          paymentMode,
          dueDateIso,
          sourceType,
          rawInputText: textInput.trim() || null,
          pilotMeta: {
            aiGenerated: Boolean(draft),
            confirmedWithoutEdit: Boolean(draft) && editedFields.size === 0,
            editedFields: Array.from(editedFields),
            durationMs,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save purchase");
      onConfirmed(
        data.snapshot,
        `Confirmed ${formatINR(billTotal)} bill from ${supplierName} — Stock, Supplier Ledger & Alerts updated!`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm purchase");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelDraft = async () => {
    if (draft) {
      fetch("/api/pilot/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: snapshot.business.id,
          inputMode: sourceType,
          intentType: draft.intent,
          durationMs: Date.now() - startTimeMs,
        }),
      }).catch(() => {});
    }
    setDraft(null);
    onClose();
  };

  const sheetNode = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCancelDraft}
            className="fixed inset-0 bg-[#0e1a1c]/35 backdrop-blur-[6px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="glass-card relative z-10 max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-b-none rounded-t-[28px] bg-[var(--surface-solid)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px] sm:p-6"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight">
                  {draft
                    ? "Review & Confirm"
                    : mode === "ai"
                    ? "Tell Dukaan Saathi"
                    : "Manual Bill Entry"}
                </h2>
                <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                  AI interprets · Software calculates · You confirm
                </p>
              </div>
              <button
                type="button"
                onClick={handleCancelDraft}
                aria-label="Close transaction entry"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-track)] sm:h-9 sm:w-9 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode Segmented Pill */}
            {!draft && (
              <div className="mt-4 inline-flex rounded-full bg-[var(--surface-track)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    preserveFormEditsRef.current = true;
                    setMode("ai");
                    setSourceType("TEXT");
                  }}
                  className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition cursor-pointer ${
                    mode === "ai"
                      ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)] shadow-sm"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  Speak / Type
                </button>
                <button
                  type="button"
                  onClick={switchToManual}
                  className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition cursor-pointer ${
                    mode === "manual"
                      ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)] shadow-sm"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  Form (Multi-Item)
                </button>
              </div>
            )}

            {/* Step 1: Natural Language Input */}
            {mode === "ai" && !draft && (
              <div className="mt-4 space-y-4">
                <div className="relative rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-track)] p-3.5">
                  <textarea
                    ref={textareaRef}
                    rows={3}
                    value={textInput}
                    onFocus={(e) => {
                      cursorPlacedRef.current = true;
                      selectionRef.current = {
                        start: e.currentTarget.selectionStart ?? textInput.length,
                        end: e.currentTarget.selectionEnd ?? textInput.length,
                      };
                    }}
                    onClick={(e) => {
                      cursorPlacedRef.current = true;
                      selectionRef.current = {
                        start: e.currentTarget.selectionStart ?? textInput.length,
                        end: e.currentTarget.selectionEnd ?? textInput.length,
                      };
                    }}
                    onKeyUp={(e) => {
                      cursorPlacedRef.current = true;
                      selectionRef.current = {
                        start: e.currentTarget.selectionStart ?? textInput.length,
                        end: e.currentTarget.selectionEnd ?? textInput.length,
                      };
                    }}
                    onSelect={(e) => {
                      cursorPlacedRef.current = true;
                      selectionRef.current = {
                        start: e.currentTarget.selectionStart ?? textInput.length,
                        end: e.currentTarget.selectionEnd ?? textInput.length,
                      };
                    }}
                    onChange={(e) => {
                      cursorPlacedRef.current = true;
                      selectionRef.current = {
                        start: e.target.selectionStart ?? e.target.value.length,
                        end: e.target.selectionEnd ?? e.target.value.length,
                      };
                      setTextInput(e.target.value);
                      if (sourceType !== "VOICE") setSourceType("TEXT");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !voiceActive && !parsing) {
                        e.preventDefault();
                        void handleInterpret();
                      }
                    }}
                    placeholder='e.g. "Sharma ji se 20 packet Maggi aaye, total ₹240, payment Friday"'
                    className="w-full resize-none bg-transparent text-[16px] font-medium outline-none placeholder:text-[var(--ink-muted)]/70"
                  />

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        disabled={parsing}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={voiceActive ? stopVoice : startVoice}
                        className={`inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[13px] font-semibold transition cursor-pointer disabled:cursor-wait ${
                          voiceActive
                            ? "bg-[#c8553d] text-white"
                            : parsing
                            ? "bg-[#111315] text-white"
                            : "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                        }`}
                      >
                        {voiceActive ? (
                          <>
                            <ThinkingOrb
                              state="listening"
                              size={20}
                              theme="dark"
                              color="#ffffff"
                            />
                            <span>Listening...</span>
                          </>
                        ) : parsing ? (
                          <>
                            <ThinkingOrb
                              state="working"
                              size={20}
                              theme="dark"
                              color="#ffffff"
                            />
                            <span>Working...</span>
                          </>
                        ) : (
                          <>
                            <Mic className="h-4 w-4" />
                            <span>Speak</span>
                          </>
                        )}
                      </motion.button>

                      <div
                        role="group"
                        aria-label="Voice language"
                        className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] p-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => setVoiceLang("en-IN")}
                          className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                            voiceLang === "en-IN"
                              ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                              : "text-[var(--ink-muted)]"
                          }`}
                        >
                          EN
                        </button>
                        <button
                          type="button"
                          onClick={() => setVoiceLang("hi-IN")}
                          className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                            voiceLang === "hi-IN"
                              ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                              : "text-[var(--ink-muted)]"
                          }`}
                        >
                          हिन्दी
                        </button>
                      </div>
                    </div>

                    {textInput.trim().length > 0 && !voiceActive && !parsing && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => handleInterpret()}
                        aria-label="Submit typed transaction"
                        title="Submit (or press Enter)"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)] shadow-sm cursor-pointer"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </motion.button>
                    )}
                  </div>
                </div>

                {/* Quick 1-Tap Examples */}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Quick Test Examples
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {DEMO_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => {
                          preserveFormEditsRef.current = false;
                          setTextInput(phrase);
                          handleInterpret(phrase);
                        }}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-1.5 text-left text-[12px] font-medium transition hover:bg-[var(--surface-track)] cursor-pointer"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Privacy Notice */}
                <div className="flex items-start gap-2.5 rounded-2xl bg-[#2f7a53]/10 px-3.5 py-2.5 text-[12px] text-[#2f7a53]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Only your transaction text is read by AI to fill this preview. Passwords, UPI PINs, and bank details are never collected or sent.
                  </span>
                </div>

                {error && (
                  <div className="flex items-center gap-2 rounded-2xl bg-[#c8553d]/12 px-3.5 py-2.5 text-[13px] font-semibold text-[#c8553d]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Review, Disambiguation & Verification Card */}
            {(draft || mode === "manual") && (
              <div className="mt-4 space-y-4">
                {/* Learned Memory Chips */}
                {draft && draft.learnedMappingsUsed.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {draft.learnedMappingsUsed.map((m, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#c7dbf7] px-3 py-1 text-[12px] font-semibold text-[#0f2942]"
                      >
                        <Sparkles className="h-3 w-3" />
                        Remembered: “{m.alias}” → {m.resolvedTo}
                      </span>
                    ))}
                  </div>
                )}

                {/* Clarifying Questions Banner */}
                {draft && draft.uncertainQuestions.length > 0 && (
                  <div className="rounded-2xl border border-[#a86b1a]/30 bg-[#a86b1a]/10 p-3.5 text-[13px]">
                    <p className="font-bold text-[#a86b1a]">Please confirm the uncertain part:</p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[var(--ink)]">
                      {draft.uncertainQuestions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Supplier Selection + Disambiguation */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-track)] p-3.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Supplier
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={supplierName}
                      onChange={(e) => {
                        markEdited("supplier");
                        setSupplierName(e.target.value);
                        setSupplierId(null);
                      }}
                      placeholder="Enter or pick supplier"
                      className="min-w-[180px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2 text-[15px] font-semibold outline-none"
                    />
                    <select
                      value={supplierId || ""}
                      onChange={(e) => {
                        markEdited("supplier");
                        const sup = snapshot.suppliers.find((s) => s.id === e.target.value);
                        if (sup) {
                          setSupplierId(sup.id);
                          setSupplierName(sup.name);
                        }
                      }}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2 text-[13px] font-semibold outline-none"
                    >
                      <option value="">Pick existing...</option>
                      {snapshot.suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {draft?.supplierNeedsDisambiguation && !supplierId && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {draft.supplierCandidates.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            markEdited("supplier");
                            setSupplierId(c.id);
                            setSupplierName(c.label);
                          }}
                          className="rounded-full bg-[var(--hero-obsidian)] px-3 py-1 text-[12px] font-semibold text-[var(--hero-obsidian-ink)] cursor-pointer"
                        >
                          {c.label} {c.subtitle ? `(${c.subtitle})` : ""}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Multi-Item Purchase Rows */}
                {draft?.intent !== "SUPPLIER_PAYMENT" && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Products in This Bill ({items.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => [
                            ...prev,
                            {
                              key: `add_${Date.now()}`,
                              productId: null,
                              productName: "",
                              rawAlias: null,
                              quantity: "1",
                              unit: "packet",
                              lineTotal: "",
                              needsDisambiguation: false,
                              candidates: [],
                              manuallyEdited: true,
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-track)] px-3 py-1 text-[12px] font-semibold cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Product</span>
                      </button>
                    </div>

                    {items.map((item, idx) => (
                      <div
                        key={item.key}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-track)] p-3"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={item.productName}
                            onChange={(e) => {
                              markEdited("product");
                              const val = e.target.value;
                              setItems((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? {
                                        ...r,
                                        productName: val,
                                        productId: null,
                                        manuallyEdited: true,
                                      }
                                    : r
                                )
                              );
                            }}
                            placeholder="Product name"
                            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2 text-[14px] font-semibold outline-none"
                          />
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#c8553d] hover:bg-[#c8553d]/10 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>

                        {/* Product Disambiguation Chips */}
                        {item.needsDisambiguation && !item.productId && (
                          <div className="mt-2 rounded-xl bg-[#a86b1a]/10 p-2.5">
                            <p className="text-[12px] font-semibold text-[#a86b1a]">
                              Which “{item.rawAlias || item.productName}” did you mean?
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {item.candidates.map((cand) => (
                                <button
                                  key={cand.id}
                                  type="button"
                                  onClick={() => {
                                    markEdited("product");
                                    const prod = snapshot.products.find(
                                      (p) => p.id === cand.id
                                    );
                                    setItems((prev) =>
                                      prev.map((r, i) =>
                                        i === idx
                                          ? {
                                              ...r,
                                              productId: cand.id,
                                              productName: cand.label,
                                              unit: prod?.unit || r.unit,
                                              needsDisambiguation: false,
                                              manuallyEdited: true,
                                            }
                                          : r
                                      )
                                    );
                                  }}
                                  className="rounded-full bg-[var(--hero-obsidian)] px-3 py-1 text-[12px] font-semibold text-[var(--hero-obsidian-ink)] cursor-pointer"
                                >
                                  {cand.label}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  setItems((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, needsDisambiguation: false } : r
                                    )
                                  )
                                }
                                className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-1 text-[12px] font-semibold cursor-pointer"
                              >
                                + Create New
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="mt-2 grid grid-cols-3 gap-2">
                          <div>
                            <label className="text-[11px] font-semibold text-[var(--ink-muted)]">
                              Qty
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.quantity}
                              onKeyDown={handleDecimalKeyDown}
                              onChange={(e) => {
                                markEdited("quantity");
                                const val = sanitizeDecimalInput(e.target.value);
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, quantity: val, manuallyEdited: true }
                                      : r
                                  )
                                );
                              }}
                              className="mt-0.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-2.5 py-1.5 text-[14px] font-bold tabular-nums outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-[var(--ink-muted)]">
                              Unit
                            </label>
                            <select
                              value={item.unit}
                              onChange={(e) => {
                                markEdited("unit");
                                const val = e.target.value;
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, unit: val, manuallyEdited: true } : r
                                  )
                                );
                              }}
                              className="mt-0.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-2 py-1.5 text-[14px] font-semibold outline-none"
                            >
                              {["packet", "kg", "bottle", "box", "litre", "piece", "bag"].map(
                                (u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-[var(--ink-muted)]">
                              Price (₹)
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.lineTotal}
                              onKeyDown={handleDecimalKeyDown}
                              onChange={(e) => {
                                markEdited("price");
                                const val = sanitizeDecimalInput(e.target.value);
                                setItems((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, lineTotal: val, manuallyEdited: true }
                                      : r
                                  )
                                );
                              }}
                              placeholder="₹"
                              className="mt-0.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-2.5 py-1.5 text-[14px] font-bold tabular-nums outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Payment & Due Summary */}
                <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[var(--surface-track)] p-3.5">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      {draft?.intent === "SUPPLIER_PAYMENT" ? "Amount Paid (₹)" : "Paid Today (₹)"}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={paidAmount}
                      onKeyDown={handleDecimalKeyDown}
                      onChange={(e) => {
                        markEdited("paidAmount");
                        setPaidAmount(sanitizeDecimalInput(e.target.value));
                      }}
                      className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2 text-[16px] font-bold tabular-nums outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Payment Mode
                    </label>
                    <div className="mt-1 flex gap-1.5">
                      {(["CASH", "UPI", "BANK"] as PaymentMode[]).map((pm) => (
                        <button
                          key={pm}
                          type="button"
                          onClick={() => setPaymentMode(pm)}
                          className={`flex-1 rounded-xl py-2 text-[12px] font-bold transition cursor-pointer ${
                            paymentMode === pm
                              ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                              : "bg-[var(--surface-solid)] text-[var(--ink-muted)]"
                          }`}
                        >
                          {pm}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Deterministic Preview Strip */}
                {draft?.intent !== "SUPPLIER_PAYMENT" && (
                  <div className="hero-sky flex flex-wrap items-center justify-between gap-2 p-4">
                    <div>
                      <p className="text-[12px] font-semibold opacity-75">Bill Total</p>
                      <p className="text-[20px] font-bold tabular-nums">{formatINR(billTotal)}</p>
                    </div>
                    <div>
                      <p className="text-[12px] font-semibold opacity-75">Paid Now</p>
                      <p className="text-[20px] font-bold tabular-nums">{formatINR(paidNum)}</p>
                    </div>
                    <div>
                      <p className="text-[12px] font-semibold opacity-75">
                        Still Due {dueDateLabel ? `(${dueDateLabel})` : ""}
                      </p>
                      <p className="text-[20px] font-bold tabular-nums text-[#c8553d]">
                        {formatINR(dueNum)}
                      </p>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="flex items-center gap-2 rounded-2xl bg-[#c8553d]/12 px-3.5 py-2.5 text-[13px] font-semibold text-[#c8553d]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Confirm / Back / Cancel */}
                <div className="flex items-center justify-between gap-2.5 pt-1">
                  {draft ? (
                    <button
                      type="button"
                      onClick={() => {
                        cursorPlacedRef.current = false;
                        preserveFormEditsRef.current = true;
                        setDraft(null);
                      }}
                      className="rounded-full border border-[var(--border-subtle)] px-4 py-3 text-[14px] font-semibold cursor-pointer"
                    >
                      Re-speak / Edit Text
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCancelDraft}
                      className="rounded-full border border-[var(--border-subtle)] px-4 py-3 text-[14px] font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={saving || hasUnresolvedDisambiguation}
                    onClick={handleConfirm}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--hero-obsidian)] px-6 py-3.5 text-[15px] font-bold text-[var(--hero-obsidian-ink)] shadow-lg disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Updating all records...</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4 stroke-[2.5]" />
                        <span>Confirm & Update Everything</span>
                      </>
                    )}
                  </motion.button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return sheetNode;
  return createPortal(sheetNode, document.body);
}
