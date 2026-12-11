import { AlertDTO, ProductDTO, SupplierDTO } from "../types";

export function formatINR(amount: number): string {
  const rounded = Math.round((Number(amount) || 0) * 100) / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rounded % 1 === 0 ? 0 : 2,
  }).format(rounded);
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function roundQty(val: number): number {
  return Math.round((val + Number.EPSILON) * 1000) / 1000;
}

export function calculatePurchaseTotals(
  items: Array<{ quantity: number; lineTotal: number }>,
  paidAmount: number
): { totalAmount: number; paidAmount: number; dueAmount: number } {
  if (items.length === 0) {
    throw new Error("At least one product item is required.");
  }
  let total = 0;
  for (const item of items) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error("Every product quantity must be greater than zero.");
    }
    if (!Number.isFinite(item.lineTotal) || item.lineTotal <= 0) {
      throw new Error("Every product price must be greater than zero.");
    }
    total += item.lineTotal;
  }
  const totalAmount = roundMoney(total);
  const safePaid = roundMoney(Math.max(0, paidAmount));
  if (safePaid > totalAmount) {
    throw new Error("Paid amount cannot exceed total bill amount.");
  }
  const dueAmount = roundMoney(totalAmount - safePaid);
  return { totalAmount, paidAmount: safePaid, dueAmount };
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  ravivar: 0,
  itwar: 0,
  monday: 1,
  somvar: 1,
  somwar: 1,
  tuesday: 2,
  mangalvar: 2,
  mangalwar: 2,
  wednesday: 3,
  budhvar: 3,
  budhwar: 3,
  thursday: 4,
  guruvar: 4,
  brihaspativar: 4,
  friday: 5,
  shukravar: 5,
  shukrawar: 5,
  saturday: 6,
  shanivar: 6,
  shaniwar: 6,
};

export function resolveRelativeDueDate(
  phrase: string | null | undefined,
  referenceDate: Date = new Date()
): { iso: string | null; label: string | null } {
  if (!phrase || !phrase.trim()) return { iso: null, label: null };
  const clean = phrase.trim().toLowerCase();

  // Direct ISO date YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    const parsed = new Date(clean.slice(0, 10) + "T12:00:00+05:30");
    if (!Number.isNaN(parsed.getTime())) {
      return {
        iso: parsed.toISOString(),
        label: parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      };
    }
  }

  const base = new Date(referenceDate);
  base.setHours(12, 0, 0, 0);

  if (clean === "today" || clean === "aaj") {
    return { iso: base.toISOString(), label: "Today" };
  }
  if (clean === "tomorrow" || clean === "kal") {
    const d = new Date(base);
    d.setDate(d.getDate() + 1);
    return { iso: d.toISOString(), label: "Tomorrow" };
  }
  if (clean === "day after tomorrow" || clean === "parso" || clean === "parson") {
    const d = new Date(base);
    d.setDate(d.getDate() + 2);
    return { iso: d.toISOString(), label: "In 2 days" };
  }
  if (clean.includes("next week") || clean.includes("agle hafte")) {
    const d = new Date(base);
    d.setDate(d.getDate() + 7);
    return {
      iso: d.toISOString(),
      label: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
    };
  }

  for (const [dayName, targetDow] of Object.entries(WEEKDAYS)) {
    if (clean.includes(dayName)) {
      const currentDow = base.getDay();
      let diff = (targetDow - currentDow + 7) % 7;
      if (diff === 0) diff = 7; // next occurrence
      const d = new Date(base);
      d.setDate(d.getDate() + diff);
      const nice =
        diff === 1
          ? "Tomorrow"
          : d.toLocaleDateString("en-IN", { weekday: "long" });
      return { iso: d.toISOString(), label: nice };
    }
  }

  return { iso: null, label: phrase.trim() };
}

export function isSameLocalDay(isoA: string, dateB: Date = new Date()): boolean {
  const a = new Date(isoA);
  return (
    a.getFullYear() === dateB.getFullYear() &&
    a.getMonth() === dateB.getMonth() &&
    a.getDate() === dateB.getDate()
  );
}

