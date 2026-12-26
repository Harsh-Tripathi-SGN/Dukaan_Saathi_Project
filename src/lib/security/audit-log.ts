import { Prisma } from "@prisma/client";
import { getPrisma } from "../db/prisma";

const SENSITIVE_KEY_RE = /(password|token|secret|apiKey|pin|otp|aadhaar|card)/i;

function sanitizeMetadata(
  input?: Record<string, unknown>
): Prisma.InputJsonObject {
  if (!input) return {};
  const clean: Record<string, Prisma.InputJsonValue | null> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEY_RE.test(k) || v === undefined) continue;
    if (typeof v === "string") clean[k] = v.slice(0, 200);
    else if (typeof v === "number" || typeof v === "boolean" || v === null) {
      clean[k] = v;
    } else if (Array.isArray(v)) {
      clean[k] = v.slice(0, 20).map((item) => String(item).slice(0, 80));
    }
  }
  return clean as Prisma.InputJsonObject;
}

export async function logSecurityEvent(params: {
  userId?: string | null;
  businessId?: string | null;
  eventType: string;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.DUKAAN_DEMO_MODE === "true" ||
    !process.env.DATABASE_URL?.trim()
  ) {
    return;
  }

  try {
    const prisma = getPrisma();
    await prisma.securityAuditLog.create({
      data: {
        userId: params.userId ?? null,
        businessId: params.businessId ?? null,
        eventType: params.eventType.slice(0, 64),
        ipAddress: params.ipAddress ? params.ipAddress.slice(0, 64) : null,
        metadata: sanitizeMetadata(params.metadata),
      },
    });
  } catch (err) {
    console.warn(
      "[audit-log] Could not write security event:",
      err instanceof Error ? err.message : "unknown"
    );
  }
}
