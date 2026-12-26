import { GoogleGenAI } from "@google/genai";
import { connection, NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";
import {
  assertSameOrigin,
  getTrustedClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { AppError, safeErrorResponse } from "@/lib/security/errors";
import { validateAudioBlob } from "@/lib/security/audio-validation";

async function transcribeWithGroq(
  audioFile: Blob,
  mimeType: string,
  groqApiKey: string,
  customVocab: string[]
): Promise<string> {
  const groqForm = new FormData();
  const ext = mimeType.includes("ogg")
    ? "ogg"
    : mimeType.includes("webm")
    ? "webm"
    : mimeType.includes("mp4") || mimeType.includes("m4a")
    ? "m4a"
    : mimeType.includes("mpeg") || mimeType.includes("mp3")
    ? "mp3"
    : "wav";
  groqForm.append("file", audioFile, `recording.${ext}`);
  groqForm.append("model", "whisper-large-v3-turbo");
  groqForm.append("response_format", "json");
  groqForm.append(
    "prompt",
    `Indian kirana shopkeeper voice note in Romanized Hinglish or English. Terms: ${customVocab
      .slice(0, 50)
      .join(", ")}`
  );

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: groqForm,
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    throw new Error(`Groq transcription failed (${res.status})`);
  }

  const data = (await res.json()) as { text?: string };
  return (data.text || "").trim();
}

export async function GET() {
  await connection();
  try {
    await requireAuthenticatedUser();
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const groqKey = process.env.GROQ_API_KEY?.trim();
    return NextResponse.json({
      smartVoiceAvailable: Boolean(geminiKey || groqKey),
    });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Unable to check voice service availability.",
      "api/ai/transcribe:get"
    );
  }
}

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `ai:transcribe:user:${user.id}`,
      limit: 20,
      windowMs: 60 * 1000,
    });
    await enforceRateLimit({
      key: `ai:transcribe:ip:${ip}`,
      limit: 45,
      windowMs: 60 * 60 * 1000,
    });

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const groqKey = process.env.GROQ_API_KEY?.trim();

    if (!geminiKey && !groqKey) {
      throw new AppError("Voice transcription service is not configured.", 503);
    }

    const formData = await req.formData();
    const audioFile = formData.get("audio");
    const businessId = formData.get("businessId")?.toString().trim() || undefined;

    if (!(audioFile instanceof Blob)) {
      throw new AppError("Audio file is required.", 400);
    }

    const { arrayBuffer, mimeType } = await validateAudioBlob(audioFile);

    const snapshot = await erpService.getSnapshot(user.id, businessId, {
      ownerName: user.ownerName,
      shopName: user.shopName,
    });
    const customVocab = [
      ...snapshot.suppliers.slice(0, 30).map((s) => s.name),
      ...snapshot.products.slice(0, 40).map((p) => p.name),
      ...snapshot.aliases.slice(0, 30).map((a) => a.rawAlias),
    ].slice(0, 100);

    // 1. Primary: Gemini (gemini-3.5-transcribe -> gemini-3.5-flash-lite)
    if (geminiKey) {
      const base64Audio = Buffer.from(arrayBuffer).toString("base64");
      const ai = new GoogleGenAI({ apiKey: geminiKey, apiVersion: "v1beta" });

      try {
        const response = await ai.interactions.create(
          {
            model: "gemini-3.5-transcribe",
            store: false,
            system_instruction: `Transcribe this Indian shopkeeper voice note in clean Romanized Hinglish or English with proper punctuation, numbers, and ₹ currency formatting. Custom shop terms: ${customVocab.join(", ")}`,
            input: [
              {
                type: "audio",
                data: base64Audio,
                mime_type: mimeType,
              },
            ],
            generation_config: {
              max_output_tokens: 600,
              transcription_config: {
                mode: "smart",
              },
            },
          },
          { timeout_ms: 20000 }
        );

        const transcript = (response.output_text || "").trim();
        if (transcript) {
          return NextResponse.json({
            transcript,
            model: "gemini-3.5-transcribe (smart)",
            provider: "gemini",
          });
        }
      } catch (err) {
        console.warn(
          "[transcribe] gemini-3.5-transcribe failed, trying flash-lite:",
          err instanceof Error ? err.message : "error"
        );
      }

      try {
        const fallbackResponse = await ai.interactions.create(
          {
            model: "gemini-3.5-flash-lite",
            store: false,
            system_instruction: `Transcribe the spoken audio cleanly in Romanized Hinglish or English. Fix filler words, spoken self-corrections, spelling, punctuation, and format currency/numbers cleanly. Custom shop terms: ${customVocab.join(", ")}. Return ONLY the cleaned transcript text (or empty string if silent).`,
            input: [
              {
                type: "text",
                text: "Transcribe this shopkeeper audio cleanly:",
              },
              {
                type: "audio",
                data: base64Audio,
                mime_type: mimeType,
              },
            ],
            generation_config: {
              max_output_tokens: 600,
            },
          },
          { timeout_ms: 20000 }
        );

        const fallbackText = (fallbackResponse.output_text || "").trim();
        if (fallbackText) {
          return NextResponse.json({
            transcript: fallbackText,
            model: "gemini-3.5-flash-lite",
            provider: "gemini",
          });
        }
      } catch (err) {
        console.warn(
          "[transcribe] gemini-3.5-flash-lite failed, failing over to Groq:",
          err instanceof Error ? err.message : "error"
        );
      }
    }

    // 2. Failover: Groq Whisper (whisper-large-v3-turbo)
    if (groqKey) {
      const groqText = await transcribeWithGroq(
        audioFile,
        mimeType,
        groqKey,
        customVocab
      );
      if (groqText) {
        return NextResponse.json({
          transcript: groqText,
          model: "whisper-large-v3-turbo",
          provider: "groq",
        });
      }
    }

    return NextResponse.json(
      { error: "No speech detected. Please speak clearly or type." },
      { status: 422 }
    );
  } catch (error) {
    return safeErrorResponse(
      error,
      "Audio transcription failed. Please try again or type instead.",
      "api/ai/transcribe:post"
    );
  }
}
