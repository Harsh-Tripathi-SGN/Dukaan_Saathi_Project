"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Bell,
  BookOpenCheck,
  Brain,
  Home,
  LogOut,
  Moon,
  Package,
  Plus,
  ReceiptText,
  Settings,
  SlidersHorizontal,
  Store,
  Sun,
  Users,
} from "lucide-react";
import { BusinessDTO } from "@/lib/types";
import { signOut } from "@/lib/auth/client";
import { useAuthSession } from "@/lib/auth/use-auth-session";

export type NavTabId = "today" | "stock" | "suppliers" | "purchases" | "pilot";

export interface TabItem {
  id: NavTabId;
  label: string;
  badge?: number;
}

export function LiquidPillTabs({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: TabItem[];
  activeTab: NavTabId;
  onChange: (id: NavTabId) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [clipPath, setClipPath] = useState<string>("inset(4px 80% 4px 4px round 999px)");

  useLayoutEffect(() => {
    const updateClip = () => {
      const track = trackRef.current;
      const activeEl = btnRefs.current[activeTab];
      if (!track || !activeEl) return;
      const trackWidth = track.offsetWidth;
      const left = activeEl.offsetLeft;
      const right = Math.max(4, trackWidth - (left + activeEl.offsetWidth));
      setClipPath(`inset(4px ${right}px 4px ${left}px round 999px)`);
    };

    updateClip();
    const ro = new ResizeObserver(updateClip);
    if (trackRef.current) ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, [activeTab, tabs]);

  return (
    <nav className="hidden md:block" aria-label="Primary navigation">
      <div ref={trackRef} className="ttabs__track">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                btnRefs.current[tab.id] = el;
              }}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className="relative z-0 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold tracking-tight transition-opacity hover:opacity-80 cursor-pointer"
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c8553d] px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* Clipped duplicate ink pill layer — stretches smoothly on tab switch */}
        <div
          className="ttabs__pill z-20 text-[var(--pill-ink)]"
          aria-hidden="true"
          style={{ clipPath }}
        >
          {tabs.map((tab) => (
            <span
              key={tab.id}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold tracking-tight"
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c8553d] px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {tab.badge}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
    </nav>
  );
}

