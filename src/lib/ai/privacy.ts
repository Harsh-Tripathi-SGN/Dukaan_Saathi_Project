/**
 * Data Privacy & Minimization Guard (Email 5 Q11):
 * Never send bank passwords, UPI PINs, Aadhaar numbers, card details,
 * or login credentials to third-party AI services.
 */
export function sanitizeTransactionInput(raw: string): string {
  let text = raw.trim();

  // Redact 12-19 digit sequences (Aadhaar, bank account, card numbers)
  text = text.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/g, "[REDACTED_ID]");

  // Redact explicit PIN / password / OTP mentions
  text = text.replace(
    /\b(upi\s*pin|pin|password|passcode|otp|cvv)\s*(is|:|=)?\s*\S+/gi,
    "$1 [REDACTED]"
  );

  // Redact email addresses or credential-like tokens
  text = text.replace(
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    "[REDACTED_EMAIL]"
  );

  return text;
}
