import { createHash } from "crypto";
import { NextRequest } from "next/server";
import { getPrisma } from "../db/prisma";
import { AppError } from "../security/errors";
import { getAllowedOrigins } from "../security/guard";

export function hashForRateLimit(value: string): string {
  return createHash("sha256")
    .update(value.trim().toLowerCase())
    .digest("hex")
    .slice(0, 24);
}

export function resolveTrustedRedirectOrigin(req: NextRequest): string {
  const allowed = getAllowedOrigins();
  const originHeader = req.headers.get("origin")?.trim();
  if (originHeader && allowed.has(originHeader)) {
    return originHeader;
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      const origin = new URL(configured).origin;
      if (allowed.has(origin)) return origin;
    } catch {
      // ignore invalid URL
    }
  }

  if (process.env.NODE_ENV !== "production" && allowed.has(req.nextUrl.origin)) {
    return req.nextUrl.origin;
  }

  return "https://dukaansaathiproject-nine.vercel.app";
}

export async function ensureUserBusinessProvisioned(params: {
  userId: string;
  ownerName?: string;
  shopName?: string;
}): Promise<string | null> {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.DUKAAN_DEMO_MODE === "true" ||
    !process.env.DATABASE_URL?.trim()
  ) {
    return null;
  }

  const prisma = getPrisma();
  const existing = await prisma.business.findFirst({
    where: { ownerUserId: params.userId },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await prisma.business.create({
    data: {
      ownerUserId: params.userId,
      name: params.shopName?.trim() || "My Shop",
      ownerName: params.ownerName?.trim() || "Shopkeeper",
      businessType: "KIRANA",
      onboardingCompleted: true,
      aiConsentAcceptedAt: new Date(),
    },
    select: { id: true },
  });
  return created.id;
}

export function mapAuthError(rawMessage: string): AppError {
  const lower = rawMessage.toLowerCase();
  if (lower.includes("email not confirmed")) {
    return new AppError(
      "Please click the confirmation link in your email before logging in.",
      403
    );
  }
  if (
    lower.includes("invalid login") ||
    lower.includes("invalid credentials")
  ) {
    return new AppError("Email or password is incorrect.", 401);
  }
  if (lower.includes("password")) {
    return new AppError("Password must be at least 8 characters.", 400);
  }
  if (lower.includes("captcha")) {
    return new AppError(
      "Human verification expired or failed. Please wait for the check and try again.",
      400
    );
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return new AppError(
      "Too many attempts right now. Please wait a minute and try again.",
      429
    );
  }
  return new AppError("Authentication failed. Please try again.", 400);
}
