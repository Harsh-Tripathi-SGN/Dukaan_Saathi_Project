"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { signInWithPassword, signUpWithPassword } from "@/lib/auth/client";

function AuthMesh() {
  return (
    <div className="mesh" aria-hidden="true">
      <i className="mesh__blob mesh__a" />
      <i className="mesh__blob mesh__b" />
      <i className="mesh__blob mesh__c" />
    </div>
  );
}

function AuthBrand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 group">
      <img
        src="/brand/mascot.png"
        alt="Dukaan Saathi"
        width={40}
        height={40}
        className="h-10 w-10 shrink-0 object-contain drop-shadow-sm transition-transform group-active:scale-95"
      />
      <span className="leading-tight text-left">
        <b className="block text-[16px] font-bold tracking-tight">Dukaan Saathi</b>
        <small
          className={`block text-[12px] font-medium ${
            inverse ? "opacity-60" : "text-[var(--ink-muted)]"
          }`}
        >
          Your shop. Simply managed.
        </small>
      </span>
    </Link>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

const inputClass =
  "w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-track)] px-4 py-3 text-[16px] sm:text-[15px] font-semibold outline-none transition focus:border-[var(--ink)]";

function PasswordField({
  value,
  onChange,
  autoComplete,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  placeholder: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className={`${inputClass} pr-12`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ink-muted)] transition hover:bg-[var(--surface-solid)] sm:right-3 sm:h-8 sm:w-8 cursor-pointer"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function AuthHero({ mode }: { mode: "login" | "signup" }) {
  return (
    <aside className="relative hidden overflow-hidden md:flex md:min-h-screen md:flex-col md:justify-between md:bg-[var(--hero-obsidian)] md:p-10 md:text-[var(--hero-obsidian-ink)]">
      <AuthBrand inverse />
      <div className="max-w-md">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#e87a64]">
          {mode === "login" ? "Welcome back" : "Open your shop OS"}
        </p>
        <h1 className="mt-3 text-[36px] font-bold leading-[1.1] tracking-tight">
          {mode === "login"
            ? "Pick up where you left off."
            : "A better way to manage your dukaan."}
        </h1>
        <p className="mt-4 text-[15px] font-medium leading-relaxed opacity-75">
          {mode === "login"
            ? "Your shop, purchases and stock — right where you left them."
            : "From daily purchases to supplier khata, keep your shop organised without the paperwork."}
        </p>
        <div className="mt-8 grid grid-cols-2 gap-3">
          {[
            { label: "Purchase Tracking", value: "Every purchase, recorded." },
            { label: "Live Inventory", value: "Know your stock." },
            { label: "Supplier Ledger", value: "Every due, accounted for." },
            { label: "Smart Reminders", value: "Never miss a due or reorder." },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl bg-white/8 px-4 py-3 ring-1 ring-white/10"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-60">
                {item.label}
              </p>
              <p className="mt-1 text-[14px] font-bold">{item.value}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 text-[12px] font-medium">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#58b985]" />
        <span className="opacity-65">
          Your shop&apos;s data stays yours. Never mixed with another dukaan.
        </span>
      </div>
    </aside>
  );
}

function CheckEmailCard({ email }: { email: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-6 md:p-8"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#c7dbf7] text-[#0f2942]">
        <Mail className="h-5 w-5" />
      </span>
      <h2 className="mt-4 text-[24px] font-bold tracking-tight">Check your inbox</h2>
      <p className="mt-2 text-[14px] font-medium text-[var(--ink-muted)]">
        We sent a confirmation link to <strong className="text-[var(--ink)]">{email}</strong>.
        Open it, then come back and log in.
      </p>
      <Link
        href="/login"
        className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--hero-obsidian)] px-5 text-[15px] font-semibold text-[var(--hero-obsidian-ink)]"
      >
        Go to login
      </Link>
    </motion.div>
  );
}

