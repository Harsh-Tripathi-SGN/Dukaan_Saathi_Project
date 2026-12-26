import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — Dukaan Saathi",
};

export default function PrivacyPage() {
  return (
    <div className="relative min-h-dvh bg-[var(--bg)] px-4 py-8 text-[var(--ink)] md:px-8 md:py-12">
      <main className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-4 py-2 text-[13px] font-semibold"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dukaan Saathi</span>
        </Link>

        <section className="glass-card space-y-5 p-6 md:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2f7a53]/12 text-[#2f7a53]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-[24px] font-bold tracking-tight md:text-[28px]">
                Privacy Policy
              </h1>
              <p className="text-[12.5px] font-medium text-[var(--ink-muted)]">
                Last updated: December 26, 2026 · Applicable in India
              </p>
            </div>
          </div>

          <div className="space-y-4 text-[14px] leading-relaxed text-[var(--ink-muted)]">
            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                1. What Data We Collect
              </h2>
              <p className="mt-1">
                When you create a Dukaan Saathi account, we collect your owner name, shop name, and
                email address for authentication. Inside your shop workspace, we store the inventory
                products, supplier contacts, purchase bills, payment records, due dates, quotes, and
                custom shop nicknames you enter. We also store technical security audit logs and
                rate-limit counters (IP address and event type) to protect your shop from unauthorized access.
              </p>
            </div>

            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                2. Voice &amp; AI Processing (Third-Party Services)
              </h2>
              <p className="mt-1">
                When you use Smart Voice or Text Entry, your spoken audio clip and typed bill phrase
                are transmitted securely over HTTPS to AI transcription and parsing providers
                (<strong className="text-[var(--ink)]">Google Gemini</strong> and{" "}
                <strong className="text-[var(--ink)]">Groq</strong>) solely to convert your shopkeeper
                notes into structured purchase or payment drafts. Before sending text to AI, Dukaan Saathi
                automatically redacts 12–19 digit card/account/Aadhaar patterns, explicit PIN/OTP/password
                phrases, and email addresses. Audio clips are processed in memory and are not permanently
                archived by Dukaan Saathi. Do not dictate bank passwords, UPI PINs, or government IDs.
              </p>
            </div>

            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                3. Where Data Is Stored &amp; Isolation
              </h2>
              <p className="mt-1">
                Application hosting runs on <strong className="text-[var(--ink)]">Vercel</strong> and
                authentication &amp; PostgreSQL storage are provided by{" "}
                <strong className="text-[var(--ink)]">Supabase</strong>. Authentication sessions use
                encrypted HTTP-only server cookies. Each shop account is isolated to its verified owner
                and never shared with or mixed into another shopkeeper&apos;s workspace.
              </p>
            </div>

            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                4. Retention, Your Rights &amp; Account Deletion (DPDP Act)
              </h2>
              <p className="mt-1">
                We retain your shop ledger records only while your account remains active so your daily
                stock and supplier khata stay accurate. You can permanently delete your entire shop,
                all ledger entries, aliases, and authentication account anytime from the{" "}
                <strong className="text-[var(--ink)]">Account Menu → Delete account &amp; data</strong>{" "}
                option inside the app. Dukaan Saathi is intended for business owners and operators
                aged 18 and above.
              </p>
            </div>

            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                5. Privacy &amp; Security Contact
              </h2>
              <p className="mt-1">
                For privacy questions, data corrections, or security reports, email{" "}
                <a
                  href="mailto:support@dukaansaathi.app"
                  className="font-semibold text-[var(--ink)] underline underline-offset-4"
                >
                  support@dukaansaathi.app
                </a>
                .
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
