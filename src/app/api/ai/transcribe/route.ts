import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

async function transcribeWithGroq(
  audioFile: Blob,
  groqApiKey: string,
  customVocab: string[]
): Promise<string> {
  const groqForm = new FormData();
  const ext = (audioFile.type || "audio/wav").includes("ogg")
    ? "ogg"
    : (audioFile.type || "audio/wav").includes("webm")
    ? "webm"
    : (audioFile.type || "audio/wav").includes("mp4")
    ? "m4a"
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
    const errText = await res.text().catch(() => "");
    throw new Error(`Groq transcription failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { text?: string };
  return (data.text || "").trim();
}

export async function GET() {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  return NextResponse.json({
    smartVoiceAvailable: Boolean(geminiKey || groqKey),
  });
}

export async function POST(req: NextRequest) {
  try {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const groqKey = process.env.GROQ_API_KEY?.trim();

    if (!geminiKey && !groqKey) {
      return NextResponse.json(
        {
          error:
            "Audio transcription requires GEMINI_API_KEY or GROQ_API_KEY in .env.local.",
          requiresApiKey: true,
        },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const audioFile = formData.get("audio");
    const businessId = formData.get("businessId")?.toString();

    if (!(audioFile instanceof Blob)) {
      return NextResponse.json({ error: "Audio file is required." }, { status: 400 });
    }

    const snapshot = await erpService.getSnapshot(businessId);
    const customVocab = [
      ...snapshot.suppliers.map((s) => s.name),
      ...snapshot.products.slice(0, 40).map((p) => p.name),
      ...snapshot.aliases.slice(0, 30).map((a) => a.rawAlias),
    ].slice(0, 100);

    // 1. Primary: Gemini (gemini-3.5-transcribe -> gemini-3.5-flash-lite)
    if (geminiKey) {
      const arrayBuffer = await audioFile.arrayBuffer();
      const base64Audio = Buffer.from(arrayBuffer).toString("base64");
      // Strip codec parameters like ";codecs=opus" which Gemini rejects
      const rawMime = (audioFile.type || "audio/wav").split(";")[0].trim();
      const mimeType = rawMime === "audio/webm" ? "audio/ogg" : rawMime;

      const ai = new GoogleGenAI({ apiKey: geminiKey, apiVersion: "v1beta" });

      try {
        const response = await ai.interactions.create({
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
            transcription_config: {
              mode: "smart",
            },
          },
        });

        const transcript = (response.output_text || "").trim();
        if (transcript) {
          return NextResponse.json({
            transcript,
            model: "gemini-3.5-transcribe (smart)",
            provider: "gemini",
          });
        }
      } catch (err) {
        console.warn("[transcribe] gemini-3.5-transcribe failed, trying flash-lite:", err);
      }

      try {
        const fallbackResponse = await ai.interactions.create({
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
        });

        const fallbackText = (fallbackResponse.output_text || "").trim();
        if (fallbackText) {
          return NextResponse.json({
            transcript: fallbackText,
            model: "gemini-3.5-flash-lite",
            provider: "gemini",
          });
        }
      } catch (err) {
        console.warn("[transcribe] gemini-3.5-flash-lite failed, failing over to Groq:", err);
      }
    }

    // 2. Failover: Groq Whisper (whisper-large-v3-turbo)
    if (groqKey) {
      const groqText = await transcribeWithGroq(audioFile, groqKey, customVocab);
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
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Audio transcription failed" },
      { status: 500 }
    );
  }
}
