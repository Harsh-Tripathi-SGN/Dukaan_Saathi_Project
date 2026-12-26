import { NextResponse } from "next/server";
import * as z from "zod";

export class AppError extends Error {
  status: number;
  publicMessage: string;

  constructor(publicMessage: string, status = 400) {
    super(publicMessage);
    this.status = status;
    this.publicMessage = publicMessage;
  }
}

export function safeErrorResponse(
  error: unknown,
  fallbackMessage: string,
  routeLabel: string
): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.publicMessage },
      { status: error.status }
    );
  }

  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message || "Please check the details entered." },
      { status: 400 }
    );
  }

  const msg = error instanceof Error ? error.message : "Unknown error";
  console.error(`[${routeLabel}]`, msg);

  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
