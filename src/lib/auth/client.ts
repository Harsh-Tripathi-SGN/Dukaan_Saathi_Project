export type AuthSession = {
  email: string;
  ownerName: string;
  shopName: string;
  source: "supabase" | "local";
};

const SESSION_KEY = "dukaan-saathi.session";
const ACCOUNTS_KEY = "dukaan-saathi.accounts";
export const AUTH_EVENT = "dukaan-saathi-auth";

type LocalAccount = {
  email: string;
  ownerName: string;
  shopName: string;
  passwordHash: string;
};

function emitAuthChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSession(session: AuthSession | null) {
  if (typeof window === "undefined") return;
  if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else window.localStorage.removeItem(SESSION_KEY);
  emitAuthChange();
}

function readAccounts(): LocalAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as LocalAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: LocalAccount[]) {
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(`dukaan-saathi:${password}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function subscribeAuth(listener: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = () => listener();
  window.addEventListener(AUTH_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(AUTH_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login") || lower.includes("invalid credentials")) {
    return "Email or password is incorrect.";
  }
  if (lower.includes("already registered") || lower.includes("already been registered")) {
    return "This email already has an account. Log in instead.";
  }
  if (lower.includes("password")) {
    return "Password must be at least 6 characters.";
  }
  if (lower.includes("email")) {
    return "Enter a valid email address.";
  }
  return message;
}

export async function signInWithPassword(input: {
  email: string;
  password: string;
}): Promise<{ session: AuthSession } | { needsEmailConfirm: true; email: string } | { error: string }> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  if (!email || !password) return { error: "Enter both email and password." };

  const { getBrowserSupabase } = await import("../supabase/browser");
  const supabase = getBrowserSupabase();
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error && data.user) {
      const session: AuthSession = {
        email: data.user.email || email,
        ownerName:
          (data.user.user_metadata?.ownerName as string | undefined)?.trim() ||
          email.split("@")[0],
        shopName:
          (data.user.user_metadata?.shopName as string | undefined)?.trim() ||
          "My Shop",
        source: "supabase",
      };
      writeSession(session);
      return { session };
    }
    if (error && !/fetch|network|failed to fetch/i.test(error.message)) {
      return { error: friendlyAuthError(error.message) };
    }
  }

  const accounts = readAccounts();
  const match = accounts.find((a) => a.email === email);
  if (!match) return { error: "Email or password is incorrect." };
  const hash = await hashPassword(password);
  if (hash !== match.passwordHash) return { error: "Email or password is incorrect." };
  const session: AuthSession = {
    email: match.email,
    ownerName: match.ownerName,
    shopName: match.shopName,
    source: "local",
  };
  writeSession(session);
  return { session };
}

export async function signUpWithPassword(input: {
  email: string;
  password: string;
  ownerName: string;
  shopName: string;
}): Promise<{ session: AuthSession } | { needsEmailConfirm: true; email: string } | { error: string }> {
  const email = input.email.trim().toLowerCase();
  const ownerName = input.ownerName.trim();
  const shopName = input.shopName.trim();
  const password = input.password;

  if (!ownerName) return { error: "Enter the shop owner's name." };
  if (!shopName) return { error: "Enter your shop name." };
  if (!email) return { error: "Enter a valid email address." };
  if (password.length < 6) return { error: "Password must be at least 6 characters." };

  const { getBrowserSupabase } = await import("../supabase/browser");
  const supabase = getBrowserSupabase();
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { ownerName, shopName },
      },
    });
    if (!error && data.user) {
      if (!data.session) {
        return { needsEmailConfirm: true, email };
      }
      const session: AuthSession = {
        email: data.user.email || email,
        ownerName,
        shopName,
        source: "supabase",
      };
      writeSession(session);
      return { session };
    }
    if (error && !/fetch|network|failed to fetch/i.test(error.message)) {
      return { error: friendlyAuthError(error.message) };
    }
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.email === email)) {
    return { error: "This email already has an account. Log in instead." };
  }
  const passwordHash = await hashPassword(password);
  accounts.push({ email, ownerName, shopName, passwordHash });
  writeAccounts(accounts);
  const session: AuthSession = { email, ownerName, shopName, source: "local" };
  writeSession(session);
  return { session };
}

export async function signOut(): Promise<void> {
  const { getBrowserSupabase } = await import("../supabase/browser");
  const supabase = getBrowserSupabase();
  try {
    await supabase?.auth.signOut();
  } catch {
    // Local session still clears below.
  }
  writeSession(null);
}
