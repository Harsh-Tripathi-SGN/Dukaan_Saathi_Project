import { DashboardSnapshot } from "./types";

export type LedgerEventKind =
  | "PURCHASE"
  | "PAYMENT"
  | "REVERSAL"
  | "DUE"
  | "QUOTE";

export interface LedgerDayEvent {
  id: string;
  dateKey: string; // YYYY-MM-DD in local time
  timestamp: string;
  kind: LedgerEventKind;
  title: string;
  subtitle: string;
  amount: number;
  tone: "iris" | "sky" | "teal" | "coral" | "amber" | "rose";
  isFuture: boolean;
}

export function toLocalDateKey(input: Date | string): string {
  const d = typeof input === "string" ? new Date(input) : input;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function buildLedgerEvents(
  snapshot: DashboardSnapshot,
  now: Date = new Date()
): LedgerDayEvent[] {
  const todayKey = toLocalDateKey(now);
  const events: LedgerDayEvent[] = [];

  for (const p of snapshot.purchases) {
    const dateKey = toLocalDateKey(p.purchasedAt);
    const itemSummary = p.items
      .slice(0, 2)
      .map((i) => `${i.quantity} ${i.productName}`)
      .join(", ");
    const extraCount = p.items.length > 2 ? ` +${p.items.length - 2} more` : "";

    if (p.status === "REVERSED") {
      events.push({
        id: `rev_${p.id}`,
        dateKey,
        timestamp: p.purchasedAt,
        kind: "REVERSAL",
        title: `Reversed · ${p.supplierName}`,
        subtitle: itemSummary + extraCount || "Bill reversed",
        amount: p.totalAmount,
        tone: "rose",
        isFuture: false,
      });
    } else {
      events.push({
        id: `pur_${p.id}`,
        dateKey,
        timestamp: p.purchasedAt,
        kind: "PURCHASE",
        title: `${p.supplierName} bill`,
        subtitle:
          (itemSummary + extraCount ? `${itemSummary + extraCount} · ` : "") +
          (p.dueAmount > 0 ? `Due ₹${Math.round(p.dueAmount).toLocaleString("en-IN")}` : "Paid"),
        amount: p.totalAmount,
        tone: "sky",
        isFuture: false,
      });
    }
  }

  for (const pay of snapshot.payments) {
    if (pay.paymentType === "REVERSAL_CREDIT") continue;
    const dateKey = toLocalDateKey(pay.paidAt);
    events.push({
      id: `pay_${pay.id}`,
      dateKey,
      timestamp: pay.paidAt,
      kind: "PAYMENT",
      title: `Paid ${pay.supplierName}`,
      subtitle: `${pay.paymentMode}${pay.note ? ` · ${pay.note}` : ""}`,
      amount: pay.amount,
      tone: "teal",
      isFuture: false,
    });
  }

  // Upcoming / scheduled supplier due dates (from suppliers with active balance)
  for (const sup of snapshot.suppliers) {
    if (sup.currentDue <= 0 || !sup.nextDueDate) continue;
    const dateKey = toLocalDateKey(sup.nextDueDate);
    events.push({
      id: `due_${sup.id}`,
      dateKey,
      timestamp: sup.nextDueDate,
      kind: "DUE",
      title: `Due · ${sup.name}`,
      subtitle:
        dateKey < todayKey
          ? "Overdue supplier balance"
          : dateKey === todayKey
          ? "Payment due today"
          : "Scheduled supplier payment",
      amount: sup.currentDue,
      tone: dateKey <= todayKey ? "coral" : "amber",
      isFuture: dateKey > todayKey,
    });
  }

  // Quote requests activity
  for (const q of snapshot.quoteRequests || []) {
    const dateKey = toLocalDateKey(q.createdAt);
    events.push({
      id: `rfq_${q.id}`,
      dateKey,
      timestamp: q.createdAt,
      kind: "QUOTE",
      title: `${q.number} · ${q.productName}`,
      subtitle:
        q.status === "AWARDED"
          ? `Awarded · ${q.quantity} ${q.productUnit}`
          : `${q.bids.length} bid${q.bids.length === 1 ? "" : "s"} · ${q.quantity} ${q.productUnit}`,
      amount: 0,
      tone: "iris",
      isFuture: false,
    });
  }

  return events.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export function groupEventsByDate(
  events: LedgerDayEvent[]
): Map<string, LedgerDayEvent[]> {
  const map = new Map<string, LedgerDayEvent[]>();
  for (const ev of events) {
    const list = map.get(ev.dateKey) ?? [];
    list.push(ev);
    map.set(ev.dateKey, list);
  }
  return map;
}