export function TopBar({
  business,
  allBusinesses,
  tabs,
  activeTab,
  onTabChange,
  onSwitchBusiness,
  activeAlertCount,
  theme,
  onToggleTheme,
  onOpenMemory,
  onOpenOnboarding,
}: {
  business: BusinessDTO;
  allBusinesses: BusinessDTO[];
  tabs: TabItem[];
  activeTab: NavTabId;
  onTabChange: (id: NavTabId) => void;
  onSwitchBusiness: (businessId: string) => void;
  activeAlertCount: number;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenMemory: () => void;
  onOpenOnboarding: () => void;
}) {
  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const session = useAuthSession();
  const router = useRouter();
  const initials = (session?.ownerName || business.ownerName).slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-30 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg)_84%,transparent)] px-4 py-3 backdrop-blur-xl md:px-8">
      {/* Brand + Shop Switcher */}
      <div className="relative flex items-center gap-3">
        <button
          type="button"
          onClick={() => onTabChange("today")}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)] shadow-sm transition-transform group-active:scale-95">
            <Store className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <b className="block text-[16px] font-bold tracking-tight">Dukaan Saathi</b>
            <small className="block text-[12px] font-medium text-[var(--ink-muted)]">
              {business.name}
            </small>
          </span>
        </button>

        {allBusinesses.length > 1 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShopMenuOpen((v) => !v)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-3 py-1.5 text-[12px] font-semibold backdrop-blur-md transition hover:opacity-85 cursor-pointer"
            >
              <span>Switch shop</span>
            </button>
            {shopMenuOpen && (
              <div className="glass-card absolute left-0 top-10 z-50 w-60 p-2">
                <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Tenant-Isolated Shops
                </p>
                {allBusinesses.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSwitchBusiness(b.id);
                      setShopMenuOpen(false);
                    }}
                    className={`mt-1 flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left text-[13px] font-semibold transition cursor-pointer ${
                      b.id === business.id
                        ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                        : "hover:bg-[var(--surface-track)]"
                    }`}
                  >
                    <span>{b.name}</span>
                    <span className="text-[11px] opacity-75">{b.businessType}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Liquid Ink Pill Desktop Nav */}
      <LiquidPillTabs tabs={tabs} activeTab={activeTab} onChange={onTabChange} />

      {/* Right Tools */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenMemory}
          title="Shop Adaptive Memory"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-3 text-[13px] font-semibold backdrop-blur-md transition active:scale-95 cursor-pointer md:hidden"
        >
          <Brain className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onTabChange("today")}
          aria-label={`Alerts (${activeAlertCount})`}
          className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-md transition active:scale-95 cursor-pointer"
        >
          <Bell className="h-4 w-4" />
          {activeAlertCount > 0 && (
            <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[#c8553d] ring-2 ring-[var(--bg)]" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-md transition active:scale-95 cursor-pointer md:hidden"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((v) => !v)}
            title="Account"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#cfe3dc] text-[13px] font-bold text-[#0f2942] transition active:scale-95 cursor-pointer"
          >
            {initials}
          </button>
          {accountOpen && (
            <div className="absolute right-0 top-12 z-50 w-60 rounded-3xl border border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--surface-solid)_92%,transparent)] p-2 shadow-xl backdrop-blur-2xl">
              <p
                title={session?.ownerName || business.ownerName || "Account"}
                className="truncate px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
              >
                {session?.ownerName || business.ownerName || "Account"}
              </p>
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(false);
                  onOpenOnboarding();
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-[13px] font-semibold hover:bg-[var(--surface-track)] cursor-pointer"
              >
                <Settings className="h-4 w-4" />
                Shop setup
              </button>
              {session ? (
                <button
                  type="button"
                  onClick={async () => {
                    setAccountOpen(false);
                    await signOut();
                    router.push("/login");
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-[13px] font-semibold text-[#c8553d] hover:bg-[#c8553d]/10 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Log out
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setAccountOpen(false)}
                    className="mt-1 flex w-full items-center rounded-2xl px-3 py-2 text-[13px] font-semibold hover:bg-[var(--surface-track)]"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setAccountOpen(false)}
                    className="mt-1 flex w-full items-center rounded-2xl bg-[var(--hero-obsidian)] px-3 py-2 text-[13px] font-semibold text-[var(--hero-obsidian-ink)]"
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function FloatingLeftDock({
  onOpenSmartEntry,
  onToggleTheme,
  theme,
  onOpenMemory,
  onOpenOnboarding,
  onGoPilot,
}: {
  onOpenSmartEntry: () => void;
  onToggleTheme: () => void;
  theme: "light" | "dark";
  onOpenMemory: () => void;
  onOpenOnboarding: () => void;
  onGoPilot: () => void;
}) {
  return (
    <aside className="fixed left-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-2 rounded-full bg-[var(--hero-obsidian)] p-2 text-[var(--hero-obsidian-ink)] shadow-xl md:flex">
      <button
        type="button"
        onClick={onOpenSmartEntry}
        title="Speak or Type Transaction"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-[#c7dbf7] text-[#0f2942] transition hover:scale-105 active:scale-95 cursor-pointer"
      >
        <Plus className="h-5 w-5 stroke-[2.5]" />
      </button>
      <button
        type="button"
        onClick={onOpenMemory}
        title="Shop Adaptive Memory"
        className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer"
      >
        <Brain className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onToggleTheme}
        title="Switch Light / Dark"
        className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
      <div className="my-0.5 h-px w-6 bg-current opacity-20" />
      <button
        type="button"
        onClick={onGoPilot}
        title="Pilot Metrics & Export"
        className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer"
      >
        <BookOpenCheck className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onOpenOnboarding}
        title="Opening Stock & Shop Setup"
        className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer"
      >
        <Settings className="h-4 w-4" />
      </button>
    </aside>
  );
}

export function MobileBottomDock({
  activeTab,
  onTabChange,
  onOpenSmartEntry,
}: {
  activeTab: NavTabId;
  onTabChange: (id: NavTabId) => void;
  onOpenSmartEntry: () => void;
}) {
  const items: Array<{ id: NavTabId; label: string; icon: React.ReactNode }> = [
    { id: "today", label: "Today", icon: <Home className="h-5 w-5" /> },
    { id: "stock", label: "Stock", icon: <Package className="h-5 w-5" /> },
    { id: "suppliers", label: "Suppliers", icon: <Users className="h-5 w-5" /> },
    { id: "purchases", label: "Bills", icon: <ReceiptText className="h-5 w-5" /> },
    { id: "pilot", label: "Pilot", icon: <SlidersHorizontal className="h-5 w-5" /> },
  ];

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
      <div className="glass-card mx-auto flex max-w-md items-center justify-between rounded-full px-2 py-1.5 shadow-2xl">
        {items.slice(0, 2).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              {active && (
                <motion.span
                  layoutId="mobile-liquid-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-x-1 inset-y-0.5 rounded-full bg-[var(--hero-obsidian)]"
                />
              )}
              <span
                className={`relative z-10 flex flex-col items-center gap-0.5 transition-colors ${
                  active ? "text-[var(--hero-obsidian-ink)]" : "text-[var(--ink-muted)]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </span>
            </button>
          );
        })}

        {/* Central Elevated Voice/Text Quick Entry */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={onOpenSmartEntry}
          aria-label="Add Purchase by Voice or Text"
          className="mx-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#111315] text-white shadow-lg ring-4 ring-[var(--bg)] dark:bg-[#c7dbf7] dark:text-[#0f2942] cursor-pointer"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </motion.button>

        {items.slice(2, 4).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              {active && (
                <motion.span
                  layoutId="mobile-liquid-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-x-1 inset-y-0.5 rounded-full bg-[var(--hero-obsidian)]"
                />
              )}
              <span
                className={`relative z-10 flex flex-col items-center gap-0.5 transition-colors ${
                  active ? "text-[var(--hero-obsidian-ink)]" : "text-[var(--ink-muted)]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