export function evaluateAlertsForState(
  businessId: string,
  products: ProductDTO[],
  suppliers: SupplierDTO[],
  existingAlerts: AlertDTO[],
  now: Date = new Date()
): AlertDTO[] {
  const existingMap = new Map<string, AlertDTO>();
  for (const a of existingAlerts) {
    existingMap.set(`${a.type}:${a.entityType}:${a.entityId}`, a);
  }

  const nextAlerts: AlertDTO[] = [];

  // 1. Low Stock Alerts
  for (const p of products) {
    if (!p.isActive) continue;
    const key = `LOW_STOCK:PRODUCT:${p.id}`;
    const prev = existingMap.get(key);
    const isLow = p.currentStock <= p.lowStockThreshold;

    if (!isLow) {
      // Auto-resolve if restocked above threshold
      continue;
    }

    const status =
      prev && prev.status === "SNOOZED" && prev.snoozedUntil && new Date(prev.snoozedUntil) > now
        ? "SNOOZED"
        : prev && (prev.status === "IGNORED" || prev.status === "DONE")
        ? prev.status
        : "ACTIVE";

    const isOut = p.currentStock <= 0;
    nextAlerts.push({
      id: prev?.id ?? `alert_ls_${p.id}`,
      businessId,
      type: "LOW_STOCK",
      entityType: "PRODUCT",
      entityId: p.id,
      title: isOut ? `${p.name} is out of stock` : `${p.name} is running low`,
      message: `${p.name} is running low. Current stock: ${p.currentStock} ${p.unit}${p.currentStock === 1 ? "" : "s"}.`,
      severity: isOut ? "URGENT" : "WARNING",
      status,
      snoozedUntil: prev?.snoozedUntil ?? null,
      dueAt: null,
      updatedAt: now.toISOString(),
    });
  }

  // 2. Supplier Payment Due Alerts
  for (const s of suppliers) {
    if (!s.isActive || s.currentDue <= 0) continue;
    const key = `PAYMENT_DUE:SUPPLIER:${s.id}`;
    const prev = existingMap.get(key);

    let dueLabel = "due soon";
    let severity: AlertDTO["severity"] = "WARNING";
    let shouldAlert = false;

    if (s.nextDueDate) {
      const due = new Date(s.nextDueDate);
      const startToday = new Date(now);
      startToday.setHours(0, 0, 0, 0);
      const startDue = new Date(due);
      startDue.setHours(0, 0, 0, 0);
      const diffDays = Math.round((startDue.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays < 0) {
        dueLabel = `overdue by ${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? "" : "s"}`;
        severity = "URGENT";
        shouldAlert = true;
      } else if (diffDays === 0) {
        dueLabel = "due today";
        severity = "URGENT";
        shouldAlert = true;
      } else if (diffDays === 1) {
        dueLabel = "due tomorrow";
        severity = "WARNING";
        shouldAlert = true;
      } else if (diffDays <= 7) {
        dueLabel = `due on ${due.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}`;
        severity = "INFO";
        shouldAlert = true;
      }
    } else if (s.currentDue >= 5000) {
      dueLabel = "pending payment";
      severity = "INFO";
      shouldAlert = true;
    }

    if (!shouldAlert) continue;

    const status =
      prev && prev.status === "SNOOZED" && prev.snoozedUntil && new Date(prev.snoozedUntil) > now
        ? "SNOOZED"
        : prev && (prev.status === "IGNORED" || prev.status === "DONE")
        ? prev.status
        : "ACTIVE";

    nextAlerts.push({
      id: prev?.id ?? `alert_pd_${s.id}`,
      businessId,
      type: "PAYMENT_DUE",
      entityType: "SUPPLIER",
      entityId: s.id,
      title: `${formatINR(s.currentDue)} to ${s.name}`,
      message: `${formatINR(s.currentDue)} payment to ${s.name} is ${dueLabel}.`,
      severity,
      status,
      snoozedUntil: prev?.snoozedUntil ?? null,
      dueAt: s.nextDueDate,
      updatedAt: now.toISOString(),
    });
  }

  return nextAlerts;
}
