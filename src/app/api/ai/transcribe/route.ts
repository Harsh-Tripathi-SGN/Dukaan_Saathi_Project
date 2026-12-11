import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY;
  return NextResponse.json({
    smartVoiceAvailable: Boolean(apiKey && apiKey.trim()),
  });
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      return NextResponse.json(
        {
          error:
            "Gemini audio transcription requires GEMINI_API_KEY in .env.local.",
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

    const arrayBuffer = await audioFile.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString("base64");
    // Strip codec parameters like ";codecs=opus" which Gemini rejects
    const rawMime = (audioFile.type || "audio/wav").split(";")[0].trim();
    const mimeType = rawMime === "audio/webm" ? "audio/ogg" : rawMime;

    const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });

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
        });
      }
    } catch {
      // Fallback to fast Gemini 3.5 Flash-Lite audio transcription
    }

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
    if (!fallbackText) {
      return NextResponse.json(
        { error: "No speech detected. Please speak clearly or type." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      transcript: fallbackText,
      model: "gemini-3.5-flash-lite",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Audio transcription failed" },
      { status: 500 }
    );
  }
}