export function LoginScreen({ onSuccess }: { onSuccess?: () => void } = {}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const result = await signInWithPassword({ email, password });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      if ("needsEmailConfirm" in result) {
        setError("Confirm your email, then log in.");
        return;
      }
      if (onSuccess) {
        onSuccess();
      } else {
        router.push("/");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative min-h-dvh md:grid md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <AuthMesh />
      <AuthHero mode="login" />

      <main className="relative z-10 flex min-h-dvh flex-col justify-center pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] md:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 md:hidden">
            <AuthBrand />
          </div>

          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#c8553d]">
            Shopkeeper login
          </p>
          <h2 className="mt-1 text-[28px] font-bold tracking-tight md:text-[32px]">
            Good to see you again.
          </h2>
          <p className="mt-1 text-[14px] font-medium text-[var(--ink-muted)]">
            Welcome back! Your dukaan is right where you left it.
          </p>

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="glass-card mt-6 space-y-4 p-5 md:p-7"
          >
            <Field label="Email">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="rajesh@shop.com"
                className={inputClass}
                required
              />
            </Field>
            <Field label="Password">
              <PasswordField
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
                placeholder="Your password"
              />
            </Field>

            {error && (
              <div className="flex items-center gap-2 rounded-2xl bg-[#c8553d]/12 px-3.5 py-2.5 text-[13px] font-semibold text-[#c8553d]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={saving}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--hero-obsidian)] px-5 text-[15px] font-semibold text-[var(--hero-obsidian-ink)] shadow-md disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Logging in...</span>
                </>
              ) : (
                "Log in to shop"
              )}
            </motion.button>
          </motion.form>

          <p className="mt-5 text-center text-[14px] font-medium text-[var(--ink-muted)]">
            New shop?{" "}
            <Link href="/signup" className="font-bold text-[var(--ink)] underline-offset-4 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export function SignupScreen() {
  const router = useRouter();
  const [ownerName, setOwnerName] = useState("");
  const [shopName, setShopName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [aiConsent, setAiConsent] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!aiConsent) {
      setError("Please accept the AI consent to continue.");
      return;
    }
    setSaving(true);
    try {
      const result = await signUpWithPassword({
        email,
        password,
        ownerName,
        shopName,
      });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      if ("needsEmailConfirm" in result) {
        setPendingEmail(result.email);
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative min-h-dvh md:grid md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <AuthMesh />
      <AuthHero mode="signup" />

      <main className="relative z-10 flex min-h-dvh flex-col justify-center pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] md:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 md:hidden">
            <AuthBrand />
          </div>

          {pendingEmail ? (
            <CheckEmailCard email={pendingEmail} />
          ) : (
            <>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#c8553d]">
                Create shop account
              </p>
              <h2 className="mt-1 text-[28px] font-bold tracking-tight md:text-[32px]">
                Set up Dukaan Saathi.
              </h2>
              <p className="mt-1 text-[14px] font-medium text-[var(--ink-muted)]">
                Just a few details, and your dukaan is ready!
              </p>

              <motion.form
                onSubmit={handleSubmit}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="glass-card mt-6 space-y-4 p-5 md:p-7"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                  <Field label="Owner Name">
                    <input
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      autoComplete="name"
                      placeholder="Rajesh"
                      className={inputClass}
                      required
                    />
                  </Field>
                  <Field label="Shop Name">
                    <input
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Apna Kirana"
                      className={inputClass}
                      required
                    />
                  </Field>
                </div>
                <Field label="Email">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="rajesh@shop.com"
                    className={inputClass}
                    required
                  />
                </Field>
                <Field label="Password">
                  <PasswordField
                    value={password}
                    onChange={setPassword}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                  />
                </Field>
                <Field label="Confirm Password">
                  <PasswordField
                    value={confirm}
                    onChange={setConfirm}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                  />
                </Field>

                <label className="flex items-start gap-2.5 rounded-2xl bg-[#2f7a53]/10 p-3 text-[12px] text-[#2f7a53] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aiConsent}
                    onChange={(e) => setAiConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="flex items-start gap-1.5">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>
                      I understand AI helps interpret typed or spoken bills — never bank passwords, PINs, or Aadhaar.
                    </span>
                  </span>
                </label>

                {error && (
                  <div className="flex items-center gap-2 rounded-2xl bg-[#c8553d]/12 px-3.5 py-2.5 text-[13px] font-semibold text-[#c8553d]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={saving}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--hero-obsidian)] px-5 text-[15px] font-semibold text-[var(--hero-obsidian-ink)] shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    "Create account"
                  )}
                </motion.button>
              </motion.form>

              <p className="mt-5 text-center text-[14px] font-medium text-[var(--ink-muted)]">
                Already have a shop?{" "}
                <Link href="/login" className="font-bold text-[var(--ink)] underline-offset-4 hover:underline">
                  Log in
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
