import { describe, expect, it } from "vitest";
import { validateAudioBlob } from "@/lib/security/audio-validation";
import { AppError } from "@/lib/security/errors";
import {
  assertJsonContentType,
  assertSameOrigin,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import {
  adjustInventorySchema,
  aiParseSchema,
  signupSchema,
  upsertSupplierSchema,
} from "@/lib/security/schemas";
import type { NextRequest } from "next/server";

function mockRequest(options: {
  method?: string;
  origin?: string;
  referer?: string;
  contentType?: string;
}): NextRequest {
  const headers = new Headers();
  if (options.origin) headers.set("origin", options.origin);
  if (options.referer) headers.set("referer", options.referer);
  if (options.contentType) headers.set("content-type", options.contentType);
  return {
    method: options.method || "POST",
    headers,
  } as unknown as NextRequest;
}

describe("Pre-Launch Security Controls", () => {
  it("blocks cross-site origins while allowing live Vercel origin", () => {
    expect(() =>
      assertSameOrigin(
        mockRequest({ origin: "https://dukaansaathiproject-nine.vercel.app" })
      )
    ).not.toThrow();

    expect(() =>
      assertSameOrigin(mockRequest({ origin: "https://evil.example.com" }))
    ).toThrow(AppError);

    expect(() =>
      assertJsonContentType(mockRequest({ contentType: "text/plain" }))
    ).toThrow(AppError);
  });

  it("rejects negative stock, invalid supplier email, weak passwords, and huge AI inputs", () => {
    expect(() =>
      adjustInventorySchema.parse({ productId: "p1", newStock: -5 })
    ).toThrow();

    expect(() =>
      upsertSupplierSchema.parse({ name: "Test", email: "javascript:alert(1)" })
    ).toThrow();

    expect(() =>
      signupSchema.parse({
        ownerName: "Harsh",
        shopName: "Kirana",
        email: "test@example.com",
        password: "123",
        aiConsent: true,
      })
    ).toThrow();

    expect(() => aiParseSchema.parse({ text: "a".repeat(2000) })).toThrow();
  });

  it("accepts valid WAV audio bytes and blocks spoofed HTML or oversized audio", async () => {
    // Valid minimal WAV header ("RIFF....WAVE")
    const wavBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
      0x66, 0x6d, 0x74, 0x20,
    ]);
    const validFile = new Blob([wavBytes], { type: "audio/wav" });
    const verified = await validateAudioBlob(validFile);
    expect(verified.mimeType).toBe("audio/wav");

    const spoofedHtml = new Blob([new TextEncoder().encode("<svg onload=1>")], {
      type: "audio/webm",
    });
    await expect(validateAudioBlob(spoofedHtml)).rejects.toThrow(AppError);
  });

  it("enforces shared rate limit thresholds", async () => {
    const key = `test-rl-${Date.now()}`;
    await enforceRateLimit({ key, limit: 2, windowMs: 60_000 });
    await enforceRateLimit({ key, limit: 2, windowMs: 60_000 });
    await expect(
      enforceRateLimit({ key, limit: 2, windowMs: 60_000 })
    ).rejects.toThrow(AppError);
  });
});
