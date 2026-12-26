export type AuthSession = {
  userId?: string;
  email: string;
  ownerName: string;
  shopName: string;
  source?: "supabase";
};

export const AUTH_EVENT = "dukaan-saathi-auth";

let currentSession: AuthSession | null = null;
let sessionFetchedOnce = false;

function emitAuthChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function hydrateAuthSession(session: AuthSession | null) {
  currentSession = session;
  sessionFetchedOnce = true;
  emitAuthChange();
}

export function getAuthSession(): AuthSession | null {
  return currentSession;
}

export function subscribeAuth(listener: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = () => listener();
  window.addEventListener(AUTH_EVENT, handler);
  return () => {
    window.removeEventListener(AUTH_EVENT, handler);
  };
}

export async function refreshAuthSession(): Promise<AuthSession | null> {
  if (typeof window === "undefined") return currentSession;
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    if (!res.ok) return currentSession;
    const data = (await res.json()) as { session?: AuthSession | null };
    currentSession = data.session ?? null;
    sessionFetchedOnce = true;
    emitAuthChange();
    return currentSession;
  } catch {
    return currentSession;
  }
}

export function hasLoadedSession(): boolean {
  return sessionFetchedOnce;
}

export async function signInWithPassword(input: {
  email: string;
  password: string;
  captchaToken?: string;
  website?: string;
}): Promise<
  | { session: AuthSession }
  | { needsEmailConfirm: true; email: string }
  | { error: string }
> {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      session?: AuthSession;
      error?: string;
    };
    if (!res.ok || !data.session) {
      return { error: data.error || "Email or password is incorrect." };
    }
    hydrateAuthSession(data.session);
    return { session: data.session };
  } catch {
    return { error: "Could not reach authentication server. Please retry." };
  }
}

export async function signUpWithPassword(input: {
  email: string;
  password: string;
  ownerName: string;
  shopName: string;
  aiConsent: boolean;
  ageConfirmed: boolean;
  captchaToken?: string;
  website?: string;
}): Promise<
  | { session: AuthSession }
  | { needsEmailConfirm: true; email: string; message?: string }
  | { error: string }
> {
  try {
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      session?: AuthSession;
      needsEmailConfirm?: boolean;
      email?: string;
      message?: string;
      error?: string;
    };
    if (!res.ok) {
      return { error: data.error || "Unable to create account." };
    }
    if (data.needsEmailConfirm) {
      return {
        needsEmailConfirm: true,
        email: data.email || input.email.trim().toLowerCase(),
        message: data.message,
      };
    }
    if (data.session) {
      hydrateAuthSession(data.session);
      return { session: data.session };
    }
    return { error: "Unable to complete sign up." };
  } catch {
    return { error: "Could not reach authentication server. Please retry." };
  }
}

export async function requestPasswordReset(input: {
  email: string;
  captchaToken?: string;
  website?: string;
}): Promise<{ ok: true; message: string } | { error: string }> {
  try {
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok) {
      return { error: data.error || "Unable to request password reset." };
    }
    return {
      ok: true,
      message:
        data.message ||
        "If an account exists for that email, we sent a password reset link.",
    };
  } catch {
    return { error: "Could not reach authentication server. Please retry." };
  }
}

export async function updatePassword(
  password: string
): Promise<{ ok: true } | { error: string }> {
  try {
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok) {
      return { error: data.error || "Unable to update password." };
    }
    return { ok: true };
  } catch {
    return { error: "Could not reach authentication server. Please retry." };
  }
}

export async function deleteAccount(): Promise<
  { ok: true } | { error: string }
> {
  try {
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmText: "DELETE" }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok) {
      return { error: data.error || "Unable to delete account." };
    }
    hydrateAuthSession(null);
    return { ok: true };
  } catch {
    return { error: "Could not reach server. Please retry." };
  }
}

export async function signOut(): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    // Still clear client memory below
  }
  hydrateAuthSession(null);
}
