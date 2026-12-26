import { AppError } from "./errors";

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_AUDIO_MIME_PREFIXES = [
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/mpeg",
  "audio/mp3",
];

function hasAudioMagicBytes(bytes: Uint8Array, mimeBase: string): boolean {
  if (bytes.length < 4) return false;

  // WAV: "RIFF....WAVE"
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  ) {
    return true;
  }

  // OGG: "OggS"
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
    return true;
  }

  // WebM / Matroska EBML header: 0x1A 0x45 0xDF 0xA3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return true;
  }

  // MP4 / M4A: "ftyp" at offset 4
  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return true;
  }

  // MP3: "ID3" or MPEG frame sync 0xFF 0xE0..0xFF
  if (
    (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
    (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  ) {
    return true;
  }

  // Fallback reject HTML / SVG / scripts explicitly masquerading as audio
  if (mimeBase === "audio/webm" && bytes[0] === 0x3c) {
    return false;
  }

  return false;
}

export async function validateAudioBlob(file: Blob): Promise<{
  arrayBuffer: ArrayBuffer;
  mimeType: string;
}> {
  if (file.size <= 0) {
    throw new AppError("Recorded audio clip is empty.", 400);
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new AppError("Audio clip exceeds the 10 MB limit.", 413);
  }

  const rawMime = (file.type || "audio/wav").split(";")[0].trim().toLowerCase();
  if (
    rawMime &&
    !ALLOWED_AUDIO_MIME_PREFIXES.some((prefix) => rawMime.startsWith(prefix))
  ) {
    throw new AppError("Unsupported audio format.", 400);
  }

  const arrayBuffer = await file.arrayBuffer();
  const headerBytes = new Uint8Array(arrayBuffer.slice(0, 16));
  if (!hasAudioMagicBytes(headerBytes, rawMime)) {
    throw new AppError("Uploaded file is not a valid audio recording.", 400);
  }

  return {
    arrayBuffer,
    mimeType: rawMime === "audio/webm" ? "audio/ogg" : rawMime || "audio/wav",
  };
}
