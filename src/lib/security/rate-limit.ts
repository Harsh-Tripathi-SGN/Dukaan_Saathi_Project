import { getPrisma } from "../db/prisma";
import { AppError } from "./errors";

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function enforceMemoryRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { remaining: number; resetAt: Date } {
  const now = Date.now();
  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    memoryBuckets.set(key, { count: 1, resetAt });
    return { remaining: Math.max(0, limit - 1), resetAt: new Date(resetAt) };
  }
  existing.count += 1;
  if (existing.count > limit) {
    throw new AppError(
      "Too many requests. Please wait a minute and try again.",
      429
    );
  }
  return {
    remaining: Math.max(0, limit - existing.count),
    resetAt: new Date(existing.resetAt),
  };
}

export async function enforceRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<{ remaining: number; resetAt: Date }> {
  const { key, limit, windowMs } = params;

  const useDb =
    process.env.NODE_ENV !== "test" &&
    process.env.DUKAAN_DEMO_MODE !== "true" &&
    Boolean(process.env.DATABASE_URL?.trim());

  if (!useDb) {
    return enforceMemoryRateLimit(key, limit, windowMs);
  }

  const prisma = getPrisma();
  const nextReset = new Date(Date.now() + windowMs);

  try {
    const rows = await prisma.$queryRaw<Array<{ count: number; reset_at: Date }>>`
      INSERT INTO "rate_limit_buckets" ("id", "count", "reset_at", "updated_at")
      VALUES (${key}, 1, ${nextReset}, NOW())
      ON CONFLICT ("id") DO UPDATE SET
        "count" = CASE
          WHEN "rate_limit_buckets"."reset_at" <= NOW() THEN 1
          ELSE "rate_limit_buckets"."count" + 1
        END,
        "reset_at" = CASE
          WHEN "rate_limit_buckets"."reset_at" <= NOW() THEN ${nextReset}
          ELSE "rate_limit_buckets"."reset_at"
        END,
        "updated_at" = NOW()
      RETURNING "count", "reset_at"
    `;

    const row = rows[0];
    const currentCount = Number(row?.count ?? 1);
    const resetAt = row?.reset_at ? new Date(row.reset_at) : nextReset;

    if (currentCount > limit) {
      throw new AppError(
        "Too many requests. Please wait a moment and try again.",
        429
      );
    }

    return {
      remaining: Math.max(0, limit - currentCount),
      resetAt,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.warn(
      "[rate-limit] Falling back to in-memory limiter:",
      err instanceof Error ? err.message : "DB check unavailable"
    );
    return enforceMemoryRateLimit(key, limit, windowMs);
  }
}
