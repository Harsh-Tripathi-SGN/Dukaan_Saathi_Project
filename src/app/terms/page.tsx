import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata = {
  title: "Terms of Service — Dukaan Saathi",
};

export default function TermsPage() {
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
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#c7dbf7] text-[#0f2942]">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-[24px] font-bold tracking-tight md:text-[28px]">
                Terms of Service
              </h1>
              <p className="text-[12.5px] font-medium text-[var(--ink-muted)]">
                Last updated: December 26, 2026
              </p>
            </div>
          </div>

          <div className="space-y-4 text-[14px] leading-relaxed text-[var(--ink-muted)]">
            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                1. Using Dukaan Saathi
              </h2>
              <p className="mt-1">
                Dukaan Saathi is a small-business inventory, purchase, and supplier ledger assistant.
                You are responsible for keeping your login credentials confidential and reviewing
                AI-parsed purchase or payment drafts before confirming them into your ledger.
              </p>
            </div>

            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                2. No Banking, Tax Filing, or Payment Processing
              </h2>
              <p className="mt-1">
                Dukaan Saathi records offline cash, UPI, or bank settlements for your own reference; it
                does not process online payments or submit statutory tax/GST filings on your behalf.
                Always verify figures before filing taxes or settling accounts.
              </p>
            </div>

            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                3. Fair Use &amp; Account Termination
              </h2>
              <p className="mt-1">
                Automated scraping, abuse of voice/AI quotas, or attempts to access another shop&apos;s
                data are prohibited. You may stop using Dukaan Saathi and delete your account and all
                shop records at any time through the in-app Account menu.
              </p>
            </div>

            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                4. Contact
              </h2>
              <p className="mt-1">
                Questions about these terms or service issues can be sent to{" "}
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
