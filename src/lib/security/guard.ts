import { NextRequest } from "next/server";
import { createSupabaseServerClient } from "../supabase/server";
import { AppError } from "./errors";

export interface AuthenticatedUser {
  id: string;
  email: string;
  ownerName: string;
  shopName: string;
}

export function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([
    "https://dukaansaathiproject-nine.vercel.app",
  ]);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid env URL
    }
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    allowed.add(`https://${vercelUrl.replace(/^https?:\/\//, "")}`);
  }

  const vercelBranch = process.env.VERCEL_BRANCH_URL?.trim();
  if (vercelBranch) {
    allowed.add(`https://${vercelBranch.replace(/^https?:\/\//, "")}`);
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    allowed.add(`https://${vercelProd.replace(/^https?:\/\//, "")}`);
  }

  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:3000");
    allowed.add("http://127.0.0.1:3000");
  }

  return allowed;
}

/**
 * Extracts client IP from trusted Vercel proxy headers instead of trusting
 * the spoofable first value in X-Forwarded-For.
 */
export function getTrustedClientIp(req: NextRequest): string {
  const vercelIp = req.headers.get("x-vercel-forwarded-for")?.trim();
  if (vercelIp) {
    const parts = vercelIp
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

export function assertSameOrigin(req: NextRequest): void {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const allowed = getAllowedOrigins();
  const origin = req.headers.get("origin")?.trim();

  if (origin) {
    if (!allowed.has(origin)) {
      throw new AppError("Request origin is not allowed.", 403);
    }
    return;
  }

  const fetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite && fetchSite !== "same-origin") {
    throw new AppError("Cross-site requests are blocked.", 403);
  }

  const referer = req.headers.get("referer")?.trim();
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowed.has(refOrigin)) {
        throw new AppError("Request origin is not allowed.", 403);
      }
      return;
    } catch {
      throw new AppError("Invalid request referer.", 403);
    }
  }

  if (process.env.NODE_ENV === "production") {
    throw new AppError("Missing request origin.", 403);
  }
}

export function assertJsonContentType(req: NextRequest): void {
  const ct = req.headers.get("content-type")?.toLowerCase() || "";
  if (!ct.includes("application/json")) {
    throw new AppError("Content-Type must be application/json.", 415);
  }
}

export async function verifyTurnstileIfEnabled(
  captchaToken: string | undefined,
  ipAddress: string
): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return;

  if (!captchaToken || captchaToken.trim().length < 10) {
    throw new AppError("Please complete the human verification check.", 400);
  }

  const form = new URLSearchParams();
  form.set("secret", secret);
  form.set("response", captchaToken.trim());
  if (ipAddress && ipAddress !== "unknown") {
    form.set("remoteip", ipAddress);
  }

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(5000),
      }
    );
    const data = (await res.json()) as { success?: boolean };
    if (!res.ok || !data.success) {
      throw new AppError("Human verification failed. Please try again.", 400);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("Could not verify human check. Please retry.", 503);
  }
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const email = data.user.email?.trim().toLowerCase() || "";
  const ownerName =
    (data.user.user_metadata?.ownerName as string | undefined)?.trim() ||
    email.split("@")[0] ||
    "Shopkeeper";
  const shopName =
    (data.user.user_metadata?.shopName as string | undefined)?.trim() ||
    "My Shop";

  return {
    id: data.user.id,
    email,
    ownerName,
    shopName,
  };
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new AppError("Please log in to continue.", 401);
  }
  return user;
}
